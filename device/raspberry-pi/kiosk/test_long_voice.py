"""Long-recording regression tests; no microphone, Arduino, or network needed."""
from __future__ import annotations

import io
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import api_client
import voice_capture

ORDER = '123e4567-e89b-42d3-a456-426614174000'


class FakeResponse:
    def __enter__(self):
        return self
    def __exit__(self, *_):
        return False
    def read(self, *_):
        return b'{"voiceReady":true}'


class LongVoiceTests(unittest.TestCase):
    def test_hybrid_has_no_duration_cap(self):
        recorder = voice_capture.HybridVoiceRecorder()
        self.assertIsNone(recorder.max_seconds)
        self.assertIsNone(recorder.digital.max_seconds)
        self.assertEqual(recorder.chip.max_seconds, 9)  # The chip is physical, not software.

    def test_ordinary_usb_recording_has_no_auto_duration_flag(self):
        self.assertIsNone(voice_capture.VoiceRecorder().max_seconds)

    def test_short_wav_keeps_wav_upload_contract(self):
        with tempfile.TemporaryDirectory() as d:
            wav = Path(d) / 'voice.wav'
            wav.write_bytes(b'RIFF' + b'x'*100)
            with patch.object(api_client.urllib.request, 'urlopen', return_value=FakeResponse()) as urlopen:
                result = api_client.upload_voice(ORDER, 'guest', str(wav))
            self.assertTrue(result['voiceReady'])
            request = urlopen.call_args.args[0]
            self.assertIn(b'filename="message.wav"', request.data)
            self.assertIn(b'Content-Type: audio/wav', request.data)
            self.assertEqual(wav.read_bytes()[:4], b'RIFF')

    def test_oversize_wav_transcodes_to_ogg_and_preserves_original(self):
        if not api_client.shutil.which('ffmpeg'):
            self.skipTest('ffmpeg not installed on the test host')
        import wave
        with tempfile.TemporaryDirectory() as d:
            wav = Path(d) / 'long.wav'
            # >10MB valid 16-bit mono 16k WAV: ~6 minutes of silence.
            with wave.open(str(wav), 'wb') as file:
                file.setnchannels(1)
                file.setsampwidth(2)
                file.setframerate(16000)
                frame = b'\x00\x00' * 16000
                for _ in range(330):
                    file.writeframesraw(frame)
            self.assertGreater(wav.stat().st_size, api_client.VOICE_MAX_UPLOAD_BYTES)
            with patch.object(api_client.urllib.request, 'urlopen', return_value=FakeResponse()) as urlopen:
                result = api_client.upload_voice(ORDER, 'guest', str(wav))
            self.assertTrue(result['voiceReady'])
            request = urlopen.call_args.args[0]
            self.assertIn(b'filename="message.ogg"', request.data[:250])
            self.assertIn(b'Content-Type: audio/ogg', request.data[:250])
            self.assertIn(b'OggS', request.data[:280])
            self.assertGreater(wav.stat().st_size, api_client.VOICE_MAX_UPLOAD_BYTES)

    def test_oversize_without_ffmpeg_explains_requirement(self):
        with tempfile.TemporaryDirectory() as d:
            wav = Path(d) / 'long.wav'
            with open(wav,'wb') as f:
                f.truncate(api_client.VOICE_MAX_UPLOAD_BYTES + 1)
            with patch.object(api_client.shutil,'which', return_value=None):
                with self.assertRaisesRegex(api_client.ApiError, 'sudo apt install ffmpeg'):
                    api_client.upload_voice(ORDER, 'guest', str(wav))


if __name__ == '__main__':
    unittest.main()
