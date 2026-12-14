"""PERFUMIA single-machine paid hardware worker.

Only backend-verified paid jobs are sent to the Mega. The Mega lights the
internal LED and can home/move X; AXIS messages are diagnostic only, never
mark a hardware job DONE. Raspberry Pi owns I2S microphone/audio, not Mega.
"""

from __future__ import annotations

import argparse
import fcntl
from pathlib import Path
import json
import logging
import os
import re
import sys
import time
import socketserver
import socket
import threading
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
from uuid import UUID

try:
    import serial
except ImportError:  # Unit tests can run without the device dependency.
    serial = None

LOG = logging.getLogger("perfumia.hardware")
DEFAULT_API = "https://perfumia-production.up.railway.app"
STAGES = frozenset({"PLACING", "CLOSING", "CONVEYING", "QR_SCANNING", "DONE"})
X_FAULT_PATTERN = re.compile(r"X_[A-Z0-9_]{1,60}\Z")
MAX_QR_LENGTH = 1000


class HardwareBridgeError(RuntimeError):
    pass


def checked_job_id(value: object) -> str:
    try:
        return str(UUID(str(value)))
    except (ValueError, AttributeError, TypeError) as error:
        raise HardwareBridgeError("Invalid backend job UUID") from error


def checked_location(job: dict) -> tuple[int, int]:
    location = job.get("job", {}).get("targetLocation")
    if not isinstance(location, dict):
        raise HardwareBridgeError("Missing rack location in hardware payload")
    row, col = location.get("row"), location.get("column")
    if type(row) is not int or type(col) is not int or not 1 <= row <= 4 or not 1 <= col <= 4:
        raise HardwareBridgeError("Expected 1..4 rack row and column")
    return row, col


def verify_job(job: dict, allow_in_progress: bool = False) -> tuple[str, int, int]:
    if not isinstance(job, dict) or not isinstance(job.get("job"), dict):
        raise HardwareBridgeError("Malformed job payload")
    status = job.get("job", {}).get("status")
    permitted = ("PICKING", "PLACING", "CLOSING", "CONVEYING", "QR_SCANNING", "WAXING") if allow_in_progress else ("PICKING",)
    if status not in permitted:
        raise HardwareBridgeError("Unexpected job state; refusing START")
    if job.get("order", {}).get("status") != "PROCESSING":
        raise HardwareBridgeError("Order is not processing; refusing START")
    pers = job.get("personalization") or {}
    if pers.get("type") == "VOICE" and not pers.get("voiceReady"):
        raise HardwareBridgeError("Voice order has no audio")
    job_id = checked_job_id(job["job"].get("id"))
    row, col = checked_location(job)
    return job_id, row, col


def start_command(job: dict) -> str:
    job_id, row, col = verify_job(job)
    return f"START|{job_id}|{row}|{col}"


class Backend:
    def __init__(self, base_url: str, hardware_key: str, timeout: float = 10.0):
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.key = hardware_key
        if not self.base_url.startswith("https://") and not self.base_url.startswith("http://127.0.0.1:"):
            raise HardwareBridgeError("Hardware API must use HTTPS")
        if not self.key:
            raise HardwareBridgeError("HARDWARE_API_KEY must be configured")

    def request(self, method: str, path: str, payload: dict | None = None) -> dict:
        if not path.startswith("/system/hardware/"):
            raise HardwareBridgeError("Disallowed API path")
        headers = {"X-Hardware-Key": self.key, "Accept": "application/json"}
        body = None
        if payload is not None:
            body = json.dumps(payload).encode("utf-8")
            headers["Content-Type"] = "application/json"
        req = Request(self.base_url + path, data=body, headers=headers, method=method)
        try:
            with urlopen(req, timeout=self.timeout) as response:
                answer = response.read(131072)
            return json.loads(answer.decode("utf-8"))
        except HTTPError as error:
            raise HardwareBridgeError(f"Backend HTTP {error.code} on {path}") from error
        except (URLError, OSError, json.JSONDecodeError) as error:
            raise HardwareBridgeError(f"Backend unavailable at {path}: {error}") from error

    def active(self) -> dict | None:
        return self.request("GET", "/system/hardware/jobs/active").get("job")

    def claim(self) -> dict | None:
        response = self.request("POST", "/system/hardware/jobs/next")
        # Successful claim returns the FULL {job, order, personalization}
        # payload. An empty queue returns {job: null}.
        if response.get("job") is None:
            return None
        return response

    def lookup(self, job_id: str) -> dict:
        return self.request("GET", f"/system/hardware/jobs/{checked_job_id(job_id)}")

    def mark_stage(self, job_id: str, stage: str):
        return self.request("PATCH", f"/system/hardware/jobs/{checked_job_id(job_id)}/status", {
            "status": stage,
            "message": f"Arduino reported confirmed stage {stage}",
            "details": {"origin": "arduino-mega-serial"},
        })

    def associate_qr(self, job_id: str, value: str):
        if not isinstance(value, str) or not 1 <= len(value) <= MAX_QR_LENGTH:
            raise HardwareBridgeError("Invalid QR scan value")
        return self.request("POST", f"/system/hardware/jobs/{checked_job_id(job_id)}/box-qr", {"qrValue": value})

    def report_error(self, job_id: str, code: str, message: str):
        return self.request("POST", f"/system/hardware/jobs/{checked_job_id(job_id)}/error", {
            "errorCode": code[:100], "errorMessage": message[:1000]
        })


class MegaSerial:
    def __init__(self, device: str, baudrate: int = 115200):
        if serial is None:
            raise HardwareBridgeError("Install pyserial on Raspberry Pi")
        self.lock = threading.RLock()
        self.port = serial.Serial(device, baudrate=baudrate, timeout=0.35, write_timeout=2)
        # Opening port resets many Mega boards; wait and discard startup chatter.
        time.sleep(2.3)
        self.port.reset_input_buffer()

    def close(self):
        self.port.close()

    def send(self, line: str):
        with self.lock:
            self.port.write((line + "\n").encode("utf-8"))
            self.port.flush()

    def read_line(self, deadline: float = 0.4) -> str:
        with self.lock:
            end = time.monotonic() + deadline
            while time.monotonic() < end:
                raw = self.port.readline()
                if raw:
                    return raw.decode("utf-8", errors="replace").strip()
            return ""

    def command_response(self, command: str, prefixes: tuple[str, ...], timeout=3.5) -> str:
        # Atomic write/read: the kiosk's audio controls share this same serial
        # device with the paid-job agent; opening the port twice resets Mega.
        with self.lock:
            self.send(command)
            end = time.monotonic() + timeout
            while time.monotonic() < end:
                line = self.read_line(min(.5, end - time.monotonic()))
                if line.startswith("ERR|"):
                    raise HardwareBridgeError("Mega error: " + line)
                if line.startswith(prefixes):
                    return line
        raise HardwareBridgeError(f"Mega did not acknowledge {command.split('|')[0]}")

    def ping(self):
        response = self.command_response("PING", ("PONG",))
        if response != "PONG":
            raise HardwareBridgeError("Wrong serial device (no PONG)")

    def status(self):
        response = self.command_response("STATUS", ("READY|", "BUSY|"))
        if response == "READY|IDLE":
            return None
        parts = response.split("|")
        if len(parts) != 3 or parts[0] != "BUSY":
            raise HardwareBridgeError("Unexpected Mega STATUS")
        return checked_job_id(parts[1])

    def clear(self, job_id: str):
        job_id = checked_job_id(job_id)
        reply = self.command_response(f"CLEAR|{job_id}", ("ACK|",))
        if reply != f"ACK|{job_id}|CLEARED":
            raise HardwareBridgeError("Arduino refused completion clear")

    def start(self, job: dict) -> str:
        job_id, _, _ = verify_job(job)
        ack = self.command_response(start_command(job), ("ACK|",))
        if ack not in (f"ACK|{job_id}|STARTED", f"ACK|{job_id}|ALREADY_STARTED"):
            raise HardwareBridgeError("Incorrect Mega job acknowledgment: " + ack)
        return job_id


# The kiosk uses a Unix socket instead of opening /dev/ttyUSB0 again.
# Only same-OS-user processes can reach the socket (parent directory 0700).
AUDIO_COMMANDS = {
    "record": ("VOICE|REC_START", "VOICE|ACK|REC_STARTED"),
    "stop": ("VOICE|REC_STOP", "VOICE|ACK|REC_STOPPED"),
    "play": ("VOICE|PLAY", "VOICE|ACK|PLAYING"),
}


def audio_socket_path() -> Path:
    return Path.home() / ".local" / "state" / "perfumia" / "mega-audio.sock"


class AudioControlServer(socketserver.ThreadingUnixStreamServer):
    allow_reuse_address = True
    daemon_threads = True

    def __init__(self, mega: MegaSerial, path: Path | None = None):
        self.mega = mega
        self.path = path or audio_socket_path()
        self.path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.path.parent.chmod(0o700)
        if self.path.is_symlink():
            raise HardwareBridgeError("Unsafe symlink in local audio socket path")
        if self.path.exists():
            # This process is already under the agent's exclusive lock.
            self.path.unlink()
        super().__init__(str(self.path), AudioRequestHandler)
        self.path.chmod(0o600)

    def server_close(self):
        super().server_close()
        try:
            self.path.unlink(missing_ok=True)
        except OSError:
            pass


class AudioRequestHandler(socketserver.StreamRequestHandler):
    def handle(self):
        # Strict small allowlist. Never accept user-generated serial commands.
        action = self.rfile.readline(60).decode("ascii", errors="replace").strip().lower()
        if action not in AUDIO_COMMANDS and action != "status":
            self.wfile.write(b"ERROR|UNSUPPORTED\n")
            return
        try:
            if action == "status":
                reply = self.server.mega.command_response("VOICE|STATUS", ("VOICE|STATUS|",))
                self.wfile.write(("OK|" + reply + "\n").encode("ascii"))
                return
            command, expected = AUDIO_COMMANDS[action]
            reply = self.server.mega.command_response(command, ("VOICE|ACK|",))
            if reply != expected:
                raise HardwareBridgeError("Unexpected voice acknowledgment")
            self.wfile.write(("OK|" + reply + "\n").encode("ascii"))
        except (HardwareBridgeError, OSError) as exc:
            LOG.warning("Local audio control failed: %s", exc)
            self.wfile.write(("ERROR|" + str(exc)[:100] + "\n").encode("utf-8"))


def handle_axis_event(line: str, current_job: str, backend: Backend, mega: MegaSerial) -> bool:
    """Process X diagnostic/fault messages without fabricating PICK/DONE stages.

    Returns True only for a confirmed fault. Faults are sent to backend then
    acknowledged to Mega, which is left latched BUSY until manual inspection.
    """
    if line.startswith("AXIS|"):
        parts = line.split("|")
        if len(parts) != 4 or checked_job_id(parts[1]) != current_job:
            raise HardwareBridgeError("Invalid X axis event")
        if parts[2] != "X_AT_TARGET" or parts[3] not in ("1", "2", "3", "4"):
            raise HardwareBridgeError("Unexpected X axis diagnostic")
        LOG.info("X axis reached column %s for paid job %s; other actuators NOT started", parts[3], current_job)
        return False
    if not line.startswith("FAULT|"):
        return False
    parts = line.split("|")
    if len(parts) != 3 or checked_job_id(parts[1]) != current_job or not X_FAULT_PATTERN.fullmatch(parts[2]):
        raise HardwareBridgeError("Invalid or unrecognized Mega X fault")
    backend.report_error(current_job, parts[2],
                         "Arduino X axis safety interlock: " + parts[2])
    mega.send(f"FAULT_OK|{current_job}|{parts[2]}")
    LOG.error("X safety fault %s on paid job %s; backend marked ERROR", parts[2], current_job)
    return True


def handle_event(line: str, current_job: str, backend: Backend) -> bool:
    """Return True only when a real DONE stage was accepted by backend."""
    parts = line.split("|", 2)
    if len(parts) < 3:
        return False
    if parts[0] not in ("STAGE", "QR"):
        return False
    if checked_job_id(parts[1]) != current_job:
        raise HardwareBridgeError("Mega event belongs to another job")
    if parts[0] == "QR":
        backend.associate_qr(current_job, parts[2])
        LOG.info("Verified QR association for job %s", current_job)
        return False
    if parts[2] not in STAGES:
        raise HardwareBridgeError("Unknown hardware stage; refusing backend transition")
    backend.mark_stage(current_job, parts[2])
    LOG.info("Verified stage %s for job %s", parts[2], current_job)
    return parts[2] == "DONE"


def run_forever(backend: Backend, mega: MegaSerial, poll_seconds: float = 3.0):
    mega.ping()
    LOG.info("Connected to Arduino Mega; never claim jobs until hardware responds")
    current_job = None
    last_heartbeat = 0.0
    while True:
        if current_job is not None and time.monotonic() - last_heartbeat >= 1.0:
            # Keep the moving TB6600 axis supervised. The Mega halts motion if
            # the serial link dies; HEARTBEAT produces no response/false stage.
            mega.send(f"HEARTBEAT|{current_job}")
            last_heartbeat = time.monotonic()
        if current_job is None:
            # Resume only if the SAME job is already running on the Mega.
            # If the backend has a claimed job and Mega is IDLE, fail closed.
            active = backend.active()
            mega_job = mega.status()
            if active:
                job_id, _, _ = verify_job(active, allow_in_progress=True)
                if mega_job != job_id:
                    LOG.error("Backend job %s already claimed but Mega reports %s; manual intervention required", job_id, mega_job)
                    time.sleep(poll_seconds)
                    continue
                current_job = job_id
                last_heartbeat = 0.0
                LOG.info("Recovered active paid hardware job %s; did not restart X motion", current_job)
            elif mega_job:
                # Recover a lost CLEAR acknowledgment only after DB says DONE.
                # Never reset a device merely because /active returned nothing.
                last = backend.lookup(mega_job)
                if (last.get("job", {}).get("status") == "DONE" and
                        last.get("order", {}).get("status") == "COMPLETED"):
                    mega.clear(mega_job)
                    LOG.info("Cleared finished job %s on Mega", mega_job)
                else:
                    LOG.error("Mega busy with %s but backend reports %s; refusing new orders", mega_job, last.get("job", {}).get("status"))
                    time.sleep(poll_seconds)
                continue
            else:
                # Backend applies paid-payment + order + voice guards atomically.
                job = backend.claim()
                if job:
                    try:
                        current_job = mega.start(job)
                        last_heartbeat = 0.0
                        LOG.info("Paid job %s accepted by Mega; internal LED ON; X homing/move supervised by limit switches", current_job)
                    except (HardwareBridgeError, OSError) as error:
                        # Serial ACK may be lost even when Mega physically acted.
                        # Leave the job PICKING for explicit reconciliation; never
                        # auto-fail/retry or run another customer's movement.
                        LOG.error("Could not confirm START for claimed job %s: %s. Check Mega STATUS manually.",
                                  job["job"].get("id"), error)
                        raise
        if current_job:
            line = mega.read_line(.5)
            if line:
                try:
                    if handle_axis_event(line, current_job, backend, mega):
                        raise HardwareBridgeError("X motor fault reported; manual inspection required")
                    finished = handle_event(line, current_job, backend)
                    parts = line.split("|", 2)
                    if len(parts) == 3 and parts[0] in ("STAGE", "QR"):
                        # The future actuator firmware can keep an outbound
                        # event queued until the Raspberry Pi confirms the DB
                        # accepted it. Never acknowledge before the API call.
                        receipt = "QR" if parts[0] == "QR" else parts[2]
                        mega.send(f"EVENT_OK|{current_job}|{receipt}")
                    if finished:
                        mega.clear(current_job)
                        LOG.info("Job %s finished with verified hardware stages; Mega released", current_job)
                        current_job = None
                except HardwareBridgeError:
                    LOG.exception("Hardware stage rejected; stopped bridge to avoid false progression")
                    raise
        else:
            time.sleep(poll_seconds)


def main(argv: list[str] | None = None):
    parser = argparse.ArgumentParser(description="PERFUMIA paid-order LED + X-axis bridge")
    parser.add_argument("--mode", choices=("probe", "audio", "live"), default="probe")
    parser.add_argument("--port", default=os.getenv("PERFUMIA_ARDUINO_PORT", "/dev/ttyUSB0"))
    parser.add_argument("--interval", type=float, default=3.0)
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    # Acquire process lock BEFORE opening serial: opening /dev/ttyUSB0 can
    # reset the Arduino, even when another agent owns a paid hardware job.
    lock_path = Path.home() / ".local" / "state" / "perfumia-hardware-agent.lock"
    lock_path.parent.mkdir(parents=True, exist_ok=True)
    with lock_path.open("w") as lock:
        try:
            fcntl.flock(lock.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as error:
            raise HardwareBridgeError("Another hardware agent already owns the Arduino serial port") from error
        port = MegaSerial(args.port)
        try:
            port.ping()
            LOG.info("Mega healthy; internal LED is not switched on by PING")
            if args.mode == "probe":
                LOG.info("Probe only: no order claimed. Run --mode live for paid jobs.")
                return
            with AudioControlServer(port) as audio_server:
                thread = threading.Thread(target=audio_server.serve_forever, daemon=True)
                thread.start()
                LOG.info("Local ISD1820 controls ready: %s", audio_server.path)
                try:
                    if args.mode == "audio":
                        LOG.info("Local audio-demo mode: no paid orders will be claimed")
                        while True:
                            time.sleep(1)
                    else:
                        backend = Backend(os.getenv("PERFUMIA_API_URL", DEFAULT_API),
                                          os.getenv("HARDWARE_API_KEY", ""))
                        run_forever(backend, port, args.interval)
                finally:
                    audio_server.shutdown()
                    thread.join(timeout=2)
        finally:
            port.close()


if __name__ == "__main__":
    try:
        main()
    except (HardwareBridgeError, OSError, KeyboardInterrupt) as error:
        LOG.error("Bridge stopped: %s", error)
        sys.exit(1)
