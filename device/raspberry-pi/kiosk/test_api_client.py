"""Offline contract tests: python3 -m unittest -v test_api_client"""
from __future__ import annotations

import unittest
from unittest.mock import patch

import api_client


class LiveApiContractTests(unittest.TestCase):
    @patch("api_client._request")
    def test_catalog_filters_unavailable(self, request):
        request.return_value = [
            {"id": "1", "active": True, "inStock": True},
            {"id": "2", "inStock": False},
            {"id": "3", "active": False},
        ]
        self.assertEqual(api_client.list_perfumes(), [{"id": "1", "active": True, "inStock": True}])
        request.assert_called_once_with("/user/perfumes")

    @patch("api_client._request")
    def test_known_taste_matches_web_request(self, request):
        request.return_value = {"preferenceId": "p", "recommendationRunId": "r", "recommendations": []}
        api_client.recommend(name=" Noor ", age="", occasion="Birthday", budget=90,
                             taste="know", families=["Floral"], notes=["Rose"],
                             personality="", personal_style="", dislikes="Sweet", other="")
        args, kwargs = request.call_args
        self.assertEqual(args, ("/user/recommendations",))
        self.assertEqual(kwargs["method"], "POST")
        self.assertEqual(kwargs["data"]["recipientName"], "Noor")
        self.assertEqual(kwargs["data"]["fragrancePreferences"], ["Floral"])
        self.assertEqual(kwargs["data"]["preferredNotes"], ["Rose"])
        self.assertNotIn("age", kwargs["data"])
        self.assertIn("Gift occasion: Birthday.", kwargs["data"]["description"])
        self.assertIn("Recipient dislikes these scents: Sweet.", kwargs["data"]["description"])

    @patch("api_client._request")
    def test_discover_does_not_invent_scent_preferences(self, request):
        request.return_value = {"preferenceId": "p", "recommendationRunId": "r", "recommendations": []}
        api_client.recommend(name="Noor", age="28", occasion="", budget=100,
                             taste="discover", families=["Woody"], notes=["Oud"],
                             personality="elegant", personal_style="minimal", dislikes="", other="")
        dto = request.call_args.kwargs["data"]
        self.assertEqual(dto["age"], 28)
        self.assertEqual(dto["fragrancePreferences"], [])
        self.assertEqual(dto["preferredNotes"], [])
        self.assertIn("not a known fragrance preference", dto["description"])

    @patch("api_client._request")
    def test_order_uses_kiosk_and_guest_token(self, request):
        session = {"preferenceId": "pref", "recommendationRunId": "run", "guestToken": "secret",
                   "recommendations": [{"perfume": {"id": "pf"}}]}
        request.return_value = {"orderNumber": "PERF-123"}
        order = api_client.create_order(session, "pf", "x@example.com", "", "TEXT", "For you")
        self.assertEqual(order["orderNumber"], "PERF-123")
        args, kwargs = request.call_args
        self.assertEqual(args, ("/user/orders",))
        self.assertEqual(kwargs["guest_token"], "secret")
        self.assertEqual(kwargs["data"]["source"], "KIOSK")
        self.assertEqual(kwargs["data"]["messageText"], "For you")

    @patch("api_client._request")
    def test_rejects_missing_guest_email_without_request(self, request):
        with self.assertRaises(api_client.ApiError):
            api_client.create_order({"recommendations": []}, "a", "", "", "NONE", "")
        request.assert_not_called()

    @patch("api_client._request")
    def test_rejects_unsupported_voice_in_kiosk(self, request):
        with self.assertRaises(api_client.ApiError):
            api_client.create_order({"recommendations": []}, "a", "a@b.com", "", "VOICE", "")
        request.assert_not_called()


if __name__ == "__main__":
    unittest.main()
