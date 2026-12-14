// Vercel serverless function. Keeps the client secret on the server: the app sends a normal
// OAuth token request here, and this adds the secret (HTTP Basic) before forwarding it.
const TOKEN_URL = 'https://sse-account.vercel.app/api/auth/oauth2/token';
const REDIRECT = 'sse.focusflow.app:/oauth2redirect';

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  const id = process.env.SSE_CLIENT_ID, secret = process.env.SSE_CLIENT_SECRET;
  if (!id || !secret) return res.status(500).json({ error: 'server_not_configured' });

  const b = typeof req.body === 'string' ? Object.fromEntries(new URLSearchParams(req.body)) : (req.body || {});
  const out = new URLSearchParams();
  if (b.grant_type === 'authorization_code') {
    if (!b.code || !b.code_verifier || b.redirect_uri !== REDIRECT) return res.status(400).json({ error: 'invalid_request' });
    out.set('grant_type', 'authorization_code');
    out.set('code', b.code);
    out.set('code_verifier', b.code_verifier);
    out.set('redirect_uri', REDIRECT);
  } else if (b.grant_type === 'refresh_token') {
    if (!b.refresh_token) return res.status(400).json({ error: 'invalid_request' });
    out.set('grant_type', 'refresh_token');
    out.set('refresh_token', b.refresh_token);
  } else {
    return res.status(400).json({ error: 'unsupported_grant_type' });
  }

  try {
    const r = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'),
      },
      body: out,
    });
    res.status(r.status).setHeader('Content-Type', 'application/json').send(await r.text());
  } catch (e) {
    res.status(502).json({ error: 'upstream_unreachable' });
  }
};
