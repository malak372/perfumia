"""Offline regressions for the native 7-inch touch gallery without a Qt display.

Run with: python3 -m unittest -v test_touch_scroll
"""
import importlib
import inspect
import sys
import unittest
from unittest.mock import patch

from test_language_keyboard import _install_qt_stubs


class FakeViewport:
    def height(self):
        return 264


class TouchScrollingTests(unittest.TestCase):
    def setUp(self):
        self.mock_modules = patch.dict(sys.modules, _install_qt_stubs())
        self.mock_modules.start()
        sys.modules.pop('app', None)
        self.app = importlib.import_module('app')
        self.w = self.app.Atelier.__new__(self.app.Atelier)
        self.w.stage = 'catalog'
        self.w.catalog = [{'id': str(i)} for i in range(7)]
        self.w.editor = None
        self.w.busy = False
        self.w.scroll_offset = 0.0
        self.w._scroll_view = lambda: FakeViewport()
        self.w.load_catalog_images = lambda: None
        self.w.update = lambda: None

    def tearDown(self):
        sys.modules.pop('app', None)
        self.mock_modules.stop()

    def test_seven_perfumes_scroll_in_one_continuous_gallery(self):
        self.assertEqual(self.w._scroll_content_height(), 4*246+9)
        self.w.scroll_by(10000)
        self.assertEqual(self.w.scroll_offset, 729)
        self.w.scroll_by(-10000)
        self.assertEqual(self.w.scroll_offset, 0)

    def test_scroll_is_disabled_in_non_scrolling_forms(self):
        self.w.stage = 'recipient'
        self.w.scroll_by(1000)
        self.assertEqual(self.w.scroll_offset, 0)

    def test_families_scroll_without_page_buttons(self):
        self.w.stage = 'families'
        self.w.catalog = [
            {'fragranceFamily': f'Family {i}', 'notes': []} for i in range(7)
        ]
        self.assertEqual(self.w._scroll_content_height(), 4*145+10)
        self.w.scroll_by(10000)
        self.assertEqual(self.w.scroll_offset, 326)
        source = inspect.getsource(self.app.Atelier.draw_dynamic_options)
        self.assertNotIn('"next-options"', source)
        self.assertNotIn('"prev-options"', source)
        self.assertIn('CONTINUE', source)
        self.assertNotIn('CONTINUE · OPTIONAL', source)

    def test_catalog_cards_link_to_details_not_to_pages(self):
        source = inspect.getsource(self.app.Atelier.draw_catalog)
        self.assertIn('catalog_detail:', source)
        self.assertNotIn('"next-options"', source)
        self.assertNotIn('"prev-options"', source)

    def test_emoji_can_be_toggled_and_inserted_in_message(self):
        self.w.stage = 'message'
        self.w.editor = 'message'
        self.w.values = {'message': ''}
        self.w.keyboard_emoji = False
        self.w.keyboard_symbols = False
        self.w.keyboard_lang = 'ar'
        self.w.shift = False
        self.w.keyboard_click('kb:emoji')
        self.assertTrue(self.w.keyboard_emoji)
        self.w.keyboard_click('kb:key:💗')
        self.assertEqual(self.w.values['message'], '💗')
        self.w.keyboard_click('kb:emoji')
        self.assertFalse(self.w.keyboard_emoji)


if __name__ == '__main__':
    unittest.main()
