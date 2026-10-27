"""Local Pi USB mic WAV capture + optional ISD1820 analog demo controls.

ISD1820 alone does not export digital audio. Hybrid mode uses a USB mic to
record the same spoken message as a real WAV for the existing backend upload.
"""
from __future__ import annotations
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

class VoiceRecorder:
    def __init__(self, max_seconds=None):
        self.process = None
        self.file = None
        self.playback = None
        self.max_seconds = max_seconds

    def start(self):
        if self.process is not None:
            raise RuntimeError("Recording is already running")
        if not shutil.which("arecord"):
            raise RuntimeError("Install alsa-utils and connect a USB microphone")
        with tempfile.NamedTemporaryFile(prefix="perfumia-voice-", suffix=".wav", delete=False) as f:
            filename = f.name
        self.file = filename
        command = ["arecord", "-q", "-f", "S16_LE", "-r", "16000", "-c", "1", "-t", "wav"]
        # Optional explicit capture device if the Pi has multiple ALSA devices.
        capture_device = os.getenv("PERFUMIA_ALSA_CAPTURE_DEVICE", "").strip()
        if capture_device:
            command.extend(["-D", capture_device])
        if self.max_seconds:
            command.extend(["-d", str(self.max_seconds)])
        command.append(filename)
        self.process = subprocess.Popen(command,
                                        stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        try:
            self.process.wait(timeout=.4)
        except subprocess.TimeoutExpired:
            return filename
        error = self.process.stderr.read().decode(errors="replace")[-250:]
        self.process = None
        self.discard()
        raise RuntimeError("Microphone unavailable: " + error)

    def stop(self):
        if self.process is None:
            return self.file
        if self.process.poll() is None:
            self.process.terminate()
        try:
            self.process.communicate(timeout=3)
        except subprocess.TimeoutExpired:
            self.process.kill()
            self.process.communicate()
        self.process = None
        if not self.file or Path(self.file).stat().st_size <= 44:
            self.discard()
            raise RuntimeError("No audio recorded")
        # Capture is controlled by the on-screen STOP button, never a timer.
        # If a long WAV exceeds the backend's 10-MB *upload* limit, the API
        # client transcodes it to compressed Ogg/Opus after recording stops.
        return self.file

    def play(self):
        if self.process is not None:
            raise RuntimeError("Stop recording before playback")
        if not self.file or not Path(self.file).is_file():
            raise RuntimeError("Record a message first")
        if not shutil.which("aplay"):
            raise RuntimeError("Install alsa-utils and connect a speaker")
        if self.playback is not None and self.playback.poll() is None:
            self.playback.terminate()
        self.playback = subprocess.Popen(["aplay", "-q", self.file], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    def discard(self):
        if self.process is not None:
            try:
                self.stop()
            except (RuntimeError, OSError):
                # A failed / empty capture must still be cleaned up.
                self.process = None
        if self.playback is not None and self.playback.poll() is None:
            self.playback.terminate()
        self.playback = None
        if self.file:
            try: os.remove(self.file)
            except FileNotFoundError: pass
        self.file = None

# ISD1820 mode for a local, on-chip recording demo. The ISD1820 does not
# expose digitized audio, so these recordings CANNOT be uploaded to Railway.
# To save/send an audio note with an order, use hybrid (default) or USB mode.
import socket


def local_audio_socket() -> str:
    return str(Path.home() / '.local' / 'state' / 'perfumia' / 'mega-audio.sock')


class ISD1820Recorder:
    local_only = True
    max_seconds = 9

    def __init__(self):
        self.process = None  # UI uses this to show STOP while the chip records.
        self.file = None     # Never claim that analog chip memory is a WAV file.
        self.has_recording = False
        self.playback = None

    def _control(self, action: str) -> str:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as conn:
            conn.settimeout(3.5)
            try:
                conn.connect(local_audio_socket())
            except (OSError, ConnectionRefusedError) as error:
                raise RuntimeError('Arduino audio agent is not running; start main.py --mode audio') from error
            conn.sendall((action + '\n').encode('ascii'))
            line = b''
            while not line.endswith(b'\n') and len(line) <= 180:
                data = conn.recv(180)
                if not data:
                    break
                line += data
            value = line.decode('utf-8', errors='replace').strip()
            if not value.startswith('OK|'):
                raise RuntimeError(value or 'ISD1820 did not acknowledge the command')
            return value

    def _sync_state(self):
        reply = self._control('status')
        if 'RECORDING' in reply:
            self.process = True
        elif self.process is not None:
            self.process = None
            self.has_recording = True

    def start(self):
        self._sync_state()
        if self.process:
            raise RuntimeError('Recording is already running')
        self._control('record')
        self.process = True
        self.has_recording = False

    def stop(self):
        self._control('stop')
        self.process = None
        self.has_recording = True
        return None

    def play(self):
        self._sync_state()
        if self.process:
            raise RuntimeError('Stop recording before listening')
        if not self.has_recording:
            raise RuntimeError('Record a local demo first')
        self._control('play')

    def discard(self):
        if self.process:
            try:
                self._control('stop')
            except (OSError, RuntimeError):
                pass  # Arduino automatically releases REC after nine seconds.
            finally:
                self.process = None
        # A local reset of UI state does not erase the chip's stored waveform.
        self.has_recording = False
        self.file = None


class HybridVoiceRecorder:
    """Record on ISD1820 for local replay AND independently on Pi USB mic.

    The two microphones hear the same spoken message; the ISD1820's analog
    memory is NOT being copied to the WAV. Upload uses only the USB capture.
    """
    local_only = False
    max_seconds = None  # The USB microphone continues until STOP is tapped.

    def __init__(self):
        self.chip = ISD1820Recorder()
        self.digital = VoiceRecorder()
        self.process = None
        self.file = None
        self.has_recording = False
        self.playback = None

    def start(self):
        if self.process is not None:
            raise RuntimeError('Recording is already running')
        # Check digital capture *first*. Never claim an uploadable recording if
        # an ALSA input is missing, even when the chip can still record.
        self.digital.discard()
        self.chip.discard()
        self.digital.start()
        try:
            self.chip.start()
        except (RuntimeError, OSError):
            self.digital.discard()
            raise
        self.process = self.digital.process
        self.file = self.digital.file
        self.has_recording = False

    def stop(self):
        if self.process is None:
            return self.file
        chip_error = None
        try:
            self.chip.stop()
        except (RuntimeError, OSError) as exc:
            chip_error = exc
        try:
            wav_file = self.digital.stop()
        except (RuntimeError, OSError):
            # Never keep a partial or invalid WAV that would turn an order
            # into VOICE or be uploaded later.
            self.digital.discard()
            self.file = None
            self.has_recording = False
            raise
        finally:
            self.process = None
        if chip_error is not None:
            self.digital.discard()
            self.file = None
            self.has_recording = False
            raise RuntimeError('ISD1820 stop failed; please record again: ' + str(chip_error))
        self.file = wav_file
        self.has_recording = True
        return self.file

    def play(self):
        if self.process is not None:
            raise RuntimeError('Stop recording before listening')
        if not self.has_recording or not self.file:
            raise RuntimeError('Record a voice message first')
        # The ISD1820 can replay only its first ~9 seconds. Optional full
        # playback via the Pi's audio output uses the entire recorded WAV.
        output = os.getenv('PERFUMIA_HYBRID_PLAYBACK', 'isd1820').strip().lower()
        if output == 'pi':
            self.digital.play()
        elif output == 'isd1820':
            self.chip.play()
        else:
            raise RuntimeError('PERFUMIA_HYBRID_PLAYBACK must be isd1820 or pi')

    def discard(self):
        try:
            self.chip.discard()
        finally:
            self.digital.discard()
        self.process = None
        self.file = None
        self.has_recording = False


def make_voice_recorder():
    mode = os.getenv('PERFUMIA_VOICE_MODE', 'hybrid').lower().strip()
    if mode == 'isd1820':
        return ISD1820Recorder()
    if mode == 'usb':
        return VoiceRecorder()
    if mode == 'hybrid':
        return HybridVoiceRecorder()
    raise RuntimeError('PERFUMIA_VOICE_MODE must be usb, isd1820, or hybrid')
