"""No microphone or live API required to validate the kiosk I2S contract."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock
import voice_capture
import api_client

class I2SVoiceTests(unittest.TestCase):
    def test_defaults_to_pi_i2s(self):
        with patch.dict(os.environ, {}, clear=True):
            recorder = voice_capture.make_voice_recorder()
        self.assertIsInstance(recorder, voice_capture.VoiceRecorder)
        self.assertIsNone(recorder.max_seconds)
        self.assertFalse(recorder.local_only)

    def test_launcher_defaults_to_pi_i2s(self):
        text = (Path(__file__).parent / 'run.sh').read_text()
        self.assertIn('PERFUMIA_VOICE_MODE:-pi_i2s', text)

    def test_detection_uses_recording_not_hdmi_output(self):
        sample = '**** List of CAPTURE Hardware Devices ****\ncard 2: mic [INMP441 I2S], device 0: record\n'
        with patch.object(voice_capture.shutil, 'which', return_value='/usr/bin/arecord'):
            with patch.object(voice_capture.subprocess, 'run') as run:
                run.return_value = MagicMock(stdout=sample)
                with patch.dict(os.environ, {}, clear=True):
                    self.assertEqual(voice_capture._find_alsa_device(capture=True), 'plughw:2,0')

    def test_no_capture_card_fails_clear(self):
        with patch.object(voice_capture.shutil, 'which', return_value='/usr/bin/arecord'):
            with patch.object(voice_capture.subprocess, 'run') as run:
                run.return_value = MagicMock(stdout='**** List of CAPTURE Hardware Devices ****\n')
                with patch.dict(os.environ, {}, clear=True):
                    with self.assertRaisesRegex(RuntimeError, 'No ALSA microphone'):
                        voice_capture._find_alsa_device(capture=True)

    def test_capture_uses_no_duration_flag(self):
        with tempfile.TemporaryDirectory() as d:
            with patch.object(voice_capture, '_find_alsa_device', return_value='plughw:2,0'):
                with patch.object(voice_capture.shutil, 'which', return_value='/usr/bin/arecord'):
                    with patch.object(voice_capture.subprocess, 'Popen') as popen:
                        popen.return_value.wait.side_effect = voice_capture.subprocess.TimeoutExpired('arecord', .45)
                        with patch.object(voice_capture.tempfile, 'NamedTemporaryFile') as file:
                            file.return_value.__enter__.return_value.name = str(Path(d) / 'voice.wav')
                            r = voice_capture.VoiceRecorder()
                            r.start()
                            cmd = popen.call_args.args[0]
                            self.assertNotIn('-d', cmd)
                            self.assertIn('plughw:2,0', cmd)
                            r.process = None
                            r.file = None

    def test_recording_blocks_kiosk_inactivity_reset(self):
        text = (Path(__file__).parent / 'app.py').read_text()
        self.assertIn('self.recorder.process is None and self.stage not in', text)

    def test_legacy_isd1820_is_explicit(self):
        with patch.dict(os.environ, {'PERFUMIA_VOICE_MODE': 'isd1820'}):
            recorder = voice_capture.make_voice_recorder()
        self.assertTrue(recorder.local_only)

    def test_wrong_voice_ready_does_not_claim_saved(self):
        import json
        class Response:
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def read(self, *_): return json.dumps({'voiceReady': False}).encode()
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / 'a.wav'
            path.write_bytes(b'RIFF' + b'x' * 100)
            with patch.object(api_client.urllib.request, 'urlopen', return_value=Response()):
                with self.assertRaisesRegex(api_client.ApiError, 'did not confirm'):
                    api_client.upload_voice('123e4567-e89b-42d3-a456-426614174000', 'guest', str(path))

if __name__ == '__main__': unittest.main()
