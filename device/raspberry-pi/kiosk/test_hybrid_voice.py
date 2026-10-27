"""Offline USB+ISD tests; no audio hardware, orders, or network required."""
import os
import unittest
from unittest.mock import patch

import voice_capture


class Chip:
    def __init__(self):
        self.events = []
        self.fail_start = False
        self.fail_stop = False
    def discard(self):
        self.events.append('discard')
    def start(self):
        self.events.append('start')
        if self.fail_start:
            raise RuntimeError('chip not reachable')
    def stop(self):
        self.events.append('stop')
        if self.fail_stop:
            raise RuntimeError('chip failed')
    def play(self):
        self.events.append('play')


class Digital:
    def __init__(self):
        self.events = []
        self.process = object()
        self.file = '/tmp/mock-message.wav'
        self.fail_stop = False
        self.fail_start = False
    def discard(self):
        self.events.append('discard')
    def start(self):
        self.events.append('start')
        if self.fail_start:
            raise RuntimeError('USB microphone unavailable')
    def stop(self):
        self.events.append('stop')
        if self.fail_stop:
            raise RuntimeError('No audio recorded')
        return self.file


class HybridTests(unittest.TestCase):
    def recorder(self):
        with patch.object(voice_capture, 'VoiceRecorder') as digital_cls, \
                patch.object(voice_capture, 'ISD1820Recorder') as chip_cls:
            digital_cls.return_value = Digital()
            chip_cls.return_value = Chip()
            return voice_capture.HybridVoiceRecorder()

    def test_hybrid_mode_is_selected(self):
        with patch.dict(os.environ, {'PERFUMIA_VOICE_MODE': 'hybrid'}):
            self.assertIsInstance(voice_capture.make_voice_recorder(), voice_capture.HybridVoiceRecorder)

    def test_records_local_and_wav_and_listens_on_chip(self):
        recorder = self.recorder()
        recorder.start()
        self.assertEqual(recorder.chip.events, ['discard', 'start'])
        self.assertEqual(recorder.digital.events, ['discard', 'start'])
        self.assertIsNotNone(recorder.process)
        self.assertEqual(recorder.stop(), '/tmp/mock-message.wav')
        self.assertIsNone(recorder.process)
        self.assertTrue(recorder.has_recording)
        recorder.play()
        self.assertEqual(recorder.chip.events, ['discard', 'start', 'stop', 'play'])
        recorder.discard()
        self.assertIsNone(recorder.file)

    def test_usb_failure_never_starts_chip(self):
        recorder = self.recorder()
        recorder.digital.fail_start = True
        with self.assertRaisesRegex(RuntimeError, 'USB'):
            recorder.start()
        self.assertEqual(recorder.chip.events, ['discard'])
        self.assertIsNone(recorder.file)

    def test_chip_start_failure_discards_usb(self):
        recorder = self.recorder()
        recorder.chip.fail_start = True
        with self.assertRaisesRegex(RuntimeError, 'chip not reachable'):
            recorder.start()
        self.assertEqual(recorder.digital.events, ['discard', 'start', 'discard'])
        self.assertIsNone(recorder.file)

    def test_missing_wav_is_never_uploadable(self):
        recorder = self.recorder()
        recorder.start()
        recorder.digital.fail_stop = True
        with self.assertRaisesRegex(RuntimeError, 'No audio'):
            recorder.stop()
        self.assertIsNone(recorder.process)
        self.assertIsNone(recorder.file)
        self.assertFalse(recorder.has_recording)

    def test_chip_stop_failure_is_not_uploadable(self):
        recorder = self.recorder()
        recorder.start()
        recorder.chip.fail_stop = True
        with self.assertRaisesRegex(RuntimeError, 'ISD1820 stop failed'):
            recorder.stop()
        self.assertIsNone(recorder.file)
        self.assertFalse(recorder.has_recording)


if __name__ == '__main__':
    unittest.main()
