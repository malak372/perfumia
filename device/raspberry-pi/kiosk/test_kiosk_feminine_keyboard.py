"""Regression tests for full Arabic keyboard / feminine Arabic captions / logo layout.

These do not call Railway and do not require a graphical desktop.
"""
import ast
import pathlib
import unittest

import i18n


ROOT = pathlib.Path(__file__).parent


class FemininityAndKeyboardTests(unittest.TestCase):
    def test_all_arabic_letters_are_on_keyboard(self):
        rows = i18n.keyboard_rows('ar')
        self.assertEqual(tuple(map(len, rows)), (12, 11, 11))
        cells = [key for row in rows for key in row]
        self.assertEqual(len(cells), len(set(cells)))
        self.assertIn('لا', cells)
        for ch in 'ابتثجحخدذرزسشصضطظعغفقكلمنهويءئةؤى':
            with self.subTest(character=ch):
                self.assertTrue(any(ch in item for item in cells))

    def test_numbers_and_english_keyboard_still_work(self):
        self.assertEqual(''.join(i18n.keyboard_rows('ar', numeric=True)[0]), '1234567890')
        self.assertEqual(''.join(i18n.keyboard_rows('en')[0]), 'qwertyuiop')
        self.assertEqual(i18n.keyboard_rows('ar', symbols=True)[0], tuple('1234567890'))

    def test_feminine_translations_match_gift_recipient(self):
        cases = {
            'their story.': 'روحها',
            'Do you know their fragrance taste?': 'هل تعرف العطور التي تحبها؟',
            'Which scents do they enjoy?': 'أي العائلات العطرية تفضّل؟',
            'Describe their personality.': 'أي وصف يشبه شخصيتها؟',
            'I know their taste': 'أعرف الروائح التي تحبها',
            'Help me discover': 'ساعدني أكتشف ذوقها',
            'Calm & gentle': 'هادئة ولطيفة',
            'Elegant & sophisticated': 'أنيقة وراقية',
        }
        for english, arabic in cases.items():
            with self.subTest(english=english):
                self.assertEqual(i18n.tr(english, 'ar'), arabic)
                self.assertEqual(i18n.tr(english, 'en'), english)

    def test_landing_brand_is_left_of_language_switch_in_both_languages(self):
        tree = ast.parse((ROOT / 'app.py').read_text(encoding='utf-8'))
        main = next(node for node in tree.body if isinstance(node, ast.ClassDef) and node.name == 'Atelier')
        for name in ('draw_splash', 'draw_splash_ar'):
            method = next(node for node in main.body if isinstance(node, ast.FunctionDef) and node.name == name)
            calls = [node for node in ast.walk(method) if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute)]
            logo = next(node for node in calls if node.func.attr == 'draw_brand_compact')
            switch = next(node for node in calls if node.func.attr == 'language_switch')
            logo_x = logo.args[1].value
            switch_x = switch.args[1].value
            self.assertGreaterEqual(switch_x - (logo_x + 250), 15,
                                    f'Logo collides with switch in {name}')


if __name__ == '__main__':
    unittest.main()
