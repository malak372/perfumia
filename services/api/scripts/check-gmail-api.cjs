#!/usr/bin/env node
'use strict';
/** Send one real test email via Gmail API HTTPS. No SMTP or third-party deps.
 * cd services/api
 * node --env-file=.env scripts/check-gmail-api.cjs destination@example.com
 */
const sender = (process.env.GMAIL_SENDER_EMAIL || '').trim();
const from = (process.env.EMAIL_FROM_ADDRESS || '').trim();
const destination = (process.argv[2] || '').trim();
const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN } = process.env;
if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET || !GMAIL_REFRESH_TOKEN || !sender || !from || sender.toLowerCase() !== from.toLowerCase() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(destination)) {
  console.error('Missing Gmail API configuration or invalid test recipient; inspect .env without sharing secrets.');
  process.exit(1);
}
(async () => {
  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: GMAIL_CLIENT_ID, client_secret: GMAIL_CLIENT_SECRET, refresh_token: GMAIL_REFRESH_TOKEN, grant_type: 'refresh_token' }),
    signal: AbortSignal.timeout(15000),
  });
  if (!tokenResponse.ok) throw new Error(`GMAIL_TOKEN_HTTP_${tokenResponse.status}`);
  const token = await tokenResponse.json();
  if (!token.access_token) throw new Error('GMAIL_TOKEN_MISSING');
  const message = [
    `From: PERFUMIA <${sender}>`,
    `To: ${destination}`,
    'Subject: PERFUMIA Gmail API test',
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    '',
    'PERFUMIA Gmail API HTTPS delivery test succeeded.',
  ].join('\r\n');
  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token.access_token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: Buffer.from(message).toString('base64url') }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`GMAIL_SEND_HTTP_${response.status}`);
  const result = await response.json();
  if (!result.id) throw new Error('GMAIL_MESSAGE_ID_MISSING');
  console.log('Gmail API accepted the test message. Check recipient inbox/spam.');
})().catch(err => {
  console.error(/^GMAIL_/.test(err.message) ? err.message : 'GMAIL_NETWORK_ERROR');
  process.exitCode = 1;
});
