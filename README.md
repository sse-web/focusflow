# FocusFlow
Expo app. `android/` is generated in CI (`expo prebuild`); signing and versioning are injected by `config-plugins/withSigning.js`.

## GitHub setup
Secrets: KEYSTORE_BASE64, KEYSTORE_PASSWORD, KEY_ALIAS, KEY_PASSWORD, SSE_CLIENT_ID, TOKEN_PROXY_URL
(SSE_CLIENT_ID and TOKEN_PROXY_URL may also be repository Variables.)

## Server (token-proxy/)
One small Node server with no dependencies. It does two jobs:
1. **Sign-in:** holds the client secret and exchanges sign-in codes for tokens. Needs CLIENT_ID and CLIENT_SECRET.
2. **Friends and groups (optional):** `POST /social/*` (friend codes, weekly leaderboard stats, group focus rooms, report and block). Uses the same database as sync.
3. **Cloud sync (optional):** `POST /sync` merges the signed-in user's data, `DELETE /sync` erases it.
   Sync and friends need a Redis database: create a free one at upstash.com and set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN.
   Without them the server still handles sign-in and the app shows "The sync server has no database set up yet."

Deploy it (Render, Railway, Fly...) and put its public URL in the TOKEN_PROXY_URL secret. The app finds the sync
endpoint at TOKEN_PROXY_URL + "/sync", so no extra secret is needed in GitHub.
Run `node --check server.js` and see `.env.example` for all settings.

## Privacy
`docs/PRIVACY.md` is the privacy policy (the same text is in the app). Replace the contact email before publishing.

## Editions and releases
The workflow builds two APKs from the same code:

| File | What it has |
| --- | --- |
| `FocusFlow-v<version>-lite.apk` | No Accessibility plugins. |
| `FocusFlow-v<version>-full.apk` | All plugins, including Shield+ and Reel Scroller. |
| `FocusFlow-Plugin-<name>-v<version>.apk` | Optional plugins, installed from the app. See `docs/PLUGINS.md`. |

The version comes from the tag (tag `v1.1.0` gives `1.1.0`) or, for a plain push, from `expo.version` in `app.json`.
To publish: push a tag, for example `git tag v1.1.0 && git push --tags`. Both APKs appear on the repository's Releases page.
Other pushes keep the APKs as downloadable build artifacts on the Actions run.

Both editions use the same package name and signing key, so one can be installed over the other.
The app is at the repository root. Only the companion apps live in `plugins/`.

To install the Full edition on Android 13 or newer, the Accessibility switch may be greyed out ("Restricted setting").
Open App info, tap the three dots at the top right, choose Allow restricted settings, then turn the service on.

## Languages
Each language is one JSON file in `locales/` (`en.json`, `hi.json`, ...). To add a language, add a file there: the build finds it
and it appears in Settings > Language. See `locales/README.md`. Missing strings fall back to English.

## How blocking works
- **Both editions:** while a focus session, schedule or bedtime is active, the Shield service checks the open app about five times a second and covers a blocked app with the block screen.
- **Full edition:** the Accessibility service also tells Shield the moment a window opens, so the block screen appears at once. In supported browsers it covers only the web page, so the tab and address bar still work, and it filters 18+ websites all the time.

## In-app updates
The app updates itself from the SSE APK website with small patches. See `docs/UPDATES.md`. Test the tooling with
`python3 tests/updates/test_updates.py`.

## Sign-in redirect address
The URL scheme is `sse.world.focusflow`. The SSE account OAuth client must allow the redirect address `sse.world.focusflow:/oauth2redirect`.

## Optional settings for live features
| Where | Name | What it is |
|---|---|---|
| GitHub variable | `SOCKET_URL` | Address of the sse-socket.io hub. Empty means HTTP only. |
| GitHub secret | `RENDER_SOCKET_HUB_DEPLOY_HOOK` | Redeploys the hub when `socket-server/` changes. |
| token-proxy | `SOCKET_AUTH_SECRET_FOCUSFLOW`, `SOCKET_HUB_URL`, `INTERNAL_EMIT_SECRET` | Same values as on the hub. |
