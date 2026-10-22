"""Read-only catalog tests: show all seven products without pretending they can be ordered."""
from __future__ import annotations
import unittest
from unittest.mock import patch
import api_client
import i18n

class CatalogBrowseTests(unittest.TestCase):
    @patch('api_client._request')
    def test_website_out_of_stock_products_remain_visible(self, request):
        request.return_value = [
            {"id": str(i), "active": True, "inStock": False, "availableStock": 0,
             "name": f"Perfume {i}", "fragranceFamily": "Fruity Amber"} for i in range(7)
        ]
        result = api_client.catalog_snapshot()
        self.assertEqual(result['active'], 7)
        self.assertEqual(len(result['allPerfumes']), 7)
        self.assertEqual(result['available'], 0)
        self.assertEqual(result['perfumes'], [])

    def test_arabic_product_families_and_buttons(self):
        self.assertEqual(i18n.tr('Fruity Amber', 'ar'), 'فاكهي عنبري')
        self.assertEqual(i18n.tr('BROWSE THE COLLECTION', 'ar'), 'تصفّح مجموعة العطور')
        self.assertEqual(i18n.tr('CONTINUE', 'ar'), 'متابعة')
        self.assertEqual(i18n.tr('OUT OF STOCK', 'ar'), 'غير متوفر')
        self.assertEqual(i18n.tr('7 perfumes  ·  0 in stock', 'ar'), 'إجمالي العطور 7، والمتوفر 0')

if __name__ == '__main__':
    unittest.main()
