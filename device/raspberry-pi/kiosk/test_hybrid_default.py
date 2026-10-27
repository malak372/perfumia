"""The Raspberry Pi launcher and the direct Python entry point must agree."""
import os
import unittest
from pathlib import Path
from unittest.mock import patch
import voice_capture


class HybridDefaultTests(unittest.TestCase):
    def test_python_factory_defaults_to_hybrid(self):
        with patch.dict(os.environ, {}, clear=True):
            recorder = voice_capture.make_voice_recorder()
            self.assertIsInstance(recorder, voice_capture.HybridVoiceRecorder)
            self.assertIsNone(recorder.max_seconds)

    def test_launch_script_defaults_to_hybrid_without_overwriting_custom_mode(self):
        content = (Path(__file__).resolve().parent / 'run.sh').read_text()
        self.assertIn('export PERFUMIA_VOICE_MODE="${PERFUMIA_VOICE_MODE:-hybrid}"', content)


if __name__ == '__main__':
    unittest.main()
