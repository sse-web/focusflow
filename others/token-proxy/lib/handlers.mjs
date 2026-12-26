// Request handlers for the Vercel (Next.js route handler) version of the server. Each one takes a Web Request and returns a Response.
// Serverless instances do not share memory, so the rate limit and the sign-in cache live in the database.
import crypto from "node:crypto";
import { createStore } from "./storage.mjs";
import { sync } from "./sync.mjs";
import { createSocial } from "./social.mjs";

const env = process.env;
const store = createStore(env);
const social = store ? createSocial(store) : null;
const ALLOWED = new Set(["authorization_code", "refresh_token"]);

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const readText = async (req, limit) => { const t = await req.text(); return t.length > limit ? null : t; };

export const health = () => json(200, { ok: true, sync: !!store });

/** Adds the client secret to the sign-in request and forwards it to the SSE token endpoint. */
export async function tokenHandler(req) {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!env.CLIENT_ID || !env.CLIENT_SECRET) return json(500, { error: "server_not_configured" });
  const raw = await readText(req, 20000);
  if (raw === null) return json(413, { error: "too_large" });
  let params;
  try { params = (req.headers.get("content-type") || "").includes("json") ? new URLSearchParams(JSON.parse(raw || "{}")) : new URLSearchParams(raw); }
  catch { return json(400, { error: "invalid_request" }); }
  if (!ALLOWED.has(params.get("grant_type"))) return json(400, { error: "unsupported_grant_type" });
  params.set("client_id", env.CLIENT_ID);
  params.set("client_secret", env.CLIENT_SECRET);
  try {
    const r = await fetch(env.TOKEN_URL || "https://sse-account.vercel.app/api/auth/oauth2/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body: params,
    });
    return new Response(await r.text(), { status: r.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch { return json(502, { error: "upstream_failed" }); }
}

/** The user is whoever the SSE account says the access token belongs to. Lookups are cached for 5 minutes in the database. */
async function userOf(req) {
  const m = /^Bearer (.+)$/.exec(req.headers.get("authorization") || "");
  if (!m) return null;
  const ck = "tok:" + sha(m[1]);
  try { const hit = await store.kvGet(ck); if (hit) return hit; } catch { /* look it up instead */ }
  try {
    const r = await fetch(env.USERINFO_URL || "https://sse-account.vercel.app/api/auth/oauth2/userinfo", { headers: { Authorization: "Bearer " + m[1] }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const j = await r.json();
    const id = j.sub || j.id || j.email;
    if (!id) return null;
    await store.kvSet(ck, String(id), 300).catch(() => {});
    return String(id);
  } catch { return null; }
}

/** At most 60 calls a minute per user. */
async function limited(uid) {
  try { return (await store.kvIncr("rl:" + Math.floor(Date.now() / 60000) + ":" + sha(uid).slice(0, 24), 70)) > 60; }
  catch { return false; }
}

async function authed(req) {
  if (!store) return { error: json(501, { error: "sync_not_configured" }) };
  const uid = await userOf(req);
  if (!uid) return { error: json(401, { error: "unauthorized" }) };
  if (await limited(uid)) return { error: json(429, { error: "rate_limited" }) };
  return { uid };
}

export async function syncHandler(req) {
  const a = await authed(req);
  if (a.error) return a.error;
  try {
    if (req.method === "DELETE") { await store.clear(a.uid); return json(200, { ok: true }); }
    if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
    const raw = await readText(req, 2_000_000);
    if (raw === null) return json(413, { error: "too_large" });
    let body; try { body = JSON.parse(raw || "{}"); } catch { return json(400, { error: "invalid_json" }); }
    const out = await sync(store, a.uid, body);
    return json(out.status, out.body);
  } catch { return json(502, { error: "storage_failed" }); }
}

export async function socialHandler(req, action) {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const a = await authed(req);
  if (a.error) return a.error;
  const raw = await readText(req, 20000);
  if (raw === null) return json(413, { error: "too_large" });
  let body; try { body = JSON.parse(raw || "{}"); } catch { return json(400, { error: "invalid_json" }); }
  try {
    const pid = sha("pid:" + a.uid).slice(0, 24);
    const out = await social(pid, action, body);
    return json(out.status, out.body);
  } catch { return json(502, { error: "storage_failed" }); }
}
