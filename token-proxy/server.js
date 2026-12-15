// Minimal token proxy (Node 18+, no dependencies).
// Keeps the client secret off the device: the app sends the auth code, the proxy exchanges it.
const http = require("http");
const { CLIENT_ID, CLIENT_SECRET, TOKEN_URL, PORT = 3000 } = process.env;

if (!CLIENT_ID || !CLIENT_SECRET || !TOKEN_URL) {
  console.error("Set CLIENT_ID, CLIENT_SECRET and TOKEN_URL"); process.exit(1);
}

const send = (res, code, body) => {
  res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "POST, OPTIONS" });
  res.end(JSON.stringify(body));
};

const exchange = async (params) => {
  const r = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...params }),
  });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};

http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  if (req.url === "/health") return send(res, 200, { ok: true });
  if (req.method !== "POST") return send(res, 404, { error: "not_found" });

  let raw = ""; for await (const c of req) raw += c;
  let b; try { b = JSON.parse(raw || "{}"); } catch { return send(res, 400, { error: "bad_json" }); }

  try {
    let out;
    if (req.url === "/token") {
      out = await exchange({ grant_type: "authorization_code", code: b.code,
        redirect_uri: b.redirect_uri, ...(b.code_verifier && { code_verifier: b.code_verifier }) });
    } else if (req.url === "/refresh") {
      out = await exchange({ grant_type: "refresh_token", refresh_token: b.refresh_token });
    } else return send(res, 404, { error: "not_found" });
    send(res, out.status, out.data);
  } catch (e) { send(res, 502, { error: "upstream_failed" }); }
}).listen(PORT, () => console.log("token proxy on :" + PORT));
