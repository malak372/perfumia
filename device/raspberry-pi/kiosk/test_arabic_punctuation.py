"""RTL punctuation regression tests; no network/production API access.

Run from the kiosk directory with:
    python3 -m unittest -v test_arabic_punctuation
"""
from __future__ import annotations

import ast
import pathlib
import unittest

import i18n

ROOT = pathlib.Path(__file__).resolve().parent


class ArabicPunctuationTests(unittest.TestCase):
    def test_loading_ellipsis_remains_at_sentence_end(self):
        s = i18n.paint_text('Checking live perfume collection…', 'ar')
        self.assertTrue(s.startswith(i18n.RLM))
        self.assertTrue(s.endswith('…' + i18n.RLM))
        self.assertIn('تحميل العطور', s)

    def test_three_ascii_dots_become_one_stable_ellipsis(self):
        s = i18n.paint_text('جارٍ تحميل العطور من الخادم...', 'ar')
        self.assertEqual(s, i18n.RLM + 'جارٍ تحميل العطور من الخادم…' + i18n.RLM)
        self.assertNotIn('...', s)

    def test_neutral_dots_do_not_move_to_front(self):
        s = i18n.paint_text('يتصل بـ Railway…', 'ar')
        self.assertEqual(s[0], i18n.RLM)
        self.assertEqual(s[-2:], '…' + i18n.RLM)
        self.assertEqual(s.count(i18n.RLM), 2)

    def test_punctuation_is_unchanged_in_english(self):
        self.assertEqual(i18n.paint_text('Loading...', 'en'), 'Loading...')
        self.assertEqual(i18n.paint_text('READY.', 'en'), 'READY.')

    def test_no_controls_in_api_values_or_typing(self):
        self.assertEqual(i18n.tr('Birthday', 'en'), 'Birthday')
        self.assertEqual(i18n.tr('Birthday', 'ar'), 'عيد ميلاد')
        self.assertNotIn(i18n.RLM, i18n.tr('Birthday', 'ar'))
        self.assertNotIn(i18n.RLM, i18n.display_text('عطر…', 'ar'))

    def test_all_qt_text_entrypoints_call_safe_painter_function(self):
        tree = ast.parse((ROOT / 'app.py').read_text(encoding='utf-8'))
        helpers = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'text']
        atelier = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == 'Atelier')
        methods = [n for n in atelier.body if isinstance(n, ast.FunctionDef)
                   and n.name in ('fit_text', 'fit_wrap', 'multiline')]
        self.assertEqual(len(helpers), 1)
        self.assertEqual(len(methods), 3)
        source = (ROOT / 'app.py').read_text(encoding='utf-8')
        for fn in helpers + methods:
            self.assertIn('i18n.paint_text(', ast.get_source_segment(source, fn))


if __name__ == '__main__':
    unittest.main()
