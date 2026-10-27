"""Standalone tests for local audio-demo vs uploadable WAV mode."""
import unittest
from unittest.mock import patch
import voice_capture

class RecorderTests(unittest.TestCase):
    def test_default_is_uploadable_hybrid_mode(self):
        with patch.dict('os.environ', {}, clear=True):
            self.assertIsInstance(voice_capture.make_voice_recorder(), voice_capture.HybridVoiceRecorder)

    def test_usb_mode_remains_available(self):
        with patch.dict('os.environ', {'PERFUMIA_VOICE_MODE': 'usb'}):
            self.assertIsInstance(voice_capture.make_voice_recorder(), voice_capture.VoiceRecorder)

    def test_analog_mode_never_claims_to_have_file(self):
        with patch.dict('os.environ', {'PERFUMIA_VOICE_MODE':'isd1820'}):
            record=voice_capture.make_voice_recorder()
        self.assertTrue(record.local_only)
        self.assertIsNone(record.file)
        with patch.object(record, '_control', return_value='OK|VOICE|ACK|REC_STARTED') as control:
            record.start()
            self.assertTrue(record.process)
            self.assertIsNone(record.file)
            control.assert_any_call('record')
        with patch.object(record, '_control', return_value='OK|VOICE|ACK|REC_STOPPED'):
            record.stop()
        self.assertTrue(record.has_recording)
        self.assertIsNone(record.file)
        with patch.object(record, '_control', side_effect=['OK|VOICE|STATUS|READY_TO_PLAY','OK|VOICE|ACK|PLAYING']) as control:
            record.play()
            self.assertEqual(control.call_count, 2)

    def test_bad_mode_is_rejected(self):
        with patch.dict('os.environ', {'PERFUMIA_VOICE_MODE':'invalid'}):
            with self.assertRaises(RuntimeError):
                voice_capture.make_voice_recorder()

if __name__=='__main__':
    unittest.main()
