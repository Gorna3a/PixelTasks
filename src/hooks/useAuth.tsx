import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { isTauri } from "@tauri-apps/api/core";
import {
  completeRedirectSignIn,
  friendlyAuthErrorMessage,
  isAuthAvailable,
  logOut,
  signInWithEmail,
  signInWithOAuth,
  signUpWithEmail,
  subscribeToAuth,
  type AuthUser,
} from "../services/firebase/auth.ts";
import { listenForOAuthCallbacks, startNativeOAuth } from "../services/firebase/nativeOAuth";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  available: boolean;
  error: string | null;
  clearError: () => void;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string, displayName: string) => Promise<void>;
  signInGoogle: () => Promise<void>;
  signInGithub: () => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function friendlyAuthError(error: unknown): string { return friendlyAuthErrorMessage(error); }

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const available = isAuthAvailable();

  useEffect(() => {
    if (!available) {
      setLoading(false);
      return;
    }

    let unsub: (() => void) | null = null;
    let unsubDeepLink: (() => void) | null = null;
    void (async () => {
      try {
        await completeRedirectSignIn();
      } catch (e) {
        setError(friendlyAuthError(e));
      }
      if (isTauri()) {
        try {
          unsubDeepLink = await listenForOAuthCallbacks((msg) => setError(msg));
        } catch {
          // deep-link listener unavailable
        }
      }
      unsub = await subscribeToAuth((next) => {
        setUser(next);
        setLoading(false);
      });
    })();

    return () => {
      if (unsub) unsub();
      if (unsubDeepLink) unsubDeepLink();
    };
  }, [available]);

  const runAuth = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(friendlyAuthError(e));
      throw e;
    } finally {
      setBusy(false);
    }
  };

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      available,
      error,
      clearError: () => setError(null),
      signInEmail: async (email, password) => runAuth(async () => { await signInWithEmail(email, password); }),
      signUpEmail: async (email, password, displayName) => runAuth(async () => { await signUpWithEmail(email, password, displayName); }),
      signInGoogle: async () => runAuth(async () => {
        if (isTauri()) { await startNativeOAuth("google"); return; }
        await signInWithOAuth("google");
      }),
      signInGithub: async () => runAuth(async () => {
        if (isTauri()) { await startNativeOAuth("github"); return; }
        await signInWithOAuth("github");
      }),
      signOutUser: async () => runAuth(async () => { await logOut(); }),
    }),
    [available, error, loading, user, busy],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
