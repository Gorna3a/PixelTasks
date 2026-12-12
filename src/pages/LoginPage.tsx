import { useState } from "react";
import { Logo } from "../components/ui/Logo";
import { Button } from "../components/ui/Button";
import { Panel } from "../components/ui/Panel";
import { SectionHeading } from "../components/ui/SectionHeading";
import { useAuth } from "../hooks/useAuth";
import type { AuthPageId, PageId } from "../types";

interface Props {
  onNavigateAuth: (page: AuthPageId) => void;
  onNavigateApp: (page: PageId) => void;
  onLocal: () => void;
}

export function LoginPage({ onNavigateAuth, onLocal }: Props) {
  const { signInEmail, error, clearError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetMsg, setResetMsg] = useState<string | null>(null);

  const submit = async () => {
    setLocalError(null);
    setResetMsg(null);
    clearError();
    if (!email.trim() || !password) {
      setLocalError("Enter your email and password.");
      return;
    }
    setBusy(true);
    try {
      await signInEmail(email.trim(), password);
      // App route gate will redirect.
    } catch {
      // error shown by auth context
    } finally {
      setBusy(false);
    }
  };

  const resetPassword = async () => {
    // Lazy import to keep page light and avoid adding reset to auth hook surface.
    setLocalError(null);
    setResetMsg(null);
    clearError();
    if (!email.trim()) {
      setLocalError("Enter your email address first, then click Forgot password.");
      return;
    }
    setBusy(true);
    try {
      const { getFirebaseAuth } = await import("../services/firebase/app");
      const auth = await getFirebaseAuth();
      if (!auth) throw new Error("Firebase is not configured.");
      const { sendPasswordResetEmail } = await import("firebase/auth");
      await sendPasswordResetEmail(auth, email.trim());
      setResetMsg("Password reset email sent. Check your inbox.");
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "Could not send reset email.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-page px-4 py-8 text-fg sm:px-6">
      <div className="mx-auto w-full max-w-lg space-y-4">
        <div className="border-[3px] border-line bg-surface px-4 py-4 shadow-pixel-sm"><Logo /></div>
        <Panel className="overflow-hidden">
          <SectionHeading kicker="Account" title="Sign in" />
          <div className="space-y-3 px-5 py-5">
            <p className="text-[11px] leading-relaxed text-muted">Sign in with your PixelCode account.</p>
            <label className="block">
              <span className="mb-1 block font-display text-[8px] uppercase tracking-wider text-muted">Email</span>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px]" />
            </label>
            <label className="block">
              <span className="mb-1 block font-display text-[8px] uppercase tracking-wider text-muted">Password</span>
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px]" />
            </label>
            {(localError || error) ? <p className="text-[10px] leading-relaxed text-orange">{localError || error}</p> : null}
            {resetMsg ? <p className="text-[10px] leading-relaxed text-accent">{resetMsg}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void submit()} disabled={busy}>{busy ? "Please wait..." : "Sign in"}</Button>
              <Button variant="quiet" onClick={() => void resetPassword()} disabled={busy}>Forgot password</Button>
            </div>
            <div className="border-t-[2px] border-line/30 pt-3 text-[10px] text-muted">
              <p>No account? <button type="button" className="underline underline-offset-2" onClick={() => onNavigateAuth("signup")}>Create account</button></p>
              <p className="mt-2"><button type="button" className="underline underline-offset-2" onClick={() => onNavigateAuth("welcome")}>Back to welcome</button></p>
              <p className="mt-2"><button type="button" className="underline underline-offset-2" onClick={onLocal}>Use locally instead</button></p>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
