// Minimal GitHub OAuth helper (example).
// Deploy as a small HTTPS function (Firebase Functions / Cloudflare Worker / any Node host).
// Env vars (server-side only): GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, ALLOWED_REDIRECT_URI, APP_DEEP_LINK_URI
// Routes:
// - GET /callback?code&state&error : validates redirect target shape and redirects browser to pixeltasks://auth/callback (passes code+state only)
// - POST /exchange JSON { code, state, redirectUri } : exchanges code for access token; returns { accessToken }
//
// SECURITY: never expose GITHUB_CLIENT_SECRET in the app. Never log secrets/tokens. Never put access tokens in redirect URLs.

import http from "node:http";

const PORT = process.env.PORT || 8787;
const CLIENT_ID = process.env.GITHUB_CLIENT_ID;
const CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET;
const ALLOWED_REDIRECT_URI = process.env.ALLOWED_REDIRECT_URI || "https://YOUR_HOST/callback";
const APP_DEEP_LINK_URI = process.env.APP_DEEP_LINK_URI || "pixeltasks://auth/callback";

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" });
  res.end(JSON.stringify(body));
}

function isAllowedRedirect(uri) {
  return typeof uri === "string" && uri === ALLOWED_REDIRECT_URI;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return json(res, 204, {});

  const url = new URL(req.url || "/", `http://localhost:${PORT}`);

  if (req.method === "GET" && url.pathname === "/callback") {
    // Provider redirects here (HTTPS). Forward only code+state/error to app deep link.
    const forward = new URL(APP_DEEP_LINK_URI);
    for (const k of ["code", "state", "error", "error_description"]) {
      const v = url.searchParams.get(k);
      if (v) forward.searchParams.set(k, v);
    }
    res.writeHead(302, { Location: forward.toString() });
    return res.end();
  }

  if (req.method === "POST" && (url.pathname === "/exchange" || url.pathname === "/")) {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    let body = {};
    try { body = JSON.parse(raw || "{}"); } catch { return json(res, 400, { error: "Invalid JSON" }); }
    const { code, state, redirectUri } = body;
    if (typeof code !== "string" || !code || typeof state !== "string" || !state) return json(res, 400, { error: "Missing code/state" });
    if (!isAllowedRedirect(redirectUri)) return json(res, 400, { error: "Invalid redirect URI" });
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
    // Do not log token. Return only access token.
    return json(res, 200, { accessToken: data.access_token });
  }

  return json(res, 404, { error: "Not found" });
});

server.listen(PORT, () => console.log("GitHub OAuth helper listening on " + PORT));
