import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { onOpenUrl, getCurrent } from "@tauri-apps/plugin-deep-link";
import { GoogleAuthProvider, GithubAuthProvider, signInWithCredential } from "firebase/auth";
import { getFirebaseAuth } from "./app";
import {
  OAUTH_PENDING_KEY,
  getConfiguredRedirectUri,
  parseOAuthCallbackUrl,
  validatePendingOAuth,
  type PendingOAuth,
  type Provider,
} from "./oauthCore";

const handledCodes = new Set<string>();

function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomString(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return b64url(arr);
}

async function sha256(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return b64url(new Uint8Array(hash));
}

function savePending(p: PendingOAuth) { localStorage.setItem(OAUTH_PENDING_KEY, JSON.stringify(p)); }
function loadPending(): PendingOAuth | null {
  try {
    const raw = localStorage.getItem(OAUTH_PENDING_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingOAuth;
  } catch { return null; }
}
function clearPending() { localStorage.removeItem(OAUTH_PENDING_KEY); }

function getGoogleClientId(): string {
  const v = (import.meta.env as any).VITE_GOOGLE_OAUTH_CLIENT_ID;
  return typeof v === "string" ? v.trim() : "";
}
function getGithubClientId(): string {
  const v = (import.meta.env as any).VITE_GITHUB_OAUTH_CLIENT_ID;
  return typeof v === "string" ? v.trim() : "";
}
function getGithubExchangeUrl(): string {
  const v = (import.meta.env as any).VITE_GITHUB_OAUTH_EXCHANGE_URL;
  return typeof v === "string" ? v.trim() : "";
}

export function isNativeOAuthAvailable(): boolean {
  return isTauri();
}

export async function startNativeOAuth(provider: Provider): Promise<void> {
  const state = randomString(24);
  const codeVerifier = randomString(48);
  const codeChallenge = await sha256(codeVerifier);
  savePending({ provider, state, codeVerifier, createdAt: Date.now() });

  // This is the redirect URI registered with the provider. Default is the app deep link.
  // For providers that require HTTPS callbacks, set VITE_OAUTH_REDIRECT_URI to an HTTPS
  // callback page that forwards code+state to pixeltasks://auth/callback.
  const redirectUri = getConfiguredRedirectUri();

  if (provider === "google") {
    const clientId = getGoogleClientId();
    if (!clientId) throw new Error("Google sign-in is not configured for this build (missing VITE_GOOGLE_OAUTH_CLIENT_ID).");
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      prompt: "select_account",
    });
    await openUrl(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
    return;
  }

  const clientId = getGithubClientId();
  if (!clientId) throw new Error("GitHub sign-in is not configured for this build (missing VITE_GITHUB_OAUTH_CLIENT_ID).");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: "read:user user:email",
    state,
    allow_signup: "true",
  });
  await openUrl(`https://github.com/login/oauth/authorize?${params.toString()}`);
}

async function exchangeGoogleCode(code: string, codeVerifier: string): Promise<string> {
  const clientId = getGoogleClientId();
  const redirectUri = getConfiguredRedirectUri();
  const body = new URLSearchParams({
    client_id: clientId,
    code,
    code_verifier: codeVerifier,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await res.json().catch(() => ({} as any));
  if (!res.ok) throw new Error((data as any)?.error_description || (data as any)?.error || "Google token exchange failed.");
  const idToken = (data as any)?.id_token;
  if (typeof idToken !== "string" || !idToken) throw new Error("Google sign-in did not return an ID token.");
  return idToken;
}

async function exchangeGithubCode(code: string, state: string): Promise<string> {
  const exchangeUrl = getGithubExchangeUrl();
  if (!exchangeUrl) throw new Error("GitHub sign-in requires a configured token-exchange endpoint (missing VITE_GITHUB_OAUTH_EXCHANGE_URL).");
  const redirectUri = getConfiguredRedirectUri();
  const res = await fetch(exchangeUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, state, redirectUri }),
  });
  const data = await res.json().catch(() => ({} as any));
  if (!res.ok) throw new Error((data as any)?.error || "GitHub token exchange failed.");
  const accessToken = (data as any)?.accessToken || (data as any)?.access_token;
  if (typeof accessToken !== "string" || !accessToken) throw new Error("GitHub sign-in did not return an access token.");
  return accessToken;
}

export async function handleOAuthCallbackUrl(urlString: string): Promise<boolean> {
  let parsed;
  try {
    parsed = parseOAuthCallbackUrl(urlString);
  } catch (e) {
    // Not our callback; ignore.
    if (e instanceof Error && e.message === "Not a PixelTasks OAuth callback.") return false;
    clearPending();
    throw e;
  }

  const pendingRaw = loadPending();
  let pending: PendingOAuth;
  try {
    pending = validatePendingOAuth(pendingRaw, parsed.state);
  } catch (e) {
    if (e instanceof Error && e.message === "NO_PENDING") return false; // duplicate/stale
    clearPending();
    throw e;
  }

  const dedupeKey = `${pending.provider}:${parsed.state}:${parsed.code}`;
  if (handledCodes.has(dedupeKey)) return false;
  handledCodes.add(dedupeKey);

  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured.");

  try {
    if (pending.provider === "google") {
      const idToken = await exchangeGoogleCode(parsed.code, pending.codeVerifier);
      const credential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(auth, credential);
      clearPending();
      return true;
    }

    const accessToken = await exchangeGithubCode(parsed.code, parsed.state);
    const credential = GithubAuthProvider.credential(accessToken);
    await signInWithCredential(auth, credential);
    clearPending();
    return true;
  } catch (e: any) {
    const codeStr = String(e?.code ?? "");
    if (codeStr === "auth/account-exists-with-different-credential") {
      clearPending();
      throw new Error("This email is already linked to a different sign-in method. Sign in with the original method first (account linking can be added later).");
    }
    clearPending();
    throw e;
  }
}

export async function listenForOAuthCallbacks(onError?: (msg: string) => void): Promise<() => void> {
  if (!isTauri()) return () => {};

  const handle = async (urls: string[]) => {
    for (const u of urls) {
      try {
        await handleOAuthCallbackUrl(u);
      } catch (e) {
        onError?.(e instanceof Error ? e.message : "Authentication callback failed.");
      }
    }
  };

  try {
    const current = await getCurrent();
    if (current && current.length > 0) void handle(current);
  } catch {
    // ignore
  }

  const unlisten = await onOpenUrl((urls) => { void handle(urls); });
  return unlisten;
}
