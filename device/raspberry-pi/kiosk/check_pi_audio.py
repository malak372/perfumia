#!/usr/bin/env python3
"""Safe check for digital microphone and speaker. Never creates orders or uploads audio."""
from __future__ import annotations
import argparse
import shutil
import subprocess
import time
from voice_capture import VoiceRecorder, _find_alsa_device


def main():
    parser = argparse.ArgumentParser(description='Check Raspberry Pi I2S audio devices')
    parser.add_argument('--record-test', action='store_true', help='record 3 seconds and play locally')
    args = parser.parse_args()
    for command in ('arecord', 'aplay'):
        if shutil.which(command):
            result = subprocess.run([command, '-l'], capture_output=True, text=True, timeout=6)
            print('\n', command, '-l', '\n', result.stdout or result.stderr)
        else:
            print(f'{command}: MISSING — install alsa-utils')
    ready = True
    for role, capturing in [('INMP441 input', True), ('MAX98357A output', False)]:
        try:
            print(role, 'ALSA device:', _find_alsa_device(capture=capturing))
        except (RuntimeError, OSError, subprocess.TimeoutExpired) as error:
            print(role, 'NOT READY:', error)
            ready = False
    if not args.record_test:
        print('No hardware changed; use --record-test only after devices are ready.')
        return 0 if ready else 1
    if not ready:
        return 1
    recorder = VoiceRecorder()
    try:
        print('Recording 3 seconds on the Pi microphone...')
        recorder.start()
        time.sleep(3)
        audio_file = recorder.stop()
        print('Recorded WAV:', audio_file)
        print('Playing through configured speaker...')
        recorder.play()
        if recorder.playback:
            code = recorder.playback.wait(timeout=12)
            print('Playback finished:', code)
            return 0 if code == 0 else 1
        return 1
    except Exception as error:
        print('Audio test failed:', error)
        return 1
    finally:
        recorder.discard()

if __name__ == '__main__':
    raise SystemExit(main())
