"""Non-network regression tests for refined Arabic and honest AI-source labeling.

The test never creates a recommendation or order on production Railway.
"""
from __future__ import annotations

import ast
import pathlib
import unittest

import i18n


ROOT = pathlib.Path(__file__).parent


class CreativeArabicTests(unittest.TestCase):
    def test_refined_hero_and_recipient_copy(self):
        self.assertEqual(i18n.tr('A scent for', 'ar'), 'عطر يشبه')
        self.assertEqual(i18n.tr('their story.', 'ar'), 'روحها')
        self.assertEqual(i18n.tr('Who is this gift for?', 'ar'), 'لمن نختار هذا العطر؟')
        self.assertEqual(i18n.tr('RECIPIENT NAME  *', 'ar'), 'اسم صاحبة الهدية *')
        self.assertEqual(i18n.tr('CONTINUE · OPTIONAL', 'ar'), 'متابعة دون اختيار')
        self.assertEqual(i18n.tr('START GIFT EXPERIENCE', 'en'), 'START GIFT EXPERIENCE')

    def test_neutral_latin_dots_do_not_drift_into_rtl_captions(self):
        self.assertEqual(i18n.display_text('هذا النص.', 'ar'), 'هذا النص')
        self.assertEqual(i18n.display_text('عطر · هدية.', 'ar'), 'عطر، هدية')
        self.assertEqual(i18n.display_text('READY.', 'en'), 'READY.')
        self.assertEqual(i18n.tr('STEP  03  /  09', 'ar'), 'الخطوة 3 من 9')
        self.assertEqual(i18n.tr('2 selected   ·   page 1 / 3', 'ar'),
                         'المحدّد 2، الصفحة 1 من 3')

    def test_engine_source_is_only_displayed_from_server_response(self):
        code = (ROOT / 'app.py').read_text(encoding='utf-8')
        tree = ast.parse(code)
        atelier = next(node for node in tree.body
                       if isinstance(node, ast.ClassDef) and node.name == 'Atelier')
        draw_results = next(n for n in atelier.body
                            if isinstance(n, ast.FunctionDef) and n.name == 'draw_results')
        source = ast.get_source_segment(code, draw_results)
        self.assertIn('recommendationEngine', source)
        self.assertIn('"AI"', source)
        self.assertIn('"RULE_BASED"', source)
        self.assertEqual(i18n.tr('AI-POWERED MATCHES', 'ar'), 'ترشيحات مختارة بالذكاء الاصطناعي')
        self.assertEqual(i18n.tr('RULE-BASED MATCHES', 'ar'), 'ترشيحات بنظام المطابقة')


if __name__ == '__main__':
    unittest.main()
