/**
 * PERFUMIA / Resend API test, uses Node 20+ built-in fetch.
 * Run from services/api:
 *   node --env-file=.env scripts/check-email-api.cjs
 * To send ONE test mail to an address you control:
 *   $env:EMAIL_TEST_TO="you@example.com"
 *   node --env-file=.env scripts/check-email-api.cjs
 * DO NOT run against /auth endpoints to test email provider credentials.
 */
'use strict';
const key = (process.env.RESEND_API_KEY || '').trim();
const from = (process.env.EMAIL_FROM_ADDRESS || '').trim();
const to = (process.env.EMAIL_TEST_TO || '').trim();
const provider = (process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
if (provider !== 'resend') {
  console.error('Set EMAIL_PROVIDER=resend to test the HTTPS email provider.');
  process.exitCode = 1;
} else if (!key || !from) {
  console.error('RESEND_API_KEY or EMAIL_FROM_ADDRESS is missing.');
  process.exitCode = 1;
} else if (!to) {
  console.log('Resend configuration present. Set EMAIL_TEST_TO to an address you control to send a test message.');
} else {
  (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: `${process.env.EMAIL_FROM_NAME || 'PERFUMIA'} <${from}>`,
          to: [to], subject: 'PERFUMIA email setup test',
          text: 'PERFUMIA email API is configured successfully.',
          html: '<p>PERFUMIA email API is configured successfully.</p>',
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        // HTTP status only; never dump provider response with potential user data.
        console.error(`Resend API rejected the request: HTTP ${response.status}`);
        process.exitCode = 1;
      } else {
        const body = await response.json();
        console.log(body && body.id ? 'Email accepted by Resend API.' : 'Response missing message ID.');
        if (!body || !body.id) process.exitCode = 1;
      }
    } catch (error) {
      console.error(error && error.name === 'AbortError' ? 'Resend API request timed out.' : 'Resend API network request failed.');
      process.exitCode = 1;
    } finally {
      clearTimeout(timer);
    }
  })();
}
