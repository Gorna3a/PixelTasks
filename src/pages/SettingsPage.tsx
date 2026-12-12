import { Check, Database, Download, Laptop, RefreshCw, Smartphone } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import { useAuth } from "../hooks/useAuth";
import { useCloudSync } from "../hooks/useCloudSync";
import { saveAccountMode } from "../services/accountModeService";
import { cn } from "../lib/cn";
import { appStorage, getStorageDiagnostics } from "../services/storage";
import type { StorageDiagnostics } from "../services/storage";
import {
  getNotificationPermissionState,
  notificationRuntimeSupported,
  requestNotificationPermission,
  sendTestNotification,
  type NotificationPermissionState,
} from "../services/notificationService";
import { loadTasks, persistTasks, updateTaskInList, TASKS_CHANGED_EVENT } from "../services/taskService";
import { loadReminderState } from "../services/reminderStateService";
import { evaluateReminders } from "../services/reminderService";
import type { Task } from "../types";
import {
  ANDROID_RELEASE_CERT_SHA256,
  checkAndroidUpdate,
  checkDesktopUpdateInfo,
  cleanVersion,
  downloadAndroidApk,
  downloadAndInstallDesktopUpdate,
  formatBytes,
  getCurrentVersion,
  getExpectedAndroidPackage,
  getRuntimePlatform,
  installAndroidApk,
  openReleasePage,
  relaunchApp,
  type DesktopUpdate,
  type ReleaseInfo,
  type UpdatePlatform,
  type UpdateProgress,
  type UpdateStatus,
} from "../services/updateService";
import type { Theme } from "../types";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { PageHeader } from "../components/ui/PageHeader";
import { Panel } from "../components/ui/Panel";
import { SectionHeading } from "../components/ui/SectionHeading";

interface ThemeOption {
  value: Theme;
  label: string;
  description: string;
  background: string;
  surface: string;
  secondary: string;
  foreground: string;
  accent: string;
  orange: string;
}

const themeOptions: ThemeOption[] = [
  {
    value: "light",
    label: "Light.cfg",
    description: "Warm beige CRT with lime phosphor highlights.",
    background: "#D6CFBC",
    surface: "#EFE9D9",
    secondary: "#CFC8B5",
    foreground: "#161616",
    accent: "#A6E000",
    orange: "#FF6B1A",
  },
  {
    value: "dark",
    label: "Dark.cfg",
    description: "Deep charcoal terminal with electric lime glow.",
    background: "#0F100E",
    surface: "#1C1E1A",
    secondary: "#252822",
    foreground: "#DDE6C8",
    accent: "#BFFF00",
    orange: "#FF6B1A",
  },
];

const LAST_UPDATE_CHECK_KEY = "pixeltasks:lastUpdateCheckAt";

function formatDriver(driver: string): string {
  return driver.replace(/-/g, " ");
}

function formatDateTime(value: string | null): string {
  if (!value) return "Never";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Never";
  return date.toLocaleString();
}

function statusLabel(status: UpdateStatus, available: boolean): string {
  switch (status) {
    case "checking":
      return "Checking...";
    case "downloading":
      return "Downloading update";
    case "installing":
      return "Installing update";
    case "installed":
      return "Update installed";
    case "available":
      return "Update available";
    case "up-to-date":
      return "Up to date";
    case "error":
      return "Update check failed";
    default:
      return available ? "Update available" : "Ready";
  }
}

function notificationStatusLabel(status: NotificationPermissionState): string {
  switch (status) {
    case "granted": return "Enabled";
    case "denied": return "Blocked";
    case "default": return "Not requested";
    case "unsupported": return "Unsupported";
  }
}

export function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user, loading: authLoading, available: authAvailable, error: authError, clearError: clearAuthError, signInEmail, signUpEmail, signInGoogle, signInGithub, signOutUser } = useAuth();
  const { enabled: syncEnabled, state: syncState, canUseSync, decisionReason, setEnabled: setSyncEnabled, runSyncNow, resolveDecision, resetSyncLink } = useCloudSync();
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [reminderTasks, setReminderTasks] = useState<Task[]>([]);
  const [reminderStateMap, setReminderStateMap] = useState<Record<string, { signature: string; notifiedAt: string }>>({});
  const [reminderBusyId, setReminderBusyId] = useState<string | null>(null);
  const [storage, setStorage] = useState<StorageDiagnostics>(() => getStorageDiagnostics());
  const [currentVersion, setCurrentVersion] = useState("0.2.4");
  const [platform, setPlatform] = useState<UpdatePlatform>("unknown");
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus>("idle");
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [availableRelease, setAvailableRelease] = useState<ReleaseInfo | null>(null);
  const [desktopUpdate, setDesktopUpdate] = useState<DesktopUpdate>(null);
  const desktopUpdateRef = useRef<DesktopUpdate>(null);
  const downloadedApkPathRef = useRef<string | null>(null);
  const downloadedApkVersionRef = useRef<string | null>(null);
  const [progress, setProgress] = useState<UpdateProgress | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(() => localStorage.getItem(LAST_UPDATE_CHECK_KEY));

  const [notificationPermission, setNotificationPermission] = useState<NotificationPermissionState>("default");
  const [notificationMessage, setNotificationMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void appStorage.get("__storage_migrated_from_webview_v1__").finally(() => {
      if (!cancelled) setStorage(getStorageDiagnostics());
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [version, detectedPlatform, permission] = await Promise.all([
        getCurrentVersion(),
        getRuntimePlatform(),
        getNotificationPermissionState(),
      ]);
      if (cancelled) return;
      setCurrentVersion(version);
      setPlatform(detectedPlatform);
      setNotificationPermission(permission);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function closeDesktopUpdate(update: DesktopUpdate) {
    if (update) {
      try {
        await update.close();
      } catch {
        // ignore close errors
      }
    }
  }

  useEffect(() => {
    return () => {
      void closeDesktopUpdate(desktopUpdateRef.current);
    };
  }, []);

  async function handleRequestNotificationPermission() {
    const next = await requestNotificationPermission();
    setNotificationPermission(next);
    if (next === "granted") {
      setNotificationMessage("Notifications enabled. Task reminders will appear on this device.");
    } else if (next === "denied") {
      setNotificationMessage("Notifications are blocked. Enable them in your system/app settings.");
    } else if (next === "unsupported") {
      setNotificationMessage("Notifications are not available in this runtime.");
    } else {
      setNotificationMessage("Notification permission was not granted.");
    }
  }

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const [tasks, state] = await Promise.all([loadTasks(), loadReminderState()]);
      if (!cancelled) {
        setReminderTasks(tasks);
        setReminderStateMap(state as Record<string, { signature: string; notifiedAt: string }>);
      }
    };
    void refresh();
    const onChanged = () => { void refresh(); };
    window.addEventListener(TASKS_CHANGED_EVENT, onChanged);
    window.addEventListener("focus", onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(TASKS_CHANGED_EVENT, onChanged);
      window.removeEventListener("focus", onChanged);
    };
  }, []);

  const reminderItems = useMemo(() => {
    const now = new Date();
    const evals = evaluateReminders(reminderTasks, reminderStateMap, now);
    const byId = new Map(reminderTasks.map((t) => [t.id, t]));
    return evals
      .map((e) => ({ ...e, task: byId.get(e.task.id) ?? e.task }))
      .filter((e) => e.task.reminder && !e.task.completed)
      .sort((a, b) => a.reminderAt.getTime() - b.reminderAt.getTime());
  }, [reminderTasks, reminderStateMap]);

  type ReminderItem = (typeof reminderItems)[number];

  const upcomingReminders = reminderItems.filter((e: ReminderItem) => e.status === "upcoming" || e.status === "due");
  const completedReminders = reminderItems.filter((e: ReminderItem) => e.status === "notified");
  const overdueReminders = reminderItems.filter((e: ReminderItem) => e.status === "stale");

  async function handleDeleteReminder(task: Task) {
    if (!window.confirm(`Remove reminder for "${task.title}"?`)) return;
    setReminderBusyId(task.id);
    try {
      const all = await loadTasks();
      const next = updateTaskInList(all, task.id, { reminder: null });
      await persistTasks(next);
    } finally {
      setReminderBusyId(null);
    }
  }

  async function handleTestNotification() {
    const permission = await requestNotificationPermission();
    setNotificationPermission(permission);
    if (permission !== "granted") {
      setNotificationMessage("Enable notifications before sending a test.");
      return;
    }
    const sent = await sendTestNotification();
    setNotificationMessage(sent ? "Test notification sent." : "The notification could not be delivered.");
  }

  async function handleEmailAuth() {
    if (authBusy) return;
    setAuthBusy(true);
    clearAuthError();
    try {
      if (authMode === "signup") {
        await signUpEmail(email, password, displayName);
      } else {
        await signInEmail(email, password);
      }
      setPassword("");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSyncToggle() {
    await setSyncEnabled(!syncEnabled);
  }

  async function handleResolveSync(choice: "merge" | "keep-local" | "keep-cloud") {
    if (syncBusy) return;
    const label =
      choice === "keep-local"
        ? "Keep local data and upload it to this account?"
        : choice === "keep-cloud"
          ? "Replace local data with this account's cloud data? Local data will not be deleted from cloud, but local-only items may be replaced."
          : "Merge local and cloud data for this account?";
    if (!window.confirm(label)) return;
    setSyncBusy(true);
    try {
      await resolveDecision(choice);
    } finally {
      setSyncBusy(false);
    }
  }

  async function handleResetSyncLink() {
    if (!window.confirm("Disconnect sync link on this device? This will NOT delete local or cloud data. You can sign in and enable sync again.")) return;
    await resetSyncLink();
  }

  async function handleCheckForUpdates() {
    setUpdateStatus("checking");
    setUpdateMessage(null);
    setProgress(null);

    try {
      const previousDesktopUpdate = desktopUpdateRef.current;
      desktopUpdateRef.current = null;
      setDesktopUpdate(null);
      await closeDesktopUpdate(previousDesktopUpdate);
      const version = await getCurrentVersion();
      setCurrentVersion(version);
      const detectedPlatform = await getRuntimePlatform();
      setPlatform(detectedPlatform);

      if (detectedPlatform === "android") {
        const { release, available } = await checkAndroidUpdate(version);
        setLastCheckedAt(new Date().toISOString());
        localStorage.setItem(LAST_UPDATE_CHECK_KEY, new Date().toISOString());
        if (available) {
          setAvailableRelease(release);
          desktopUpdateRef.current = null;
          setDesktopUpdate(null);
          setUpdateStatus("available");
          setUpdateMessage(`PixelTasks ${release.version} is available.`);
        } else {
          setAvailableRelease(null);
          desktopUpdateRef.current = null;
          setDesktopUpdate(null);
          setUpdateStatus("up-to-date");
          setUpdateMessage("You have the latest stable version.");
        }
        return;
      }

      if (detectedPlatform === "windows" || detectedPlatform === "linux") {
        const update = await checkDesktopUpdateInfo();
        setLastCheckedAt(new Date().toISOString());
        localStorage.setItem(LAST_UPDATE_CHECK_KEY, new Date().toISOString());
        if (update) {
          desktopUpdateRef.current = update;
          setDesktopUpdate(update);
          setAvailableRelease({
            version: cleanVersion(update.version),
            tagName: `v${cleanVersion(update.version)}`,
            name: `PixelTasks ${cleanVersion(update.version)}`,
            notes: update.body ?? "",
            publishedAt: update.date ?? null,
            htmlUrl: `https://github.com/Gorna3a/PixelTasks/releases/tag/v${cleanVersion(update.version)}`,
            assetName: null,
            assetUrl: null,
            assetSize: null,
          });
          setUpdateStatus("available");
          setUpdateMessage(`PixelTasks ${cleanVersion(update.version)} is available.`);
        } else {
          desktopUpdateRef.current = null;
          setDesktopUpdate(null);
          setAvailableRelease(null);
          setUpdateStatus("up-to-date");
          setUpdateMessage("You have the latest stable version.");
        }
        return;
      }

      setUpdateStatus("error");
      setUpdateMessage(
        detectedPlatform === "web"
          ? "Updates can only be checked from an installed PixelTasks app."
          : "Update checks are not available on this platform yet.",
      );
    } catch (error) {
      setUpdateStatus("error");
      setUpdateMessage(error instanceof Error ? error.message : String(error));
    }
  }

  async function handleInstallUpdate() {
    if (!availableRelease) return;
    setUpdateMessage(null);
    setProgress(null);

    try {
      if (platform === "android") {
        if (!availableRelease.assetUrl) {
          throw new Error("No Android APK asset was found for this release.");
        }
        setUpdateStatus("downloading");
        let apkPath = downloadedApkPathRef.current;
        const sameVersion = downloadedApkVersionRef.current === availableRelease.version;
        if (!apkPath || !sameVersion) {
          apkPath = await downloadAndroidApk(availableRelease, (p) => setProgress(p));
          downloadedApkPathRef.current = apkPath;
          downloadedApkVersionRef.current = availableRelease.version;
        } else {
          // Reuse verified APK already downloaded in this session.
          setProgress(null);
        }
        setUpdateStatus("installing");
        setUpdateMessage("APK downloaded and verified. Checking install permission...");
        const installResult = await installAndroidApk(apkPath);
        if (installResult === "permission_required") {
          setUpdateStatus("available");
          setUpdateMessage(
            "PixelTasks needs permission to install updates. Android opened this app's install settings. Enable \"Allow from this source\", return to PixelTasks, then tap Update again.",
          );
          return;
        }
        if (installResult === "permission_required_no_settings") {
          setUpdateStatus("error");
          setUpdateMessage(
            "PixelTasks needs permission to install updates, but Android settings could not be opened automatically. Open system settings > Apps > PixelTasks > Install unknown apps, enable it, then tap Update again.",
          );
          return;
        }
        setUpdateStatus("installed");
        setUpdateMessage(
          "Installer launched. Confirm the Android prompt to finish updating. PixelTasks may close during installation ? this is normal.",
        );
        return;
      }

      if ((platform === "windows" || platform === "linux") && desktopUpdate) {
        setUpdateStatus("downloading");
        await downloadAndInstallDesktopUpdate(desktopUpdate, (p) => setProgress(p));
        setUpdateStatus("installed");
        setUpdateMessage("Update installed. Restarting PixelTasks...");
        await relaunchApp();
        return;
      }

      throw new Error("No update action is available for this platform.");
    } catch (error) {
      setUpdateStatus("error");
      setUpdateMessage(error instanceof Error ? error.message : String(error));
    }
  }

  const canCheck =
    updateStatus !== "checking" && updateStatus !== "downloading" && updateStatus !== "installing";
  const canInstall = updateStatus === "available" && !!availableRelease;

  return (
    <div>
      <PageHeader
        eyebrow="System // configuration"
        title="Settings"
        description="Choose your phosphor theme, inspect local storage, and check for PixelTasks updates."
        action={<Badge tone="accent">Local-only</Badge>}
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)] xl:items-start">
        <Panel className="min-w-0 overflow-hidden xl:col-span-2">
          <SectionHeading kicker="Account" title="PixelCode account" action={<span className="pixel-status-led" aria-hidden="true" />} />
          <div className="space-y-4 px-4 py-4">
            {!authAvailable ? (
              <p className="text-[10px] leading-relaxed text-muted">Firebase is not configured for this build. Local tasks still work normally.</p>
            ) : authLoading ? (
              <p className="text-[10px] leading-relaxed text-muted">Checking sign-in session...</p>
            ) : user ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-[9px] uppercase tracking-wider text-muted">Signed in</p>
                    <p className="mt-1 break-all font-pixel text-[11px] uppercase tracking-[0.05em]">{user.displayName || user.email || user.uid}</p>
                    <p className="mt-2 break-all text-[10px] leading-relaxed text-muted">{user.email || "No email"}</p>
                    <p className="mt-1 break-all font-mono text-[9px] text-muted">UID: {user.uid}</p>
                  </div>
                  <Button variant="quiet" onClick={() => { void (async () => { await signOutUser(); await saveAccountMode("unset"); window.location.hash = "#/welcome"; })(); }}>Sign out</Button>
                </div>

                <div className="border-[2px] border-line bg-surface-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-[9px] uppercase tracking-wider text-muted">Synchronize my data</p>
                      <p className="mt-1 text-[10px] leading-relaxed text-muted">When off, PixelTasks stays local-only. When on, tasks/projects/tags sync to your Firebase account.</p>
                    </div>
                    <Button variant={syncEnabled ? "primary" : "secondary"} onClick={() => void handleSyncToggle()} disabled={!canUseSync}>
                      {syncEnabled ? "Sync on" : "Sync off"}
                    </Button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button variant="quiet" onClick={() => void runSyncNow()} disabled={!syncEnabled || !canUseSync}>
                      Sync now
                    </Button>
                    <Badge tone={syncState.status === "error" ? "orange" : syncState.status === "synced" ? "accent" : "surface"}>
                      {syncState.status}
                    </Badge>
                    {syncState.lastSyncedAt ? <span className="text-[10px] text-muted">Last sync: {new Date(syncState.lastSyncedAt).toLocaleString()}</span> : null}
                  </div>
                  {syncState.status === "needs-decision" ? (
                    <div className="mt-3 border-[2px] border-line bg-page p-3">
                      <p className="font-display text-[8px] uppercase tracking-wider text-orange">Sync decision required</p>
                      <p className="mt-2 text-[10px] leading-relaxed text-muted">
                        {decisionReason === "account-switch"
                          ? "A different account was used on this device before. Choose how to handle local data before syncing to avoid mixing accounts."
                          : decisionReason === "local-has-data"
                            ? "This account has no cloud data yet. Upload local data to the cloud?"
                            : decisionReason === "cloud-has-data"
                              ? "Cloud data exists for this account. Download it to this device?"
                              : "Both local data and cloud data exist. Choose how to continue. Nothing is deleted silently."}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button variant="primary" onClick={() => void handleResolveSync("merge")} disabled={syncBusy}>Merge</Button>
                        <Button variant="secondary" onClick={() => void handleResolveSync("keep-local")} disabled={syncBusy}>Keep local</Button>
                        <Button variant="quiet" onClick={() => void handleResolveSync("keep-cloud")} disabled={syncBusy}>Keep cloud</Button>
                      </div>
                    </div>
                  ) : null}
                  {syncState.lastError ? <p className="mt-2 text-[10px] leading-relaxed text-orange">{syncState.lastError}</p> : null}
                  {!syncEnabled ? <p className="mt-2 text-[10px] leading-relaxed text-muted">Cloud data is not deleted when sync is turned off.</p> : null}
                  <div className="mt-2">
                    <Button variant="quiet" onClick={() => void handleResetSyncLink()} disabled={syncBusy}>Reset sync link (this device)</Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[10px] leading-relaxed text-muted">Sign in with the same PixelCode account. You can keep using PixelTasks locally without signing in.</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant={authMode === "signin" ? "primary" : "quiet"} onClick={() => setAuthMode("signin")}>Sign in</Button>
                  <Button variant={authMode === "signup" ? "primary" : "quiet"} onClick={() => setAuthMode("signup")}>Create account</Button>
                </div>
                {authMode === "signup" ? (
                  <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Display name" className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px]" />
                ) : null}
                <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px]" />
                <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" type="password" className="w-full border-[3px] border-line bg-page px-3 py-2 font-mono text-[11px]" />
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => void handleEmailAuth()} disabled={authBusy || !email || !password}>{authBusy ? "Please wait..." : authMode === "signup" ? "Create account" : "Sign in"}</Button>
                  <Button variant="secondary" onClick={() => void signInGoogle()} disabled={authBusy}>Google</Button>
                  <Button variant="secondary" onClick={() => void signInGithub()} disabled={authBusy}>GitHub</Button>
                </div>
                {authError ? <p className="text-[10px] leading-relaxed text-orange">{authError}</p> : null}
                <p className="text-[10px] leading-relaxed text-muted">Google/GitHub sign-in uses the same Firebase providers as PixelCode. In installed Tauri runtimes, OAuth popup/redirect can be limited by webview/provider configuration; email/password is the reliable fallback. If OAuth fails, use email/password and configure a Tauri deep-link OAuth flow in Firebase Console.</p>
              </div>
            )}
          </div>
        </Panel>
        <Panel className="min-w-0 overflow-hidden">
          <SectionHeading kicker="Display" title="Appearance" />
          <div className="p-4 sm:p-5">
            <p className="text-[12px] leading-relaxed text-muted">
              Both themes use the PixelCode palette. Your choice is saved through the
              local storage service, not a remote account.
            </p>

            <div
              role="group"
              aria-label="Colour theme"
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              {themeOptions.map((option) => {
                const isActive = theme === option.value;

                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setTheme(option.value)}
                    className={cn(
                      "border-[3px] p-3 text-left transition-transform duration-100",
                      isActive
                        ? "border-line bg-page shadow-pixel-sm"
                        : "border-line/40 bg-surface hover:border-line hover:bg-surface-2",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-[10px] uppercase tracking-[0.06em]">
                        {option.label}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "flex h-5 w-5 items-center justify-center border-2 border-line",
                          isActive ? "bg-accent text-ink" : "bg-surface",
                        )}
                      >
                        {isActive ? <Check size={12} strokeWidth={3} /> : null}
                      </span>
                    </div>

                    <div
                      aria-hidden="true"
                      className="mt-3 border-[3px] p-2"
                      style={{
                        backgroundColor: option.background,
                        borderColor: option.foreground,
                      }}
                    >
                      <div
                        className="border-[2px] p-2"
                        style={{
                          backgroundColor: option.surface,
                          borderColor: option.foreground,
                        }}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="h-2 w-4" style={{ backgroundColor: option.accent }} />
                          <span className="h-2 w-2" style={{ backgroundColor: option.orange }} />
                          <span className="ml-auto h-2 w-6" style={{ backgroundColor: option.secondary }} />
                        </div>
                        <div className="mt-2 h-1.5 w-3/4" style={{ backgroundColor: option.foreground }} />
                        <div className="mt-1.5 h-1.5 w-1/2" style={{ backgroundColor: option.secondary }} />
                      </div>
                    </div>

                    <p className="mt-3 text-[10px] leading-relaxed text-muted">{option.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted">
            Theme preference // persisted locally
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel className="min-w-0 overflow-hidden">
            <SectionHeading kicker="Alerts" title="Notifications" action={<Bell size={14} className="text-muted" aria-hidden="true" />} />
            <div className="space-y-3 px-4 py-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-[9px] uppercase tracking-wider text-muted">Permission</p>
                  <p className="mt-1 font-pixel text-[12px] uppercase tracking-[0.06em]">{notificationStatusLabel(notificationPermission)}</p>
                </div>
                <Badge tone={notificationPermission === "granted" ? "accent" : notificationPermission === "denied" ? "orange" : "surface"}>
                  {notificationPermission === "granted" ? "Ready" : "Action"}
                </Badge>
              </div>
              <p className="text-[10px] leading-relaxed text-muted">
                PixelTasks uses local notifications for task reminders. Reminders are scheduled while the app is installed and fire when the app is running or the next time it opens (missed reminders within 24 hours).
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => void handleRequestNotificationPermission()} disabled={!notificationRuntimeSupported()}>
                  Enable notifications
                </Button>
                <Button variant="quiet" onClick={() => void handleTestNotification()} disabled={!notificationRuntimeSupported()}>
                  Send test
                </Button>
              </div>
              {notificationMessage ? (
                <p className="border-[2px] border-line bg-surface-2 px-2 py-2 text-[10px] leading-relaxed text-muted">
                  {notificationMessage}
                </p>
              ) : null}
            </div>
          </Panel>

          <Panel className="min-w-0 overflow-hidden">
            <SectionHeading kicker="Reminders" title="Reminder center" action={<span className="pixel-status-led" aria-hidden="true" />} />
            <div className="space-y-3 px-4 py-4">
              <p className="text-[10px] leading-relaxed text-muted">
                Local reminder status for tasks with due dates. Background delivery is limited to when PixelTasks is running or reopened (missed reminders within 24 hours).
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                <div className="border-[2px] border-line bg-surface-2 p-2">
                  <p className="font-display text-[8px] uppercase tracking-wider text-muted">Upcoming</p>
                  <p className="mt-1 font-pixel text-[12px]">{upcomingReminders.length}</p>
                </div>
                <div className="border-[2px] border-line bg-surface-2 p-2">
                  <p className="font-display text-[8px] uppercase tracking-wider text-muted">Overdue</p>
                  <p className="mt-1 font-pixel text-[12px]">{overdueReminders.length}</p>
                </div>
                <div className="border-[2px] border-line bg-surface-2 p-2">
                  <p className="font-display text-[8px] uppercase tracking-wider text-muted">Notified</p>
                  <p className="mt-1 font-pixel text-[12px]">{completedReminders.length}</p>
                </div>
              </div>

              {reminderItems.length === 0 ? (
                <p className="border-[2px] border-line bg-surface-2 px-2 py-3 text-[10px] leading-relaxed text-muted">
                  No active reminders. Add a reminder to a due-date task from the task editor.
                </p>
              ) : (
                <div className="space-y-2">
                  {reminderItems.slice(0, 12).map((item: ReminderItem) => (
                    <div key={item.task.id} className="border-[2px] border-line bg-page p-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="break-words font-display text-[9px] uppercase tracking-wider">{item.task.title}</p>
                          <p className="mt-1 text-[10px] text-muted">
                            {item.reminderAt.toLocaleString()} {item.status === "stale" ? "? overdue (missed window)" : item.status === "notified" ? "? notified" : item.status === "due" ? "? due now" : "? upcoming"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button variant="quiet" onClick={() => void handleDeleteReminder(item.task)} disabled={reminderBusyId === item.task.id}>Remove</Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[10px] leading-relaxed text-muted">To edit reminder date/time, open the task in Tasks and adjust its reminder settings.</p>
            </div>
          </Panel>

          <Panel className="min-w-0 overflow-hidden">
            <SectionHeading kicker="Software" title="Updates" action={<span className="pixel-status-led" aria-hidden="true" />} />
            <div className="space-y-3 px-4 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-[9px] uppercase tracking-wider text-muted">Current version</p>
                  <p className="mt-1 font-pixel text-[12px] uppercase tracking-[0.06em]">v{currentVersion}</p>
                </div>
                <Badge tone={updateStatus === "error" ? "orange" : updateStatus === "available" ? "accent" : "surface"}>
                  {statusLabel(updateStatus, !!availableRelease)}
                </Badge>
              </div>

              <p className="text-[10px] leading-relaxed text-muted">
                Checks the latest stable GitHub release for PixelTasks. Android updates download the signed APK and open the system installer.
              </p>

              <div className="flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => void handleCheckForUpdates()} disabled={!canCheck}>
                  <RefreshCw size={12} className={cn(updateStatus === "checking" && "animate-spin")} aria-hidden="true" />
                  {updateStatus === "checking" ? "Checking..." : "Check for updates"}
                </Button>
                {canInstall ? (
                  <Button variant="secondary" onClick={() => void handleInstallUpdate()}>
                    <Download size={12} aria-hidden="true" />
                    Update
                  </Button>
                ) : null}
                {availableRelease?.htmlUrl ? (
                  <Button variant="quiet" onClick={() => void openReleasePage(availableRelease.htmlUrl)}>
                    Release page
                  </Button>
                ) : null}
              </div>

              {progress && (updateStatus === "downloading" || updateStatus === "installing" || updateStatus === "installed") ? (
                <div className="min-w-0 border-[2px] border-line bg-surface-2 p-2">
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 font-display text-[8px] uppercase tracking-[0.08em] text-muted">
                    <span className="min-w-0">Download progress</span>
                    <span className="min-w-0 max-w-full break-all text-right">
                      {formatBytes(progress.downloaded)}
                      {progress.total > 0 ? ` / ${formatBytes(progress.total)}` : ""}
                      {progress.total > 0 ? ` (${Math.min(100, Math.round((progress.downloaded / progress.total) * 100))}%)` : ""}
                    </span>
                  </div>
                  <div className="mt-2 h-3 border-[2px] border-line bg-page p-[2px]">
                    <div
                      className="h-full bg-accent transition-[width] duration-150"
                      style={{ width: `${progress.total > 0 ? Math.min(100, (progress.downloaded / progress.total) * 100) : 0}%` }}
                    />
                  </div>
                </div>
              ) : null}

              {updateMessage ? (
                <p className="border-[2px] border-line bg-surface-2 px-2 py-2 text-[10px] leading-relaxed text-muted">
                  {updateMessage}
                </p>
              ) : null}

              {availableRelease ? (
                <div className="min-w-0 border-[2px] border-line bg-page p-3">
                  <p className="font-display text-[9px] uppercase tracking-wider text-muted">New version</p>
                  <p className="mt-1 break-words font-pixel text-[11px] uppercase tracking-[0.05em]">v{availableRelease.version}</p>
                  {availableRelease.assetName ? (
                    <p className="mt-2 break-all text-[10px] leading-relaxed text-muted">Asset: {availableRelease.assetName}</p>
                  ) : null}
                  {availableRelease.notes ? (
                    <div className="mt-2 border-t-2 border-line/30 pt-2">
                      <p className="font-display text-[8px] uppercase tracking-wider text-muted">Release notes</p>
                      <pre className="mt-2 max-w-full overflow-x-auto whitespace-pre-wrap break-words font-mono text-[10px] leading-relaxed text-muted">
                        {availableRelease.notes}
                      </pre>
                    </div>
                  ) : (
                    <p className="mt-2 text-[10px] leading-relaxed text-muted">No release notes provided.</p>
                  )}
                </div>
              ) : null}

              <dl className="border-t-[2px] border-line/30 pt-2 text-[10px]">
                <div className="flex flex-wrap items-center justify-between gap-3 py-1">
                  <dt className="font-display text-[8px] uppercase tracking-wider text-muted">Last checked</dt>
                  <dd className="min-w-0 break-words text-right text-muted">{formatDateTime(lastCheckedAt)}</dd>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 py-1">
                  <dt className="font-display text-[8px] uppercase tracking-wider text-muted">Platform</dt>
                  <dd className="min-w-0 break-words text-right uppercase text-muted">{platform}</dd>
                </div>
              </dl>

              {platform === "android" ? (
                <p className="min-w-0 break-words text-[9px] leading-relaxed text-muted">
                  Android note: the downloaded APK is signed for {getExpectedAndroidPackage()}. Android may ask you to allow installs from this app. The update must be signed with the same release certificate as the installed app (SHA-256 prefix: {ANDROID_RELEASE_CERT_SHA256.slice(0, 16)}...).
                </p>
              ) : null}
            </div>
          </Panel>

          <Panel className="min-w-0 overflow-hidden">
            <SectionHeading
              kicker="Data layer"
              title="Storage"
              action={<span className="pixel-status-led" aria-hidden="true" />}
            />
            <dl>
              <div className="flex items-center justify-between gap-4 border-t-[3px] border-line px-4 py-3 first:border-t-0">
                <dt className="font-display text-[9px] uppercase tracking-wider text-muted">Adapter</dt>
                <dd className="flex items-center gap-2 text-right font-display text-[9px] uppercase tracking-wide">
                  <Database size={13} aria-hidden="true" />
                  {formatDriver(storage.driver)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t-[3px] border-line px-4 py-3">
                <dt className="font-display text-[9px] uppercase tracking-wider text-muted">Status</dt>
                <dd className="font-display text-[9px] uppercase tracking-wide">{storage.status}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t-[3px] border-line px-4 py-3">
                <dt className="font-display text-[9px] uppercase tracking-wider text-muted">Migration</dt>
                <dd className="font-display text-[9px] uppercase tracking-wide">{storage.migration}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 border-t-[3px] border-line px-4 py-3">
                <dt className="font-display text-[9px] uppercase tracking-wider text-muted">Namespace</dt>
                <dd className="font-mono text-[10px] uppercase">pixeltasks</dd>
              </div>
              <div className="border-t-[3px] border-line px-4 py-3">
                <p className="text-[10px] leading-relaxed text-muted">
                  Tauri Store is preferred inside native builds. Browser/dev mode falls back to WebView local storage.
                  Existing WebView data is migrated into native storage when available and kept intact until migration succeeds.
                </p>
                {storage.message ? (
                  <p className="mt-2 border-[2px] border-line bg-surface-2 px-2 py-2 text-[10px] leading-relaxed text-muted">
                    {storage.message}
                  </p>
                ) : null}
              </div>
            </dl>
          </Panel>

          <Panel className="min-w-0 overflow-hidden">
            <SectionHeading kicker="Platforms" title="Targets" showLed={false} />
            <ul>
              <li className="flex items-center gap-3 border-t-[3px] border-line px-4 py-3">
                <Laptop size={17} aria-hidden="true" className="text-muted" />
                <div>
                  <p className="font-display text-[10px] uppercase tracking-wide">Windows / Linux</p>
                  <p className="mt-0.5 text-[9px] text-muted">Desktop shell with sidebar navigation</p>
                </div>
              </li>
              <li className="flex items-center gap-3 border-t-[3px] border-line px-4 py-3">
                <Smartphone size={17} aria-hidden="true" className="text-muted" />
                <div>
                  <p className="font-display text-[10px] uppercase tracking-wide">Android</p>
                  <p className="mt-0.5 text-[9px] text-muted">Compact top bar and bottom navigation</p>
                </div>
              </li>
            </ul>
            <div className="border-t-[3px] border-line bg-surface-2 px-4 py-2.5 font-display text-[8px] uppercase tracking-[0.08em] text-muted">
              One React frontend // three targets
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}

