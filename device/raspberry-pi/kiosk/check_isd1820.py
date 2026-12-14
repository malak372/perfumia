#!/usr/bin/env python3
"""Check the existing Arduino hardware agent voice socket without opening serial twice.

Usage: python3 check_isd1820.py                 # non-destructive status check
       python3 check_isd1820.py --record-test  # record for 3s; play from ISD1820
Only run --record-test when no paid hardware job is active.
"""
from __future__ import annotations
import argparse
import sys
import time
from voice_capture import ISD1820Recorder


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument('--record-test', action='store_true', help='Record 3 seconds locally, then play')
    args = parser.parse_args()
    r = ISD1820Recorder()
    try:
        print('Arduino audio status:', r._control('status'))
        if args.record_test:
            print('Recording on ISD1820 for three seconds...')
            r.start()
            try:
                time.sleep(3)
            finally:
                r.stop()
            print('Playing on ISD1820 speaker...')
            r.play()
            print('Sent PLAY; listen to the connected module speaker.')
        return 0
    except (RuntimeError, OSError) as exc:
        print('ISD1820 test failed:', exc, file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
