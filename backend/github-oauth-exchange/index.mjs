// Minimal GitHub OAuth code-exchange endpoint (example).
// Deploy as a small HTTPS function (Firebase Functions / Cloudflare Worker / any Node host).
// Env vars (server-side only): GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, ALLOWED_REDIRECT_URI
// Request: POST JSON { code, state, redirectUri }
// Response: JSON { accessToken }
//
// SECURITY: never expose GITHUB_CLIENT_SECRET in the app.

import http from "node:http";

const PORT = process.env.PORT || 8787;
const CLIENT_ID = process.env.GITHUB_CLIENT_ID;
const CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET;
const ALLOWED_REDIRECT_URI = process.env.ALLOWED_REDIRECT_URI || "pixeltasks://auth/callback";

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*" , "access-control-allow-headers": "content-type"});
  res.end(JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return json(res, 204, {});
  if (req.method !== "POST") return json(res, 405, { error: "Method not allowed" });
  let raw = "";
  for await (const chunk of req) raw += chunk;
  let body = {};
  try { body = JSON.parse(raw || "{}"); } catch { return json(res, 400, { error: "Invalid JSON" }); }
  const { code, state, redirectUri } = body;
  if (!code || !state) return json(res, 400, { error: "Missing code/state" });
  if (redirectUri !== ALLOWED_REDIRECT_URI) return json(res, 400, { error: "Invalid redirect URI" });
  if (!CLIENT_ID || !CLIENT_SECRET) return json(res, 500, { error: "Server not configured" });

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { "Accept": "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, code, redirect_uri: redirectUri }),
  });
  const data = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !data.access_token) {
    return json(res, 400, { error: data.error_description || data.error || "Token exchange failed" });
  }
  return json(res, 200, { accessToken: data.access_token });
});

server.listen(PORT, () => console.log("GitHub OAuth exchange listening on " + PORT));
