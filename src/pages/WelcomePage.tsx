import { isTauri } from "@tauri-apps/api/core";
import { Logo } from "../components/ui/Logo";
import { Button } from "../components/ui/Button";
import { Panel } from "../components/ui/Panel";
import { SectionHeading } from "../components/ui/SectionHeading";
import { useAuth } from "../hooks/useAuth";
import { isProviderOAuthConfigured } from "../services/firebase/oauthCore";
import type { AuthPageId } from "../types";

interface Props {
  onNavigateAuth: (page: AuthPageId) => void;
  onContinueLocal: () => Promise<void>;
}

export function WelcomePage({ onNavigateAuth, onContinueLocal }: Props) {
  const { available, error, clearError, signInGoogle, signInGithub, loading } = useAuth();
  const busy = loading;
  const native = isTauri();
  const googleAvailable = !native || isProviderOAuthConfigured("google");
  const githubAvailable = !native || isProviderOAuthConfigured("github");
  const oauthUnavailableOnNative = native && (!googleAvailable || !githubAvailable);

  const handleOAuth = async (fn: () => Promise<void>) => {
    clearError();
    await fn();
  };

  return (
    <div className="min-h-screen bg-page px-4 py-8 text-fg sm:px-6">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <div className="flex items-center justify-between gap-4 border-[3px] border-line bg-surface px-4 py-4 shadow-pixel-sm">
          <Logo />
          <span className="hidden font-display text-[9px] uppercase tracking-wider text-muted sm:inline">Local-first task station</span>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <Panel className="overflow-hidden">
            <SectionHeading kicker="Welcome" title="Get things done. Your way." />
            <div className="space-y-4 px-5 py-5">
              <p className="max-w-xl text-[13px] leading-relaxed text-muted">
                Your personal workspace for tasks, projects and progress.
              </p>
              <div className="border-[2px] border-line bg-page p-4">
                <p className="font-display text-[9px] uppercase tracking-wider text-muted">PixelTasks</p>
                <p className="mt-2 font-pixel text-[12px] uppercase tracking-[0.05em]">Plan. Track. Finish.</p>
                <p className="mt-3 text-[11px] leading-relaxed text-muted">
                  Use PixelTasks locally on this device, or sign in with your PixelCode account to sync across devices.
                </p>
              </div>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <SectionHeading kicker="Account" title="Choose how to start" />
            <div className="space-y-4 px-5 py-5">
              {!available ? (
                <p className="border-[2px] border-line bg-surface-2 px-3 py-3 text-[10px] leading-relaxed text-muted">
                  Cloud sign-in is not configured in this build. You can still use PixelTasks locally.
                </p>
              ) : (
                <div className="space-y-2">
                  <Button variant="secondary" className="w-full" onClick={() => void handleOAuth(() => signInGoogle())} disabled={busy || !googleAvailable}>
                    Continue with Google
                  </Button>
                  <Button variant="secondary" className="w-full" onClick={() => void handleOAuth(() => signInGithub())} disabled={busy || !githubAvailable}>
                    Continue with GitHub
                  </Button>
                  {oauthUnavailableOnNative ? (
                    <p className="text-[10px] leading-relaxed text-muted">
                      Google/GitHub sign-in is not configured in this Android build yet. Email sign-in and local mode still work.
                    </p>
                  ) : null}
                  <Button variant="primary" className="w-full" onClick={() => onNavigateAuth("login")} disabled={busy}>
                    Continue with Email
                  </Button>
                  <p className="pt-1 text-[10px] text-muted">
                    New here? <button type="button" className="underline underline-offset-2" onClick={() => onNavigateAuth("signup")}>Create an account</button>
                  </p>
                </div>
              )}

              {error ? <p className="border-[2px] border-orange bg-surface-2 px-3 py-2 text-[10px] leading-relaxed text-orange">{error}</p> : null}

              <div className="border-t-[2px] border-line/30 pt-4">
                <Button variant="quiet" className="w-full" onClick={() => void onContinueLocal()} disabled={busy}>
                  Continue locally
                </Button>
                <p className="mt-2 text-[10px] leading-relaxed text-muted">
                  Your data stays on this device. It may be lost if the app is uninstalled or its data is cleared.
                </p>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
