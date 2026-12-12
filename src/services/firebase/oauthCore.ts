export type Provider = "google" | "github";

export const OAUTH_PENDING_KEY = "pixeltasks.oauth.pending";
export const OAUTH_CALLBACK_SCHEME = "pixeltasks:";
export const OAUTH_CALLBACK_HOST = "auth";
export const OAUTH_CALLBACK_PATH = "/callback";
export const DEFAULT_OAUTH_CALLBACK_URI = "pixeltasks://auth/callback";

export interface PendingOAuth {
  provider: Provider;
  state: string;
  codeVerifier: string;
  createdAt: number;
}

export interface ParsedOAuthCallback {
  code: string;
  state: string;
}

export function getConfiguredRedirectUri(): string {
  const v = (import.meta as any).env?.VITE_OAUTH_REDIRECT_URI;
  const trimmed = typeof v === "string" ? v.trim() : "";
  return trimmed || DEFAULT_OAUTH_CALLBACK_URI;
}

export function isProviderOAuthConfigured(provider: Provider): boolean {
  const env = (import.meta as any).env ?? {};
  if (provider === "google") {
    return typeof env.VITE_GOOGLE_OAUTH_CLIENT_ID === "string" && env.VITE_GOOGLE_OAUTH_CLIENT_ID.trim().length > 0;
  }
  return (
    typeof env.VITE_GITHUB_OAUTH_CLIENT_ID === "string" && env.VITE_GITHUB_OAUTH_CLIENT_ID.trim().length > 0 &&
    typeof env.VITE_GITHUB_OAUTH_EXCHANGE_URL === "string" && env.VITE_GITHUB_OAUTH_EXCHANGE_URL.trim().length > 0
  );
}

export function parseOAuthCallbackUrl(urlString: string): ParsedOAuthCallback {
  let url: URL;
  try { url = new URL(urlString); } catch { throw new Error("Invalid OAuth callback URL."); }
  if (url.protocol !== OAUTH_CALLBACK_SCHEME || url.host !== OAUTH_CALLBACK_HOST || !url.pathname.startsWith(OAUTH_CALLBACK_PATH)) {
    throw new Error("Not a PixelTasks OAuth callback.");
  }
  const error = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (error) throw new Error(decodeURIComponent(error.replace(/\+/g, " ")));
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state) throw new Error("Authentication callback was missing required data.");
  return { code, state };
}

export function validatePendingOAuth(
  pending: PendingOAuth | null,
  state: string,
  now = Date.now(),
  maxAgeMs = 10 * 60 * 1000,
): PendingOAuth {
  if (!pending) throw new Error("NO_PENDING");
  if (pending.state !== state) throw new Error("Authentication session expired or did not match. Please try again.");
  if (now - pending.createdAt > maxAgeMs) throw new Error("Authentication session expired. Please try again.");
  if (pending.provider !== "google" && pending.provider !== "github") throw new Error("Invalid authentication provider.");
  if (!pending.codeVerifier) throw new Error("Authentication session was incomplete. Please try again.");
  return pending;
}
