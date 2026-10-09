#!/usr/bin/env node
'use strict';
/**
 * One-time PERFUMIA Gmail OAuth consent helper. Run ONLY on your local computer:
 *   cd services/api
 *   node --env-file=.env scripts/gmail-oauth-setup.cjs
 *
 * Reads client credentials from .env (never uploads the file), launches a
 * loopback-only callback server, and writes the refresh token to local .env.
 * Does not print the refresh token. Never deploy or run this wizard on Railway.
 */
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');

const clientId = (process.env.GMAIL_CLIENT_ID || '').trim();
const clientSecret = (process.env.GMAIL_CLIENT_SECRET || '').trim();
// For a Google OAuth 'Web application', register this exact redirect URI:
// http://127.0.0.1:8765/oauth2callback
const callbackPort = 8765;
if (!clientId || !clientSecret) {
  console.error('Set GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in services/api/.env first.');
  process.exitCode = 1;
} else {
  void main();
}

async function main() {
  const envFile = path.join(process.cwd(), '.env');
  if (!fs.existsSync(envFile)) {
    console.error('Run from services/api and create its .env file first.');
    process.exitCode = 1;
    return;
  }
  const state = crypto.randomBytes(32).toString('hex');
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  let finished = false;
  const server = http.createServer(async (req, res) => {
    if (finished) { res.writeHead(409).end('Already processed.'); return; }
    let u;
    try { u = new URL(req.url, 'http://127.0.0.1'); } catch { res.writeHead(400).end(); return; }
    if (u.pathname !== '/oauth2callback' || u.searchParams.get('state') !== state) {
      res.writeHead(400).end('OAuth state mismatch.');
      return;
    }
    finished = true;
    const code = u.searchParams.get('code');
    if (!code) {
      console.error('Google OAuth permission was not granted.');
      res.writeHead(400, { 'Content-Type': 'text/plain' }).end('Permission not granted.');
      server.close();
      return;
    }
    try {
      const redirectUri = `http://127.0.0.1:${server.address().port}/oauth2callback`;
      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          code,
          code_verifier: verifier,
          grant_type: 'authorization_code',
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error(`OAUTH_EXCHANGE_HTTP_${response.status}`);
      const data = await response.json();
      if (!data.refresh_token || typeof data.refresh_token !== 'string') {
        throw new Error('OAUTH_REFRESH_TOKEN_MISSING (remove previous access and retry with consent)');
      }
      let contents = fs.readFileSync(envFile, 'utf8');
      const line = `GMAIL_REFRESH_TOKEN=${data.refresh_token}`;
      const pattern = /^GMAIL_REFRESH_TOKEN=.*$/gm;
      contents = pattern.test(contents) ? contents.replace(pattern, line) : `${contents.trimEnd()}\n${line}\n`;
      fs.writeFileSync(envFile, contents, { mode: 0o600 });
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }).end('PERFUMIA Gmail OAuth completed. You may close this tab.');
      console.log('Success: GMAIL_REFRESH_TOKEN stored in local services/api/.env. Do not commit or share it.');
      console.log('Copy the token privately to Railway Variables along with client ID and secret.');
    } catch (err) {
      console.error(`OAuth setup failed: ${err.message.startsWith('OAUTH_') ? err.message : 'NETWORK_OR_FILE_ERROR'}`);
      res.writeHead(500, { 'Content-Type': 'text/plain' }).end('OAuth setup failed; inspect the terminal (no secrets printed).');
      process.exitCode = 1;
    } finally {
      server.close();
    }
  });
  server.on('error', (err) => {
    console.error(err.code === 'EADDRINUSE'
      ? 'Port 8765 is already in use. Close the other local process and retry.'
      : 'Could not start the local OAuth callback server.');
    process.exitCode = 1;
  });
  server.listen(callbackPort, '127.0.0.1', () => {
    const callback = `http://127.0.0.1:${server.address().port}/oauth2callback`;
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: callback,
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/gmail.send',
      access_type: 'offline',
      prompt: 'consent',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }).toString();
    console.log('Open this URL in a browser on THIS COMPUTER, and sign in with your sender Gmail:');
    console.log(url.toString());
    console.log('Waiting up to 3 minutes for Google OAuth callback...');
  });
  const timeout = setTimeout(() => {
    if (!finished) { console.error('Timed out. Run the command again.'); process.exitCode = 1; server.close(); }
  }, 180000);
  server.on('close', () => clearTimeout(timeout));
}
