"""Local ALSA voice recorder for Raspberry Pi 5. Never auto-opens microphone."""
from __future__ import annotations
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

class VoiceRecorder:
    def __init__(self):
        self.process = None
        self.file = None
        self.playback = None

    def start(self):
        if self.process is not None:
            raise RuntimeError("Recording is already running")
        if not shutil.which("arecord"):
            raise RuntimeError("Install alsa-utils and connect a USB microphone")
        with tempfile.NamedTemporaryFile(prefix="perfumia-voice-", suffix=".wav", delete=False) as f:
            filename = f.name
        self.file = filename
        self.process = subprocess.Popen(["arecord", "-q", "-f", "S16_LE", "-r", "16000", "-c", "1", "-t", "wav", filename],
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
        if Path(self.file).stat().st_size > 10 * 1024 * 1024:
            self.discard()
            raise RuntimeError("Recording is too long (max 10 MB)")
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
            self.stop()
        if self.playback is not None and self.playback.poll() is None:
            self.playback.terminate()
        self.playback = None
        if self.file:
            try: os.remove(self.file)
            except FileNotFoundError: pass
        self.file = None
