import type { User } from "firebase/auth";
import { isFirebaseConfigured, getFirebaseAuth, getGoogleProvider, getGithubProvider } from "./app.ts";

export type AuthProviderName = "google" | "github" | "password";

export function friendlyAuthErrorMessage(error: unknown): string {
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
    case "auth/account-exists-with-different-credential":
      return "This email is already linked to a different sign-in method. Use the original method.";
    default:
      return error instanceof Error ? error.message : "Authentication failed.";
  }
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  providerIds: string[];
}

export function toAuthUser(user: User): AuthUser {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    providerIds: user.providerData.map((p) => p.providerId).filter(Boolean),
  };
}

export function isAuthAvailable(): boolean {
  return isFirebaseConfigured;
}

export async function subscribeToAuth(callback: (user: AuthUser | null) => void): Promise<() => void> {
  if (!isFirebaseConfigured) {
    callback(null);
    return () => {};
  }
  const auth = await getFirebaseAuth();
  if (!auth) { callback(null); return () => {}; }
  const { onAuthStateChanged } = await import("firebase/auth");
  return onAuthStateChanged(auth, (user) => callback(user ? toAuthUser(user) : null));
}

export async function completeRedirectSignIn(): Promise<AuthUser | null> {
  if (!isFirebaseConfigured) return null;
  const auth = await getFirebaseAuth();
  if (!auth) return null;
  const { getRedirectResult } = await import("firebase/auth");
  const result = await getRedirectResult(auth);
  return result?.user ? toAuthUser(result.user) : null;
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured.");
  const { signInWithEmailAndPassword } = await import("firebase/auth");
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return toAuthUser(cred.user);
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName: string,
): Promise<AuthUser> {
  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured.");
  const { createUserWithEmailAndPassword, updateProfile } = await import("firebase/auth");
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim() });
  }
  return toAuthUser(cred.user);
}

export async function signInWithOAuth(provider: "google" | "github"): Promise<AuthUser | null> {
  const auth = await getFirebaseAuth();
  if (!auth) throw new Error("Firebase is not configured.");
  const { signInWithPopup, signInWithRedirect } = await import("firebase/auth");
  const p = provider === "google" ? await getGoogleProvider() : await getGithubProvider();
  try {
    // On some webviews signInWithPopup can hang without rejecting; fail fast so UI doesn't look frozen.
    const cred = await Promise.race([
      signInWithPopup(auth, p),
      new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("Google/GitHub sign-in timed out in this app view. Use email/password, or configure a Tauri deep-link OAuth flow.")), 15000)),
    ]);
    return toAuthUser(cred.user);
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String((error as { code?: unknown }).code) : "";
    if (
      code === "auth/popup-blocked" ||
      code === "auth/operation-not-supported-in-this-environment" ||
      code === "auth/unauthorized-domain" ||
      code === "auth/internal-error"
    ) {
      try {
        await signInWithRedirect(auth, p);
        return null;
      } catch (redirectError) {
        throw redirectError;
      }
    }
    throw error;
  }
}

export async function logOut(): Promise<void> {
  if (!isFirebaseConfigured) return;
  const auth = await getFirebaseAuth();
  if (!auth) return;
  const { signOut } = await import("firebase/auth");
  await signOut(auth);
}
