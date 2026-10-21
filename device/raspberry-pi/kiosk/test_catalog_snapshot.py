"""Offline read-only and environment contract tests for the touch kiosk."""
import os
import unittest
from unittest.mock import patch

import api_client


class CatalogSnapshotTests(unittest.TestCase):
    @patch('api_client._request')
    def test_snapshot_distinguishes_empty_inventory_from_connection_error(self, request):
        request.return_value = [
            {'id': 'live', 'active': True, 'inStock': True, 'fragranceFamily': 'Floral'},
            {'id': 'no-stock', 'active': True, 'inStock': False},
            {'id': 'not-active', 'active': False, 'inStock': True},
        ]
        snapshot = api_client.catalog_snapshot()
        self.assertEqual(snapshot['total'], 3)
        self.assertEqual(snapshot['unavailable'], 1)
        self.assertEqual(snapshot['active'], 2)
        self.assertEqual(snapshot['available'], 1)
        self.assertEqual([x['id'] for x in snapshot['allPerfumes']], ['live', 'no-stock'])
        self.assertEqual([x['id'] for x in snapshot['perfumes']], ['live'])
        request.assert_called_once_with('/user/perfumes')

    @patch('api_client._request')
    def test_truly_empty_catalog_reports_zero_but_not_a_network_failure(self, request):
        request.return_value = []
        self.assertEqual(api_client.catalog_snapshot(), {
            'allPerfumes': [], 'perfumes': [], 'total': 0,
            'active': 0, 'available': 0, 'unavailable': 0})

    @patch('api_client._request')
    def test_rejects_unexpected_catalog_shape(self, request):
        request.return_value = {'items': []}
        with self.assertRaises(api_client.ApiError):
            api_client.catalog_snapshot()

    @patch('api_client._request')
    def test_catalog_retains_scent_families_when_bins_are_empty(self, request):
        request.return_value = [
            {'id': 'p1', 'active': True, 'inStock': False, 'availableStock': 0,
             'fragranceFamily': 'Floral', 'notes': ['Rose']},
            {'id': 'p2', 'active': True, 'inStock': False, 'availableStock': 0,
             'fragranceFamily': 'Woody', 'notes': ['Oud']},
        ]
        snapshot = api_client.catalog_snapshot()
        self.assertEqual(len(snapshot['allPerfumes']), 2)
        self.assertEqual(snapshot['perfumes'], [])
        self.assertEqual({p['fragranceFamily'] for p in snapshot['allPerfumes']}, {'Floral', 'Woody'})

    @patch('api_client._request')
    def test_do_not_consider_explicitly_unstocked_perfume_orderable(self, request):
        request.return_value = [{'id': '1', 'inStock': False, 'availableStock': 9}]
        self.assertEqual(api_client.catalog_snapshot()['perfumes'], [])

    def test_railway_is_default_even_when_web_variable_not_exported(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(api_client.api_origin(), 'https://perfumia-production.up.railway.app')

    def test_uses_web_variable_and_native_override(self):
        with patch.dict(os.environ, {'VITE_API_URL': 'https://perfumia-production.up.railway.app/'}):
            self.assertEqual(api_client.api_origin(), 'https://perfumia-production.up.railway.app')
            os.environ['PERFUMIA_API_URL'] = 'https://backend.example.com/'
            self.assertEqual(api_client.api_origin(), 'https://backend.example.com')

    def test_rejects_local_http_api_in_production_kiosk(self):
        with patch.dict(os.environ, {'PERFUMIA_API_URL': 'http://localhost:3000'}):
            with self.assertRaises(api_client.ApiError):
                api_client.api_origin()


if __name__ == '__main__':
    unittest.main()
