import unittest
from unittest.mock import patch
import api_client

class GiftMessageContractTests(unittest.TestCase):
    def test_ai_suggestion_passes_recipient_context(self):
        reply = {'message': 'Happy birthday, Lina!', 'source': 'AI', 'provider': 'GOOGLE', 'model': 'demo'}
        with patch.object(api_client, '_request', return_value=reply) as request:
            actual = api_client.suggest_gift_message(
                recipient_name='Lina', occasion='Birthday', language='en', recipient_age='24',
                personality='elegant', personal_style='classic', details='She enjoys art',
                families=['Floral Fruity'], notes=['rose'], selected_perfume='PERFUMIA 851')
        self.assertEqual(actual['source'], 'AI')
        url = request.call_args.args[0]
        payload = request.call_args.kwargs['data']
        self.assertEqual(url, '/user/personalization/suggest-message')
        self.assertEqual(payload['recipientAge'], 24)
        self.assertEqual(payload['fragranceNotes'], ['rose'])
        self.assertNotIn('contactEmail', payload)
        self.assertEqual(request.call_args.kwargs['timeout_seconds'], 28)

    def test_template_source_is_honest(self):
        with patch.object(api_client, '_request', return_value={'source':'TEMPLATE', 'message':'A warm note!'}):
            got = api_client.suggest_gift_message(recipient_name='Lina', occasion='', language='ar')
        self.assertEqual(got['source'], 'TEMPLATE')

    def test_invalid_reply_does_not_pretend_ai_worked(self):
        with patch.object(api_client, '_request', return_value={'message':'Hi', 'source':'ALLEGED_AI'}):
            with self.assertRaises(api_client.ApiError):
                api_client.suggest_gift_message(recipient_name='Lina', occasion='', language='en')

if __name__ == '__main__':
    unittest.main()
