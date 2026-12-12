import { isTauri } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { onOpenUrl, getCurrent } from "@tauri-apps/plugin-deep-link";
import { GoogleAuthProvider, GithubAuthProvider, signInWithCredential } from "firebase/auth";
import { getFirebaseAuth } from "./app";

type Provider = "google" | "github";

const PENDING_KEY = "pixeltasks.oauth.pending";
const CALLBACK_URI = "pixeltasks://auth/callback";

interface PendingOAuth {
  provider: Provider;
  state: string;
  codeVerifier: string;
  createdAt: number;
}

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

function savePending(p: PendingOAuth) { localStorage.setItem(PENDING_KEY, JSON.stringify(p)); }
function loadPending(): PendingOAuth | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PendingOAuth;
  } catch { return null; }
}
function clearPending() { localStorage.removeItem(PENDING_KEY); }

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

  if (provider === "google") {
    const clientId = getGoogleClientId();
    if (!clientId) throw new Error("Google sign-in is not configured for this build (missing VITE_GOOGLE_OAUTH_CLIENT_ID).");
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: CALLBACK_URI,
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
    redirect_uri: CALLBACK_URI,
    scope: "read:user user:email",
    state,
    allow_signup: "true",
  });
  await openUrl(`https://github.com/login/oauth/authorize?${params.toString()}`);
}

async function exchangeGoogleCode(code: string, codeVerifier: string): Promise<string> {
  const clientId = getGoogleClientId();
  const body = new URLSearchParams({
    client_id: clientId,
    code,
    code_verifier: codeVerifier,
    redirect_uri: CALLBACK_URI,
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
  const res = await fetch(exchangeUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, state, redirectUri: CALLBACK_URI }),
  });
  const data = await res.json().catch(() => ({} as any));
  if (!res.ok) throw new Error((data as any)?.error || "GitHub token exchange failed.");
  const accessToken = (data as any)?.accessToken || (data as any)?.access_token;
  if (typeof accessToken !== "string" || !accessToken) throw new Error("GitHub sign-in did not return an access token.");
  return accessToken;
}

const handledCodes = new Set<string>();

export async function handleOAuthCallbackUrl(urlString: string): Promise<boolean> {
  let url: URL;
  try { url = new URL(urlString); } catch { return false; }
  if (url.protocol !== "pixeltasks:") return false;
  if (!(url.host === "auth" && url.pathname.startsWith("/callback"))) return false;

  const error = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (error) { clearPending(); throw new Error(decodeURIComponent(error.replace(/\+/g, " "))); }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) { clearPending(); throw new Error("Authentication callback was missing required data."); }

  const pending = loadPending();
  if (!pending) {
    // No pending flow - likely duplicate callback or stale link; ignore safely.
    return false;
  }
  if (pending.state !== state) {
    clearPending();
    throw new Error("Authentication session expired or did not match. Please try again.");
  }
  // expire after 10 minutes
  if (Date.now() - pending.createdAt > 10 * 60 * 1000) {
    clearPending();
    throw new Error("Authentication session expired. Please try again.");
  }

  const dedupeKey = `${pending.provider}:${state}:${code}`;
  if (handledCodes.has(dedupeKey)) return false;
  handledCodes.add(dedupeKey);

  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured.");

  try {
    if (pending.provider === "google") {
      const idToken = await exchangeGoogleCode(code, pending.codeVerifier);
      const credential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(auth, credential);
      clearPending();
      return true;
    }

    const accessToken = await exchangeGithubCode(code, state);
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

  // Handle cold-start deep link
  try {
    const current = await getCurrent();
    if (current && current.length > 0) void handle(current);
  } catch {
    // ignore
  }

  const unlisten = await onOpenUrl((urls) => { void handle(urls); });
  return unlisten;
}
