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
}

export function SignupPage({ onNavigateAuth }: Props) {
  const { signUpEmail, error, clearError } = useAuth();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = async () => {
    setLocalError(null);
    clearError();
    if (!displayName.trim()) return setLocalError("Enter a display name.");
    if (!email.trim()) return setLocalError("Enter your email address.");
    if (password.length < 6) return setLocalError("Password must be at least 6 characters.");
    if (password !== confirm) return setLocalError("Passwords do not match.");
    setBusy(true);
    try {
      await signUpEmail(email.trim(), password, displayName.trim());
      // App gate will redirect after auth state changes.
    } catch {
      // context shows error
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-page px-4 py-8 text-fg sm:px-6">
      <div className="mx-auto w-full max-w-lg space-y-4">
        <div className="border-[3px] border-line bg-surface px-4 py-4 shadow-pixel-sm"><Logo /></div>
        <Panel className="overflow-hidden">
          <SectionHeading kicker="Account" title="Create account" />
          <div className="space-y-3 px-5 py-5">
            <p className="text-[11px] leading-relaxed text-muted">Create a PixelCode account. You can use the same account in PixelCode and PixelTasks.</p>
            <label className="block">
              <span className="mb-1 block font-display text-[8px] uppercase tracking-wider text-muted">Display name</span>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="name" className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px]" />
            </label>
            <label className="block">
              <span className="mb-1 block font-display text-[8px] uppercase tracking-wider text-muted">Email</span>
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px]" />
            </label>
            <label className="block">
              <span className="mb-1 block font-display text-[8px] uppercase tracking-wider text-muted">Password</span>
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="new-password" className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px]" />
            </label>
            <label className="block">
              <span className="mb-1 block font-display text-[8px] uppercase tracking-wider text-muted">Confirm password</span>
              <input value={confirm} onChange={(e) => setConfirm(e.target.value)} type="password" autoComplete="new-password" className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px]" />
            </label>
            {(localError || error) ? <p className="text-[10px] leading-relaxed text-orange">{localError || error}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void submit()} disabled={busy}>{busy ? "Please wait..." : "Create account"}</Button>
              <Button variant="quiet" onClick={() => onNavigateAuth("login")} disabled={busy}>Sign in instead</Button>
            </div>
            <div className="border-t-[2px] border-line/30 pt-3 text-[10px] text-muted">
              <p><button type="button" className="underline underline-offset-2" onClick={() => onNavigateAuth("welcome")}>Back to welcome</button></p>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
