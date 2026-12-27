# FocusFlow server for Vercel

The same server as `token-proxy/`, as Next.js route handlers, so it can run on Vercel. The app does not change.

| Route | What it does |
| --- | --- |
| `POST /api/ff` | Sign-in: adds the client secret and forwards to the SSE token endpoint |
| `POST /api/ff/sync`, `DELETE /api/ff/sync` | Cloud sync (Phase 5) |
| `POST /api/ff/social/...` | Friends, leaderboard, group rooms (Phase 6) |
| `GET /api/ff` | Health check |

## Database: MongoDB Atlas
1. Create a free account at mongodb.com/atlas and a free **M0** cluster.
2. **Database Access**: add a database user with a password. Use letters and numbers only, or URL-encode special characters in the connection string.
3. **Network Access**: add `0.0.0.0/0` (allow from anywhere). Vercel does not have fixed IP addresses, so a narrower list will not work. The database user and password are what protect it.
4. Click **Connect**, then **Drivers**, and copy the connection string. It looks like `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`. Put your real password in place of `PASSWORD`.

The server creates its collections and indexes by itself (`ff_records`, `ff_counters`, `ff_kv`) in the database named by `MONGODB_DB` (default `focusflow`).

## Deploy
1. Put this folder in a GitHub repo (its own repo, or a subfolder of the app repo).
2. On vercel.com choose **Add New > Project**, import the repo. If it is a subfolder, set **Root Directory** to `server-next`.
3. Under **Settings > Environment Variables** add `CLIENT_ID`, `CLIENT_SECRET` and `MONGODB_URI`. See `.env.example` for the optional ones.
4. Deploy. Open `https://<project>.vercel.app/api/ff` in a browser. You should see `{"ok":true,"sync":true}`.
5. In the app's GitHub repo, change the secret **TOKEN_PROXY_URL** to `https://<project>.vercel.app/api/ff` (no trailing slash), then build the app again.

A database is required: serverless instances do not share memory, so the rate limit and sign-in cache are kept in it.
If `MONGODB_URI` is not set, the server falls back to Upstash Redis (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`).

## Live features (optional)
Set `SOCKET_AUTH_SECRET_FOCUSFLOW` (or `SOCKET_AUTH_SECRET`), `SOCKET_HUB_URL` and `INTERNAL_EMIT_SECRET`, matching the sse-socket.io hub.
Without them the app keeps working over HTTP. The leaderboard is one record in the key-value store (500 most recent people);
move it to a sorted set if it outgrows that.
