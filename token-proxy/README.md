# FocusFlow token proxy

Why: the SSE Account client has a secret. A phone app can't keep a secret (anyone can unpack the APK),
so the secret lives here and only this function talks to the token endpoint.

## Deploy (Vercel)
1. Put this `token-proxy` folder in its own GitHub repo (or import just this folder as a Vercel project).
2. In Vercel, import the repo. No build settings are needed.
3. Project > Settings > Environment Variables, add:
   - `SSE_CLIENT_ID`      your client id
   - `SSE_CLIENT_SECRET`  your client secret
4. Deploy. Your endpoint is `https://YOUR-PROJECT.vercel.app/api/token`.
5. In the Android project's `gradle.properties` set:
   `SSE_CLIENT_ID=your client id`
   `TOKEN_PROXY_URL=https://YOUR-PROJECT.vercel.app/api/token`
6. Register the redirect URI `sse.focusflow.app:/oauth2redirect` on the SSE Account client.

The function only accepts the two token grants the app needs, fixes the redirect URI,
and never returns or logs the secret.
