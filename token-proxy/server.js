// Token proxy (Node 18+, no dependencies).
// expo-auth-session POSTs a form (authorization_code or refresh_token grant) to TOKEN_PROXY_URL.
// This adds the client secret and forwards it to the SSE token endpoint, so the secret never ships in the app.
const http = require("http");
const { CLIENT_ID, CLIENT_SECRET, PORT = 3000 } = process.env;
const TOKEN_URL = process.env.TOKEN_URL || "https://sse-account.vercel.app/api/auth/oauth2/token";

if (!CLIENT_ID || !CLIENT_SECRET) { console.error("Set CLIENT_ID and CLIENT_SECRET"); process.exit(1); }

const ALLOWED = new Set(["authorization_code", "refresh_token"]);
const send = (res, code, body) => {
  res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
};

http.createServer(async (req, res) => {
  if (req.method === "GET") return send(res, 200, { ok: true });
  if (req.method !== "POST") return send(res, 405, { error: "method_not_allowed" });

  let raw = ""; for await (const c of req) { raw += c; if (raw.length > 20000) return send(res, 413, { error: "too_large" }); }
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
