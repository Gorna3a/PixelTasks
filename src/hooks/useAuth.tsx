import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  completeRedirectSignIn,
  isAuthAvailable,
  logOut,
  signInWithEmail,
  signInWithOAuth,
  signUpWithEmail,
  subscribeToAuth,
  type AuthUser,
} from "../services/firebase/auth.ts";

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

function friendlyAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code) : "";
  switch (code) {
    case "auth/invalid-email":
      return "Enter a valid email address.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Incorrect email or password.";
    case "auth/email-already-in-use":
      return "An account with this email already exists.";
    case "auth/weak-password":
      return "Password must be at least 6 characters.";
    case "auth/too-many-requests":
      return "Too many attempts. Try again later.";
    case "auth/network-request-failed":
      return "Network error. Check your connection.";
    case "auth/popup-closed-by-user":
      return "Sign-in was cancelled.";
    case "auth/unauthorized-domain":
      return "This domain is not authorized for OAuth sign-in. Use email/password or add the domain in Firebase Auth.";
    case "auth/operation-not-supported-in-this-environment":
      return "This sign-in method is not supported in this runtime. Try email/password.";
    default:
      return error instanceof Error ? error.message : "Authentication failed.";
  }
}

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
    void (async () => {
      try {
        await completeRedirectSignIn();
      } catch (e) {
        setError(friendlyAuthError(e));
      }
      unsub = await subscribeToAuth((next) => {
        setUser(next);
        setLoading(false);
      });
    })();

    return () => {
      if (unsub) unsub();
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
      signInGoogle: async () => runAuth(async () => { await signInWithOAuth("google"); }),
      signInGithub: async () => runAuth(async () => { await signInWithOAuth("github"); }),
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
