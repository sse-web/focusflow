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
const ALLOWED_REDIRECT = env.ALLOWED_REDIRECT_URI || "sse.world.focusflow:/oauth2redirect";
const clientIp = (req) => (req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown").split(",")[0].trim();

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const readText = async (req, limit) => { const t = await req.text(); return t.length > limit ? null : t; };

export const health = () => json(200, { ok: true, sync: !!store });

/** Adds the client secret to the sign-in request and forwards it to the SSE token endpoint. */
export async function tokenHandler(req) {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  if (!env.CLIENT_ID || !env.CLIENT_SECRET) return json(500, { error: "server_not_configured" });
  if (store) {
    try {
      const hits = await store.kvIncr("rl:tok:" + Math.floor(Date.now() / 60000) + ":" + sha(clientIp(req)).slice(0, 24), 70);
      if (hits > 30) return json(429, { error: "rate_limited" });
    } catch { /* allow request if rate-limit store is unreachable */ }
  }
  const raw = await readText(req, 20000);
  if (raw === null) return json(413, { error: "too_large" });
  let params;
  try { params = (req.headers.get("content-type") || "").includes("json") ? new URLSearchParams(JSON.parse(raw || "{}")) : new URLSearchParams(raw); }
  catch { return json(400, { error: "invalid_request" }); }
  const grant = params.get("grant_type");
  if (!ALLOWED.has(grant)) return json(400, { error: "unsupported_grant_type" });
  if (grant === "authorization_code" && params.get("redirect_uri") !== ALLOWED_REDIRECT) {
    return json(400, { error: "invalid_redirect_uri" });
  }
  params.set("client_id", env.CLIENT_ID);
  params.set("client_secret", env.CLIENT_SECRET);
  try {
    const r = await fetch(env.TOKEN_URL || "https://sse-account.vercel.app/api/auth/oauth2/token", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body: params,
    });
    return new Response(await r.text(), { status: r.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch (e) { console.error("token_proxy_upstream", e?.message || e); return json(502, { error: "upstream_failed" }); }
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
  } catch (e) { console.error("sync_storage_failed", e?.message || e); return json(502, { error: "storage_failed" }); }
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
  } catch (e) { console.error("social_storage_failed", e?.message || e); return json(502, { error: "storage_failed" }); }
}

/** A 6-digit code emailed to the signed-in user, sent through the SSE account email API. */
export async function otpHandler(req, action) {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const a = await authed(req);
  if (a.error) return a.error;
  if (!env.SSE_EMAIL_CLIENT_ID || !env.SSE_EMAIL_CLIENT_SECRET) return json(500, { error: "server_not_configured" });
  const key = "otp:" + sha(a.uid), window = Math.floor(Date.now() / 600000);
  try {
    if (action === "send") {
      if ((await store.kvIncr(key + ":s:" + window, 700)) > 3) return json(429, { error: "rate_limited" });
      const info = await fetch(env.USERINFO_URL || "https://sse-account.vercel.app/api/auth/oauth2/userinfo", { headers: { Authorization: req.headers.get("authorization") }, signal: AbortSignal.timeout(8000) });
      const email = info.ok ? (await info.json()).email : null;
      if (!email) return json(400, { error: "no_email" });
      const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
      await store.kvSet(key, sha(code), 600);
      const sent = await fetch(env.EMAIL_URL || "https://sse-account.vercel.app/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-client-id": env.SSE_EMAIL_CLIENT_ID, "x-client-secret": env.SSE_EMAIL_CLIENT_SECRET },
        body: JSON.stringify({ to: email, subject: "Your FocusFlow uninstall code", tag: "security-alert",
          template: { heading: code, message: "Enter this code in FocusFlow to allow uninstalling during your strict session. It lasts 10 minutes. If you did not ask for it, ignore this email.", accentColor: "#6366f1" } }),
        signal: AbortSignal.timeout(10000),
      });
      return sent.ok ? json(200, { ok: true }) : json(502, { error: "email_failed" });
    }
    if (action === "verify") {
      if ((await store.kvIncr(key + ":v:" + window, 700)) > 5) return json(429, { error: "rate_limited" });
      const raw = await readText(req, 200);
      let body; try { body = JSON.parse(raw || "{}"); } catch { return json(400, { error: "invalid_json" }); }
      const saved = await store.kvGet(key);
      if (!saved) return json(400, { error: "expired" });
      if (String(saved) !== sha(String(body.code || ""))) return json(400, { error: "wrong_code" });
      await store.kvDel(key);
      return json(200, { ok: true });
    }
    return json(404, { error: "not_found" });
  } catch (e) { console.error("otp_failed", e?.message || e); return json(502, { error: "storage_failed" }); }
}
