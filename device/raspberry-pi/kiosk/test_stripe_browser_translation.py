"""Read-only tests: Stripe hosted URL validation, AI translation endpoint and emoji assets."""
import unittest
from pathlib import Path
from unittest.mock import patch
import checkout_browser
import api_client

class StripeBrowserAndTranslationTests(unittest.TestCase):
    def test_stripe_only_hosted_checkout(self):
        self.assertTrue(checkout_browser.is_stripe_checkout('https://checkout.stripe.com/c/pay/cs_test_abc'))
        for url in ('http://checkout.stripe.com/c/pay/x',
                    'https://checkout.stripe.com.evil.example/pay',
                    'https://example.com/', 'https://checkout.stripe.com/',
                    'file:///etc/passwd'):
            self.assertFalse(checkout_browser.is_stripe_checkout(url))

    def test_browser_never_launches_without_secure_stripe_url(self):
        with patch('checkout_browser.subprocess.Popen') as popen:
            with self.assertRaises(checkout_browser.CheckoutBrowserError):
                checkout_browser.open_on_kiosk('https://example.com/fake-payment')
            popen.assert_not_called()

    def test_translation_uses_public_id_only(self):
        with patch('api_client._request',return_value={'descriptionAr':'رائحة أنيقة مميزة','source':'AI'}) as request:
            response = api_client.get_arabic_description('11111111-2222-3333-4444-555555555555')
            self.assertEqual(response['source'], 'AI')
            self.assertEqual(request.call_args.args[0], '/user/perfumes/11111111-2222-3333-4444-555555555555/description/ar')
        with self.assertRaises(api_client.ApiError):
            api_client.get_arabic_description('../../admin')

    def test_emoji_png_included(self):
        path=Path(__file__).parent/'emoji-sprites.png'
        self.assertTrue(path.is_file())
        self.assertGreater(path.stat().st_size,1000)

if __name__=='__main__': unittest.main()
