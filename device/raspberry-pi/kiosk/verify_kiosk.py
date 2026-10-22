#!/usr/bin/env python3
"""Offline consistency check: no network connections or order creation."""
from __future__ import annotations
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
REQUIRED = ("app.py", "api_client.py", "i18n.py", "voice_capture.py", "kiosk-hero.jpg", "kiosk-journey.jpg", "checkout_browser.py", "emoji-sprites.png")


def main() -> int:
    missing_files = [name for name in REQUIRED if not (HERE / name).is_file()]
    if missing_files:
        print("Missing PERFUMIA kiosk files: " + ", ".join(missing_files), file=sys.stderr)
        return 1
    try:
        from api_client import (  # noqa: F401
            ApiError, catalog_snapshot, create_order, recommend, upload_voice,
            create_kiosk_checkout, track_order, suggest_gift_message, get_arabic_description,
        )
        from voice_capture import VoiceRecorder  # noqa: F401
        import i18n  # noqa: F401
        from checkout_browser import open_on_kiosk, is_stripe_checkout  # noqa: F401
    except Exception as exc:
        print("Incompatible kiosk modules: " + str(exc), file=sys.stderr)
        return 1
    print("PERFUMIA kiosk files: OK")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
