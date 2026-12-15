# FocusFlow
Expo app. `android/` is generated in CI (`expo prebuild`); signing and versioning are injected by `plugins/withSigning.js`.

## GitHub setup
Secrets: KEYSTORE_BASE64, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD, SSE_CLIENT_ID, TOKEN_PROXY_URL
(SSE_CLIENT_ID and TOKEN_PROXY_URL may also be repository Variables.)

## Token proxy
`token-proxy/` holds the client secret. Deploy it (Render, Railway, Fly...) with CLIENT_ID and CLIENT_SECRET,
then set TOKEN_PROXY_URL to its public URL (the app posts to it directly).
