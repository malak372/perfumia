import unittest
from unittest.mock import patch
import api_client

class CheckoutVoiceContract(unittest.TestCase):
    def test_checkout_requires_https_stripe_url(self):
        order={"id":"00000000-0000-0000-0000-000000000001"}
        with patch.object(api_client, "_request", return_value={"url":"http://example.com/evil"}):
            with self.assertRaises(api_client.ApiError):
                api_client.create_kiosk_checkout(order, "token")

    def test_checkout_forwards_guest_token(self):
        order={"id":"00000000-0000-0000-0000-000000000001"}
        with patch.object(api_client, "_request", return_value={"url":"https://checkout.stripe.com/c/pay/test"}) as req:
            api_client.create_kiosk_checkout(order, "guest")
            self.assertEqual(req.call_args.kwargs["guest_token"], "guest")

    def test_voice_with_text_forwards_both_to_backend(self):
        r={"recommendations":[{"perfume":{"id":"p1"}}], "preferenceId":"x", "recommendationRunId":"y", "guestToken":"abc"}
        with patch.object(api_client, "_request", return_value={"orderNumber":"PF-123"}) as req:
            api_client.create_order(r,"p1","guest@example.com","","VOICE","Hello ❤️")
            self.assertEqual(req.call_args.kwargs["data"]["messageText"],"Hello ❤️")
            self.assertEqual(req.call_args.kwargs["data"]["giftMessageType"],"VOICE")

    def test_tracking_rejects_unsafe_path(self):
        with self.assertRaises(api_client.ApiError):
            api_client.track_order("https://evil.example")

if __name__ == "__main__": unittest.main()
