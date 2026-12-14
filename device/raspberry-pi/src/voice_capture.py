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
import wave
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
        devices = [d for d in candidates if 'hdmi' not in d[2]]
        if not devices:
            raise RuntimeError('No non-HDMI I2S speaker found')
    card, device, _ = devices[0]
    return f'plughw:{card},{device}'


def enhance_pcm(raw: str, destination: str, *, rate: int = 48000,
                bits: int = 32, channels: int = 2) -> None:
    """Convert headerless ALSA PCM to a finalized, browser-compatible WAV.

    INMP441 L/R is grounded, so only channel 1 carries the voice. SoX
    applies the experimentally selected filters and peak normalization.
    The final file is mono, signed 16-bit PCM at 48 kHz for upload.
    """
    frame_bytes = (bits // 8) * channels
    size = Path(raw).stat().st_size
    if size < frame_bytes or size % frame_bytes:
        raise RuntimeError('Incomplete microphone recording; please record again')
    if not shutil.which('sox'):
        raise RuntimeError('Install audio processing: sudo apt install sox')
    result = subprocess.run([
        'sox', '-t', 'raw', '-L', '-e', 'signed-integer', '-b', str(bits),
        '-r', str(rate), '-c', str(channels), raw,
        '-t', 'wav', '-e', 'signed-integer', '-b', '16', '-r', '48000',
        destination, 'remix', '1', 'highpass', '100', 'lowpass', '7500',
        'gain', '-n', '-3', 'rate', '48000'],
        capture_output=True, text=True, timeout=120, check=False)
    if result.returncode:
        raise RuntimeError('Voice processing failed: ' + result.stderr.strip()[-200:])
    # Validate the physical PCM payload, not just the RIFF header's duration.
    with wave.open(destination, 'rb') as wav:
        expected = wav.getnframes() * wav.getnchannels() * wav.getsampwidth()
        if (wav.getnchannels(), wav.getsampwidth(), wav.getframerate()) != (1, 2, 48000) or expected == 0:
            raise RuntimeError('Invalid processed WAV')
        actual = 0
        while True:
            chunk = wav.readframes(65536)
            if not chunk:
                break
            actual += len(chunk)
        if actual != expected:
            raise RuntimeError('Incomplete processed WAV')


class VoiceRecorder:
    """Record until STOP, publish only the enhanced WAV, replay via PipeWire."""
    local_only = False

    def __init__(self, max_seconds=None):
        self.process = None
        self.file = None  # Only a complete, enhanced WAV may be uploaded.
        self.raw = None
        self.playback = None
        self.max_seconds = max_seconds
        self._rate, self._bits, self._channels = 48000, 32, 2

    def _stop_playback(self):
        if self.playback is not None:
            player = self.playback
            if player.poll() is None:
                player.terminate()
                try:
                    player.communicate(timeout=2)
                except subprocess.TimeoutExpired:
                    player.kill()
                    player.communicate()
            else:
                player.communicate()
            self.playback = None

    def playback_error(self):
        """Called by the Qt timer; report asynchronous playback failures."""
        if self.playback is None or self.playback.poll() is None:
            return None
        player = self.playback
        self.playback = None
        _, err = player.communicate()
        if player.returncode:
            return 'Speaker playback failed: ' + err.decode(errors='replace').strip()[-150:]
        return None

    def start(self):
        if self.process is not None:
            raise RuntimeError('Recording is already running')
        if not shutil.which('arecord') or not shutil.which('sox'):
            raise RuntimeError('Install audio tools: sudo apt install alsa-utils sox')
        capture_device = _find_alsa_device(capture=True)
        self.discard()  # Never leave an old message attached to a new recording.
        # Preserve generic USB/hybrid support; I2S uses the tested stereo format.
        mode = os.getenv('PERFUMIA_VOICE_MODE', 'pi_i2s').strip().lower()
        if mode in ('usb', 'hybrid'):
            self._rate, self._bits, self._channels = 16000, 16, 1
        else:
            self._rate, self._bits, self._channels = 48000, 32, 2
        with tempfile.NamedTemporaryFile(prefix='perfumia-voice-', suffix='.raw', delete=False) as f:
            self.raw = f.name
        command = ['arecord', '-q', '-D', capture_device, '-f', f'S{self._bits}_LE',
                   '-r', str(self._rate), '-c', str(self._channels), '-t', 'raw']
        if self.max_seconds:
            command += ['-d', str(self.max_seconds)]
        command.append(self.raw)
        try:
            self.process = subprocess.Popen(command, stdout=subprocess.DEVNULL,
                                            stderr=subprocess.PIPE, start_new_session=True)
            try:
                self.process.wait(timeout=.45)
            except subprocess.TimeoutExpired:
                return self.raw
            _, err = self.process.communicate()
            raise RuntimeError('Microphone could not start: ' + err.decode(errors='replace')[-200:])
        except (OSError, RuntimeError) as error:
            self.discard()
            raise RuntimeError(str(error)) from error

    def stop(self):
        if self.process is None:
            return self.file
        recorder = self.process
        destination = None
        try:
            if recorder.poll() is None:
                recorder.send_signal(signal.SIGINT)
            _, err = recorder.communicate(timeout=4)
            if recorder.returncode not in (0, -signal.SIGINT, 128 + signal.SIGINT):
                raise RuntimeError('Microphone capture failed: ' + err.decode(errors='replace')[-180:])
            self.process = None
            with tempfile.NamedTemporaryFile(prefix='perfumia-voice-', suffix='.wav', delete=False) as f:
                destination = f.name
            enhance_pcm(self.raw, destination, rate=self._rate, bits=self._bits, channels=self._channels)
            self.file = destination
            destination = None
            return self.file
        except (OSError, ValueError, wave.Error, EOFError, RuntimeError, subprocess.TimeoutExpired) as error:
            self.discard()
            raise RuntimeError('Recording could not be finalized: ' + str(error)) from error
        finally:
            if destination:
                Path(destination).unlink(missing_ok=True)
            if self.raw:
                Path(self.raw).unlink(missing_ok=True)
                self.raw = None

    def play(self):
        if self.process is not None:
            raise RuntimeError('Stop recording before playback')
        if not self.file or not Path(self.file).is_file():
            raise RuntimeError('Record a voice message first')
        self._stop_playback()
        if not shutil.which('pw-play'):
            raise RuntimeError('PipeWire player missing: install pipewire-bin')
        # Use the tested desktop audio route rather than competing for ALSA.
        command = ['pw-play']
        target = os.getenv('PERFUMIA_PIPEWIRE_PLAYBACK_TARGET', '').strip()
        if target:
            command += ['--target', target]
        command.append(self.file)
        try:
            self.playback = subprocess.Popen(command, stdout=subprocess.DEVNULL,
                                             stderr=subprocess.PIPE, start_new_session=True)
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
        self._stop_playback()
        for filename in (self.file, self.raw):
            if filename:
                Path(filename).unlink(missing_ok=True)
        self.file = self.raw = None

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
