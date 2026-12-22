"""Recording is on the Pi only and lives exactly between RECORD and STOP."""
import os
import signal
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch
import voice_capture


class RecordStopTests(unittest.TestCase):
    def test_record_starts_alsa_and_stop_sends_sigint(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "record.wav"
            path.write_bytes(b"RIFF" + b"x" * 96)
            process = MagicMock()
            process.wait.side_effect = voice_capture.subprocess.TimeoutExpired("arecord", .45)
            process.poll.return_value = None
            with patch.object(voice_capture, "_find_alsa_device", return_value="plughw:2,0"), \
                 patch.object(voice_capture.shutil, "which", return_value="/usr/bin/arecord"), \
                 patch.object(voice_capture.tempfile, "NamedTemporaryFile") as tempfile_mock, \
                 patch.object(voice_capture.subprocess, "Popen", return_value=process) as popen:
                tempfile_mock.return_value.__enter__.return_value.name = str(path)
                recorder = voice_capture.VoiceRecorder()
                recorder.start()
                self.assertIs(recorder.process, process)
                self.assertEqual(popen.call_count, 1)
                self.assertEqual(recorder.stop(), str(path))
                process.send_signal.assert_called_once_with(signal.SIGINT)
                self.assertIsNone(recorder.process)

    def test_unidentified_capture_device_never_records(self):
        with patch.dict(os.environ, {}, clear=True), \
             patch.object(voice_capture.shutil, "which", return_value="/usr/bin/arecord"), \
             patch.object(voice_capture.subprocess, "run") as run:
            run.return_value.stdout = "card 0: random [HDMI], device 0: something\n"
            with self.assertRaisesRegex(RuntimeError, "INMP441 microphone not identified"):
                voice_capture._find_alsa_device(capture=True)

if __name__ == "__main__":
    unittest.main()
