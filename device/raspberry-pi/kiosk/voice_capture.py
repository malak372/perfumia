"""Perfumia Kiosk voice control.

Default: digital ALSA capture from the Raspberry Pi (INMP441 I2S once the
kernel has registered an audio capture device). Recording ends ONLY when the
user taps STOP; the WAV is uploaded to the associated order before checkout.
ISD1820 remains available as a separate local-only demonstration mode.
"""
from __future__ import annotations
import os
import shutil
import signal
import re
import subprocess
import tempfile
from pathlib import Path

def _find_alsa_device(*, capture: bool) -> str:
    """Use an ALSA hardware card, not HDMI/desktop's default input/output.

    A specific device from arecord -l or aplay -l can be set with
    PERFUMIA_ALSA_CAPTURE_DEVICE or PERFUMIA_ALSA_PLAYBACK_DEVICE.
    Never silently claim that an absent I2S kernel driver is a microphone.
    """
    variable = 'PERFUMIA_ALSA_CAPTURE_DEVICE' if capture else 'PERFUMIA_ALSA_PLAYBACK_DEVICE'
    configured = os.getenv(variable, '').strip()
    if configured:
        return configured
    utility = 'arecord' if capture else 'aplay'
    if not shutil.which(utility):
        raise RuntimeError('Install ALSA tools: sudo apt install alsa-utils')
    result = subprocess.run([utility, '-l'], capture_output=True, text=True,
                            timeout=5, check=False)
    devices = []
    for line in result.stdout.splitlines():
        match = re.search(r'card\s+(\d+):.*?device\s+(\d+):', line, re.I)
        if match:
            devices.append((int(match[1]), int(match[2]), line.lower()))
    if capture:
        if not devices:
            raise RuntimeError('No ALSA microphone found. Connect/configure the INMP441 I2S driver, then check: arecord -l')
        # Never silently record from an unrelated sound card. A user can
        # explicitly set PERFUMIA_ALSA_CAPTURE_DEVICE for a custom card.
        candidates = [d for d in devices if any(term in d[2] for term in
                      ('inmp441', 'i2s', 'voice', 'mic', 'sndrpi', 'simple'))]
        if not candidates:
            raise RuntimeError('INMP441 microphone not identified in arecord -l; set PERFUMIA_ALSA_CAPTURE_DEVICE explicitly')
        devices = sorted(candidates, key=lambda item: (not ('inmp441' in item[2] or 'i2s' in item[2]), item[0]))
    else:
        candidates = [d for d in devices if any(term in d[2] for term in
                      ('max98357', 'i2s', 'simple', 'sndrpi', 'googlevoice'))]
        if not candidates:
            raise RuntimeError('No I2S speaker found. Configure MAX98357A, check aplay -l, or set PERFUMIA_ALSA_PLAYBACK_DEVICE')
        devices = candidates
    card, device, _ = devices[0]
    return f'plughw:{card},{device}'


class VoiceRecorder:
    """Digital sound input on Raspberry Pi; no duration timer by default."""
    local_only = False

    def __init__(self, max_seconds=None):
        self.process = None
        self.file = None
        self.playback = None
        self.max_seconds = max_seconds

    def start(self):
        if self.process is not None:
            raise RuntimeError('Recording is already running')
        if not shutil.which('arecord'):
            raise RuntimeError('Install alsa-utils: sudo apt install alsa-utils')
        capture_device = _find_alsa_device(capture=True)
        with tempfile.NamedTemporaryFile(prefix='perfumia-voice-', suffix='.wav', delete=False) as f:
            filename = f.name
        command = ['arecord', '-q', '-D', capture_device,
                   '-f', 'S16_LE', '-r', '16000', '-c', '1', '-t', 'wav']
        # The kiosk never passes a limit. Explicit override is for legacy tests.
        if self.max_seconds:
            command += ['-d', str(self.max_seconds)]
        command.append(filename)
        self.file = filename
        try:
            self.process = subprocess.Popen(command, stdout=subprocess.DEVNULL,
                                            stderr=subprocess.PIPE)
            try:
                self.process.wait(timeout=0.45)
            except subprocess.TimeoutExpired:
                return filename
            _, err = self.process.communicate()
            message = err.decode(errors='replace')[-300:]
            self.process = None
            self.discard()
            raise RuntimeError('Microphone could not start: ' + message)
        except OSError as error:
            self.process = None
            self.discard()
            raise RuntimeError('Cannot start ALSA microphone: ' + str(error)) from error

    def stop(self):
        # STOP means stop the ALSA capture process, not remove 3.3V electrical
        # power from the INMP441 microphone. No recording occurs after STOP.
        if self.process is None:
            return self.file
        recorder = self.process
        if recorder.poll() is None:
            recorder.send_signal(signal.SIGINT)  # arecord finalizes WAV header
        try:
            recorder.communicate(timeout=4)
        except subprocess.TimeoutExpired as error:
            recorder.kill()
            recorder.communicate()
            self.process = None
            self.discard()
            raise RuntimeError('Microphone did not stop normally; please record again') from error
        self.process = None
        if not self.file or not Path(self.file).is_file() or Path(self.file).stat().st_size <= 44:
            self.discard()
            raise RuntimeError('No audio recorded. Check arecord -l and microphone wiring.')
        return self.file

    def play(self):
        if self.process is not None:
            raise RuntimeError('Stop recording before playback')
        if not self.file or not Path(self.file).is_file():
            raise RuntimeError('Record a voice message first')
        playback_device = _find_alsa_device(capture=False)
        if self.playback is not None and self.playback.poll() is None:
            self.playback.terminate()
        try:
            self.playback = subprocess.Popen(['aplay', '-q', '-D', playback_device, self.file],
                                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except OSError as error:
            raise RuntimeError('Cannot play through MAX98357A: ' + str(error)) from error

    def discard(self):
        if self.process is not None:
            if self.process.poll() is None:
                self.process.send_signal(signal.SIGINT)
            try:
                self.process.communicate(timeout=3)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.communicate()
            self.process = None
        if self.playback is not None and self.playback.poll() is None:
            self.playback.terminate()
        self.playback = None
        if self.file:
            try:
                os.remove(self.file)
            except FileNotFoundError:
                pass
        self.file = None

# ISD1820 mode for a local, on-chip recording demo. The ISD1820 does not
# expose digitized audio, so these recordings CANNOT be uploaded to Railway.
# To save/send an audio note with an order, a separate capture device is required.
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
                raise RuntimeError(
                    'Arduino audio service unavailable. Check: '
                    'sudo systemctl status perfumia-hardware-agent.service'
                ) from error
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
    mode = os.getenv('PERFUMIA_VOICE_MODE', 'pi_i2s').lower().strip()
    if mode == 'isd1820':
        return ISD1820Recorder()
    if mode in ('pi_i2s', 'usb'):
        return VoiceRecorder()
    if mode == 'hybrid':
        return HybridVoiceRecorder()
    raise RuntimeError('PERFUMIA_VOICE_MODE must be pi_i2s, usb, isd1820, or hybrid')
