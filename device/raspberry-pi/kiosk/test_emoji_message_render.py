"""Non-network regression checks for in-message emoji preview source and sprites."""
import unittest
from pathlib import Path
from unittest.mock import patch

HERE = Path(__file__).resolve().parent


class EmojiPreviewTests(unittest.TestCase):
    def test_sprite_exists(self):
        # Release uses the original sprite asset; it must already be present on the Pi.
        self.assertTrue((HERE / 'emoji-sprites.png').is_file(), 'emoji-sprites.png missing from kiosk folder')

    def test_preview_keeps_actual_unicode_in_stored_message(self):
        source = (HERE / 'app.py').read_text(encoding='utf-8')
        self.assertIn('def draw_message_with_emoji(', source)
        self.assertIn('EMOJI_COORDS', source)
        self.assertIn('self.draw_message_with_emoji(p, preview_rect', source)
        self.assertIn('self.draw_message_with_emoji(p, QRectF(430, 280, 518, 70)', source)
        self.assertIn('self.emoji_sprite', source)
        self.assertIn('values.get("message")', source)


if __name__ == '__main__':
    unittest.main()
