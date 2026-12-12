import { useEffect, useState } from "react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Panel } from "../components/ui/Panel";
import { SectionHeading } from "../components/ui/SectionHeading";
import { useAuth } from "../hooks/useAuth";
import { useCloudSync } from "../hooks/useCloudSync";
import { loadAccountMode, saveAccountMode, type AccountMode } from "../services/accountModeService";
import type { AuthPageId, PageId } from "../types";

interface Props {
  onNavigate: (page: PageId) => void;
  onNavigateAuth: (page: AuthPageId) => void;
  onSignedOut: () => Promise<void>;
}

export function ProfilePage({ onNavigate, onNavigateAuth, onSignedOut }: Props) {
  const { user, loading, signOutUser } = useAuth();
  const { enabled, state } = useCloudSync();
  const [mode, setMode] = useState<AccountMode | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => { void loadAccountMode().then(setMode).catch(() => setMode("unset")); }, []);

  const copyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const doSignOut = async () => {
    await signOutUser();
    await saveAccountMode("unset");
    await onSignedOut();
  };

  const name = user?.displayName || user?.email || "Local profile";
  const initial = (name.trim()[0] || "P").toUpperCase();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <Panel className="overflow-hidden">
        <SectionHeading kicker="Profile" title="Your account" />
        <div className="space-y-4 px-5 py-5">
          <div className="flex flex-wrap items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center border-[3px] border-line bg-accent font-pixel text-[16px] text-ink">
              {initial}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-pixel text-[12px] uppercase tracking-[0.05em] break-words">{name}</p>
              <p className="mt-2 text-[11px] text-muted break-all">{user?.email || (mode === "local" ? "Using this device without a cloud account" : "Not signed in")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge tone={user ? "accent" : "surface"}>{user ? "Cloud account" : "Local mode"}</Badge>
                {user ? <Badge tone={enabled ? "accent" : "surface"}>{enabled ? "Sync on" : "Sync off"}</Badge> : null}
              </div>
            </div>
          </div>

          {loading ? <p className="text-[10px] text-muted">Checking session...</p> : null}

          {user ? (
            <div className="space-y-3 border-[2px] border-line bg-page p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="min-w-0">
                  <p className="font-display text-[8px] uppercase tracking-wider text-muted">Display name</p>
                  <p className="mt-1 text-[11px] break-words">{user.displayName || "?"}</p>
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[8px] uppercase tracking-wider text-muted">Email</p>
                  <p className="mt-1 text-[11px] break-all">{user.email || "?"}</p>
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[8px] uppercase tracking-wider text-muted">Provider</p>
                  <p className="mt-1 text-[11px] break-words">{user.providerIds.length ? user.providerIds.join(", ") : "Email/password"}</p>
                </div>
                <div className="min-w-0">
                  <p className="font-display text-[8px] uppercase tracking-wider text-muted">Cloud sync</p>
                  <p className="mt-1 text-[11px] break-words">{enabled ? `Enabled (${state.status})` : "Disabled"}</p>
                </div>
              </div>
              <div className="min-w-0">
                <p className="font-display text-[8px] uppercase tracking-wider text-muted">Firebase UID</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <code className="min-w-0 break-all border-[2px] border-line bg-surface-2 px-2 py-1 font-mono text-[10px]">{user.uid}</code>
                  <Button variant="quiet" onClick={() => void copyUid()}>{copied ? "Copied" : "Copy"}</Button>
                </div>
              </div>
              {state.lastSyncedAt ? <p className="text-[10px] text-muted">Last sync: {new Date(state.lastSyncedAt).toLocaleString()}</p> : null}
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => onNavigate("settings")}>Open settings</Button>
                <Button variant="quiet" onClick={() => void doSignOut()}>Sign out</Button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 border-[2px] border-line bg-page p-4">
              <p className="font-display text-[9px] uppercase tracking-wider text-muted">Device-only profile</p>
              <p className="text-[11px] leading-relaxed text-muted">
                This profile is local to this device. Your tasks stay here, but they may be lost if the app is uninstalled or its data is cleared.
              </p>
              <p className="text-[11px] leading-relaxed text-muted">
                Sign in to use the same PixelCode account and optionally sync your data.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => onNavigateAuth("welcome")}>Sign in / Create account</Button>
                <Button variant="quiet" onClick={() => onNavigate("settings")}>Open settings</Button>
              </div>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
