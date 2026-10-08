/**
 * Run in services/api: node scripts/check-smtp.cjs
 * Optional test delivery in PowerShell:
 *   $env:SMTP_TEST_TO="you@example.com"; node scripts/check-smtp.cjs
 * This reads the local .env, verifies SMTP DNS/TLS/auth, and optionally sends
 * a harmless test email. Never prints passwords or the full SMTP response.
 */
const fs = require('node:fs');
const path = require('node:path');
const dns = require('node:dns/promises');
const nodemailer = require('nodemailer');
const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  if (typeof process.loadEnvFile === 'function') process.loadEnvFile(envPath);
  else require('dotenv').config({ path: envPath });
}
const host = (process.env.SMTP_HOST || '').trim();
const secure = (process.env.SMTP_SECURE || 'true').toLowerCase() === 'true';
const port = Number(process.env.SMTP_PORT || (secure ? 465 : 587));
const user = (process.env.SMTP_USER || '').trim();
const password = host.toLowerCase() === 'smtp.gmail.com'
  ? (process.env.SMTP_PASSWORD || '').replace(/\s+/g, '')
  : process.env.SMTP_PASSWORD;
const from = (process.env.EMAIL_FROM_ADDRESS || user).trim();

(async () => {
  console.log('SMTP host:', host || '(missing)');
  console.log('SMTP port:', port, 'TLS secure:', secure);
  console.log('SMTP username configured:', Boolean(user));
  console.log('SMTP password configured:', Boolean(password));
  console.log('EMAIL_FROM_ADDRESS configured:', Boolean(from));
  if (!host || !user || !password || !from || !Number.isInteger(port)) {
    throw new Error('Missing or invalid SMTP settings in services/api/.env');
  }
  if ((port === 465 && !secure) || (port === 587 && secure)) {
    throw new Error('For port 465 set SMTP_SECURE=true; for port 587 set SMTP_SECURE=false');
  }
  const addresses = await dns.lookup(host);
  console.log('SMTP DNS lookup: OK (IP resolved)');
  const smtp = nodemailer.createTransport({ host, port, secure,
    requireTLS: port === 587, auth: { user, pass: password },
    connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 });
  await smtp.verify();
  console.log('SMTP connection + credentials: VERIFIED');
  if (process.env.SMTP_TEST_TO) {
    await smtp.sendMail({ from: { name: process.env.EMAIL_FROM_NAME || 'PERFUMIA', address: from },
      to: process.env.SMTP_TEST_TO, subject: 'PERFUMIA SMTP test',
      text: 'PERFUMIA mail transport is working. This is a test email.' });
    console.log('SMTP test email accepted by mail server (inbox delivery can still take time).');
  } else console.log('To test actual delivery, set SMTP_TEST_TO and rerun.');
  smtp.close();
})().catch(error => {
  const code = error && (error.code || error.name) || 'unknown';
  const responseCode = error && error.responseCode || 'unknown';
  console.error('SMTP TEST FAILED:', `code=${code}, responseCode=${responseCode}, command=${error?.command || 'unknown'}`);
  if (code === 'EAUTH' || responseCode === 535 || responseCode === 534) console.error('Check SMTP_USER and SMTP_PASSWORD. Gmail requires a Google App Password with 2-Step Verification enabled.');
  else if (code === 'ETIMEDOUT' || code === 'ECONNECTION' || code === 'ESOCKET') console.error('Check SMTP host/port/firewall, internet access, and TLS mode.');
  else if (code === 'ENOTFOUND' || code === 'EDNS') console.error('Check DNS/hostname, not the React application.');
  else console.error('See SMTP provider logs for more detail.');
  process.exitCode = 1;
});
