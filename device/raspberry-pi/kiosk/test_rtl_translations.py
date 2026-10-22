"""Offline RTL/localization contract tests; backend option data must remain unmodified."""
import unittest
import i18n


class RtlTranslationsTest(unittest.TestCase):
    def test_essential_kiosk_labels_translate_fully(self):
        for key in (
            'THE GIFT OF A FEELING', 'A scent for', 'their story.',
            'START GIFT EXPERIENCE', 'BROWSE THE COLLECTION',
            'Who is this gift for?', 'What are we celebrating?',
            'Choose your budget.', 'Do you know their fragrance taste?',
            'Which scents do they enjoy?', 'Which fragrance notes do they enjoy?',
            'Describe their personality.', 'How would you describe their style?',
            'CONTINUE', 'CONTINUE · OPTIONAL', 'BACK',
            'RETRY LIVE CATALOG', 'CONTACT EMAIL  *', 'RECIPIENT NAME  *',
            'WRITTEN NOTE', 'NO MESSAGE', 'CREATE ORDER',
        ):
            with self.subTest(label=key):
                translated = i18n.tr(key, 'ar')
                self.assertNotEqual(translated, key)
                self.assertTrue(i18n.has_arabic(translated))
                self.assertEqual(i18n.tr(key, 'en'), key)

    def test_choices_keep_canonical_backend_values(self):
        for canonical in ('Birthday', 'Anniversary', 'Floral Fruity', 'Fruity Amber',
                          'Gourmand', 'Calm & gentle', 'Modern & trendy'):
            self.assertEqual(i18n.tr(canonical, 'en'), canonical)
            self.assertTrue(i18n.has_arabic(i18n.tr(canonical, 'ar')))

    def test_bidi_numbers_and_catalog_status(self):
        self.assertIn('٧', i18n.tr('٧', 'ar'))
        self.assertEqual(i18n.tr('7 perfumes  ·  0 in stock', 'ar'),
                         'إجمالي العطور 7، والمتوفر 0')
        self.assertTrue(i18n.tr('STEP  02  /  09', 'ar').startswith('الخطوة'))


if __name__ == '__main__':
    unittest.main()
