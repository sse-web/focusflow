// Token proxy and sync API (Node 18+, no dependencies).
// 1) POST /            : expo-auth-session sends an authorization_code or refresh_token grant here. This adds the client secret
//                        and forwards it to the SSE token endpoint, so the secret never ships in the app.
// 2) POST /sync        : merges the signed-in user's records "newest edit wins" and returns what changed (see sync.js).
// 3) DELETE /sync      : deletes everything stored for the signed-in user.
// 4) POST /social/*    : friends, leaderboard stats, group focus rooms, report/block (see social.js).
// Sync needs a database: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN. Without them, only sign-in works.
const http = require("http");
const { createStore } = require("./storage");
const { sync } = require("./sync");
const { createSocial } = require("./social");
const { CLIENT_ID, CLIENT_SECRET, PORT = 3000 } = process.env;
const TOKEN_URL = process.env.TOKEN_URL || "https://sse-account.vercel.app/api/auth/oauth2/token";
const USERINFO_URL = process.env.USERINFO_URL || "https://sse-account.vercel.app/api/auth/oauth2/userinfo";
const store = createStore(process.env);
const social = store ? createSocial(store) : null;
const crypto = require("crypto");

if (!CLIENT_ID || !CLIENT_SECRET) { console.error("Set CLIENT_ID and CLIENT_SECRET"); process.exit(1); }

const ALLOWED = new Set(["authorization_code", "refresh_token"]);
const send = (res, code, body) => {
  res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
};
const readBody = async (req, limit) => {
  let raw = "";
  for await (const c of req) { raw += c; if (raw.length > limit) return null; }
  return raw;
};

// The user is whoever the SSE account says the access token belongs to. Lookups are cached for 5 minutes.
const tokens = new Map();
async function userOf(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  if (!m) return null;
  const hit = tokens.get(m[1]);
  if (hit && hit.exp > Date.now()) return hit.id;
  try {
    const r = await fetch(USERINFO_URL, { headers: { Authorization: "Bearer " + m[1] } });
    if (!r.ok) return null;
    const j = await r.json();
    const id = j.sub || j.id || j.email;
    if (!id) return null;
    if (tokens.size > 1000) tokens.clear();
    tokens.set(m[1], { id, exp: Date.now() + 5 * 60 * 1000 });
    return id;
  } catch { return null; }
}

// At most 60 sync calls a minute per user.
const hits = new Map();
const limited = (id) => {
  const now = Date.now(), w = (hits.get(id) || []).filter((t) => now - t < 60000);
  w.push(now); hits.set(id, w);
  if (hits.size > 5000) hits.clear();
  return w.length > 60;
};

async function handleSync(req, res) {
  if (!store) return send(res, 501, { error: "sync_not_configured" });
  const uid = await userOf(req);
  if (!uid) return send(res, 401, { error: "unauthorized" });
  if (limited(uid)) return send(res, 429, { error: "rate_limited" });
  try {
    if (req.method === "DELETE") { await store.clear(uid); return send(res, 200, { ok: true }); }
    const raw = await readBody(req, 2_000_000);
    if (raw === null) return send(res, 413, { error: "too_large" });
    let body; try { body = JSON.parse(raw || "{}"); } catch { return send(res, 400, { error: "invalid_json" }); }
    const out = await sync(store, uid, body);
    return send(res, out.status, out.body);
  } catch { return send(res, 502, { error: "storage_failed" }); }
}

async function handleSocial(req, res, action) {
  if (!social) return send(res, 501, { error: "sync_not_configured" });
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });
  const uid = await userOf(req);
  if (!uid) return send(res, 401, { error: "unauthorized" });
  if (limited(uid)) return send(res, 429, { error: "rate_limited" });
  const raw = await readBody(req, 20000);
  if (raw === null) return send(res, 413, { error: "too_large" });
  let body; try { body = JSON.parse(raw || "{}"); } catch { return send(res, 400, { error: "invalid_json" }); }
  try {
    const pid = crypto.createHash("sha256").update("pid:" + uid).digest("hex").slice(0, 24);
    const out = await social(pid, action, body);
    return send(res, out.status, out.body);
  } catch { return send(res, 502, { error: "storage_failed" }); }
}

http.createServer(async (req, res) => {
  const path = (req.url || "/").split("?")[0];
  if (path.startsWith("/social/")) return handleSocial(req, res, path.slice(8));
  if (path === "/sync") return handleSync(req, res);
  if (req.method === "GET") return send(res, 200, { ok: true, sync: !!store });
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });

  const raw = await readBody(req, 20000);
  if (raw === null) return send(res, 413, { error: "too_large" });
  let params;
  try {
    params = (req.headers["content-type"] || "").includes("json")
      ? new URLSearchParams(JSON.parse(raw || "{}"))
      : new URLSearchParams(raw);
  } catch { return send(res, 400, { error: "invalid_request" }); }

  if (!ALLOWED.has(params.get("grant_type"))) return send(res, 400, { error: "unsupported_grant_type" });
  params.set("client_id", CLIENT_ID);
  params.set("client_secret", CLIENT_SECRET);

  try {
    const r = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: params,
    });
    const text = await r.text();
    res.writeHead(r.status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(text);
  } catch { send(res, 502, { error: "upstream_failed" }); }
}).listen(PORT, () => console.log("token proxy on :" + PORT));
