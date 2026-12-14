"""Offline regression tests for complete PCM recording and playback."""
import math
import os
import signal
import struct
import tempfile
import unittest
import wave
from pathlib import Path
from unittest.mock import MagicMock, patch
import voice_capture


class RecordStopTests(unittest.TestCase):
    @unittest.skipUnless(voice_capture.shutil.which('sox'), 'SoX required')
    def test_record_stop_creates_valid_enhanced_wav(self):
        with patch.dict(os.environ, {'PERFUMIA_VOICE_MODE': 'pi_i2s'}), \
             patch.object(voice_capture, '_find_alsa_device', return_value='plughw:2,0'), \
             patch.object(voice_capture.subprocess, 'Popen', wraps=voice_capture.subprocess.Popen) as popen:
            # Mock ALSA only, leaving the real SoX subprocess available.
            original = popen._mock_wraps
            capture = MagicMock()
            capture.wait.side_effect = voice_capture.subprocess.TimeoutExpired('arecord', .45)
            capture.poll.return_value = None
            capture.communicate.return_value = (None, b'')
            capture.returncode = 0
            def launch(cmd, *args, **kwargs):
                return capture if cmd[0] == 'arecord' else original(cmd, *args, **kwargs)
            popen.side_effect = launch
            r = voice_capture.VoiceRecorder()
            # Mock only the executable existence check for arecord.
            real_which = voice_capture.shutil.which
            with patch.object(voice_capture.shutil, 'which', side_effect=lambda name: '/usr/bin/arecord' if name == 'arecord' else real_which(name)):
                raw = r.start()
                self.assertIsNone(r.file)
                cmd = popen.call_args.args[0]
                self.assertIn('S32_LE', cmd)
                self.assertIn('raw', cmd)
                self.assertNotIn('-d', cmd)
                Path(raw).write_bytes(b''.join(struct.pack('<ii', int(5000000*math.sin(2*math.pi*440*i/48000)), 0) for i in range(48000)))
                try:
                    output = r.stop()
                    capture.send_signal.assert_called_once_with(signal.SIGINT)
                    self.assertIsNone(r.process)
                    self.assertFalse(Path(raw).exists())
                    with wave.open(output, 'rb') as wav:
                        self.assertEqual((wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getnframes()), (1,2,48000,48000))
                        data = struct.unpack('<48000h', wav.readframes(48000))
                        self.assertGreater(max(abs(v) for v in data), 22000)
                finally:
                    r.discard()

    def test_unidentified_capture_device_never_records(self):
        with patch.dict(os.environ, {}, clear=True), \
             patch.object(voice_capture.shutil, 'which', return_value='/usr/bin/arecord'), \
             patch.object(voice_capture.subprocess, 'run') as run:
            run.return_value.stdout = 'card 0: random [HDMI], device 0: something\n'
            with self.assertRaisesRegex(RuntimeError, 'INMP441 microphone not identified'):
                voice_capture._find_alsa_device(capture=True)

    def test_partial_pcm_is_rejected(self):
        with tempfile.TemporaryDirectory() as d:
            raw = Path(d) / 'bad.raw'
            raw.write_bytes(b'123')
            with self.assertRaisesRegex(RuntimeError, 'Incomplete'):
                voice_capture.enhance_pcm(str(raw), str(Path(d)/'bad.wav'))

    def test_play_uses_pipewire_and_reports_errors(self):
        with tempfile.TemporaryDirectory() as d:
            r = voice_capture.VoiceRecorder()
            r.file = str(Path(d)/'ready.wav')
            Path(r.file).touch()
            with patch.dict(os.environ, {'PERFUMIA_PIPEWIRE_PLAYBACK_TARGET': 'speaker-node'}), \
                 patch.object(voice_capture.shutil, 'which', return_value='/usr/bin/pw-play'), \
                 patch.object(voice_capture.subprocess, 'Popen') as popen:
                r.play()
                self.assertEqual(popen.call_args.args[0], ['pw-play', '--target', 'speaker-node', r.file])
                popen.return_value.poll.return_value = 1
                popen.return_value.returncode = 1
                popen.return_value.communicate.return_value = (None, b'connection failed')
                self.assertIn('connection failed', r.playback_error())
                r.discard()

if __name__ == '__main__': unittest.main()
