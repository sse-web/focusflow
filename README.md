# Fix kit
1. android-app/signing-snippet.gradle -> merge into android/app/build.gradle (fixes "Value is null" at line 95).
2. .github/workflows/build.yml -> replace your workflow (or copy the env: block + keystore decode step).
3. token-proxy/ -> deploy (Render, Railway, Fly, Vercel...) with CLIENT_ID, CLIENT_SECRET, TOKEN_URL set.
   Put the deployed URL in the TOKEN_PROXY_URL GitHub secret. Endpoints: POST /token, POST /refresh, GET /health.
   If your app reads SSE_CLIENT_ID / TOKEN_PROXY_URL via gradle or app config, read them from the environment the same way.
