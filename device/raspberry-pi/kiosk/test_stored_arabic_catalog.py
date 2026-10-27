"""Contract tests: kiosk uses only current, server-stored Arabic descriptions."""
import unittest
from api_client import stored_arabic_description


class StoredArabicCatalogTests(unittest.TestCase):
    def test_uses_database_arabic_when_fresh(self):
        product = {
            'id': 'perfume-1',
            'description': 'Rich jasmine and musk.',
            'descriptionAr': 'الياسمين والمسك بنفحات أنيقة.',
            'translationStale': False,
        }
        self.assertEqual(stored_arabic_description(product), 'الياسمين والمسك بنفحات أنيقة.')

    def test_rejects_stale_translation(self):
        self.assertIsNone(stored_arabic_description({
            'descriptionAr': 'ترجمة قديمة', 'translationStale': True,
        }))

    def test_missing_or_invalid_translation_is_not_invented(self):
        for product in ({}, {'descriptionAr': None}, {'descriptionAr': '  '},
                        {'descriptionAr': 42}, None):
            with self.subTest(product=product):
                self.assertIsNone(stored_arabic_description(product))


if __name__ == '__main__':
    unittest.main()
