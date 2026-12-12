import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TASKS_CHANGED_EVENT } from "../services/taskService";
import {
  applySync,
  canSync,
  clearSyncMetaForAccountSwitch,
  loadSyncSettings,
  planSync,
  saveSyncSettings,
  syncNow,
  type SyncChoice,
  type SyncDecisionReason,
  type SyncState,
} from "../services/syncService";
import { useAuth } from "./useAuth";

interface CloudSyncContextValue {
  enabled: boolean;
  state: SyncState;
  canUseSync: boolean;
  decisionReason: SyncDecisionReason | null;
  setEnabled: (enabled: boolean) => Promise<void>;
  runSyncNow: () => Promise<void>;
  resolveDecision: (choice: SyncChoice) => Promise<void>;
  resetSyncLink: () => Promise<void>;
}

const CloudSyncContext = createContext<CloudSyncContextValue | null>(null);

const PROJECTS_CHANGED_EVENT = "pixeltasks:projects-changed";
const TAGS_CHANGED_EVENT = "pixeltasks:tags-changed";

export function CloudSyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [enabled, setEnabledState] = useState(false);
  const [decisionReason, setDecisionReason] = useState<SyncDecisionReason | null>(null);
  const [state, setState] = useState<SyncState>({
    status: "disabled",
    lastSyncedAt: null,
    lastError: null,
    pendingChanges: false,
  });
  const busyRef = useRef(false);
  const queuedRef = useRef(false);
  const enabledRef = useRef(enabled);
  const decisionRef = useRef<SyncDecisionReason | null>(null);
  const lastUidRef = useRef<string | null>(null);

  useEffect(() => { enabledRef.current = enabled; }, [enabled]);
  useEffect(() => { decisionRef.current = decisionReason; }, [decisionReason]);

  useEffect(() => {
    void (async () => {
      const s = await loadSyncSettings();
      setEnabledState(s.enabled);
      lastUidRef.current = s.lastUid;
    })().catch(() => {});
  }, []);

  const run = async (reason: "manual" | "auto") => {
    if (!enabledRef.current) {
      setState((s) => ({ ...s, status: "disabled", lastError: null, pendingChanges: false }));
      return;
    }
    if (!user) {
      setState((s) => ({ ...s, status: "idle", lastError: "Sign in to sync your data.", pendingChanges: false }));
      return;
    }
    if (!canSync()) {
      setState((s) => ({ ...s, status: "error", lastError: "Firebase is not configured for this build.", pendingChanges: false }));
      return;
    }
    if (decisionRef.current) return;
    if (busyRef.current) {
      queuedRef.current = true;
      return;
    }
    busyRef.current = true;
    setState((s) => ({ ...s, status: "syncing", lastError: null }));
    try {
      const plan = await planSync(user.uid);
      if (plan.status === "needs-decision") {
        setDecisionReason(plan.reason ?? "local-and-cloud");
        setState((s) => ({
          ...s,
          status: "needs-decision",
          lastError: null,
          lastSyncedAt: plan.lastSyncedAt,
          pendingChanges: false,
          decisionRequired: plan.reason ?? "local-and-cloud",
        }));
        return;
      }
      if (plan.status === "offline" || plan.status === "error") {
        const offline = plan.status === "offline";
        setState((s) => ({
          ...s,
          status: offline ? "offline" : "error",
          lastError: plan.error ?? null,
          lastSyncedAt: plan.lastSyncedAt,
          pendingChanges: offline,
        }));
        return;
      }
      const result = await syncNow(user.uid);
      if (result.status === "needs-decision") {
        setDecisionReason(result.decisionRequired ?? "local-and-cloud");
      } else {
        setDecisionReason(null);
      }
      setState(result);
      lastUidRef.current = user.uid;
    } catch (error) {
      setState((s) => ({
        ...s,
        status: typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "error",
        lastError: error instanceof Error ? error.message : String(error),
        pendingChanges: true,
      }));
      void reason;
    } finally {
      busyRef.current = false;
      if (queuedRef.current) {
        queuedRef.current = false;
        void run("auto");
      }
    }
  };

  useEffect(() => {
    if (!enabled) return;
    void run("auto");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, user?.uid]);

  useEffect(() => {
    if (!enabled) return;
    let timer: number | null = null;
    const schedule = () => {
      if (decisionRef.current) return;
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        void run("auto");
      }, 1500);
    };
    const onOnline = () => void run("auto");
    window.addEventListener(TASKS_CHANGED_EVENT, schedule);
    window.addEventListener(PROJECTS_CHANGED_EVENT, schedule);
    window.addEventListener(TAGS_CHANGED_EVENT, schedule);
    window.addEventListener("online", onOnline);
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener(TASKS_CHANGED_EVENT, schedule);
      window.removeEventListener(PROJECTS_CHANGED_EVENT, schedule);
      window.removeEventListener(TAGS_CHANGED_EVENT, schedule);
      window.removeEventListener("online", onOnline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, user?.uid]);

  const value = useMemo<CloudSyncContextValue>(
    () => ({
      enabled,
      state,
      canUseSync: canSync(),
      decisionReason,
      setEnabled: async (next) => {
        setEnabledState(next);
        enabledRef.current = next;
        const settings = await loadSyncSettings();
        await saveSyncSettings({ ...settings, enabled: next });
        if (!next) {
          setDecisionReason(null);
          decisionRef.current = null;
          setState({ status: "disabled", lastSyncedAt: state.lastSyncedAt, lastError: null, pendingChanges: false });
        } else {
          void run("auto");
        }
      },
      runSyncNow: async () => {
        await run("manual");
      },
      resolveDecision: async (choice) => {
        if (!user) return;
        busyRef.current = true;
        setState((s) => ({ ...s, status: "syncing", lastError: null }));
        try {
          const result = await applySync(user.uid, choice);
          setDecisionReason(null);
          decisionRef.current = null;
          setState(result);
          lastUidRef.current = user.uid;
        } catch (error) {
          setState((s) => ({
            ...s,
            status: "error",
            lastError: error instanceof Error ? error.message : String(error),
            pendingChanges: true,
          }));
        } finally {
          busyRef.current = false;
        }
      },
      resetSyncLink: async () => {
        await clearSyncMetaForAccountSwitch();
        const settings = await loadSyncSettings();
        await saveSyncSettings({ ...settings, lastUid: null, enabled: false });
        setEnabledState(false);
        enabledRef.current = false;
        setDecisionReason(null);
        decisionRef.current = null;
        setState({ status: "disabled", lastSyncedAt: null, lastError: null, pendingChanges: false });
      },
    }),
    [enabled, state, user?.uid, decisionReason],
  );

  return <CloudSyncContext.Provider value={value}>{children}</CloudSyncContext.Provider>;
}

export function useCloudSync(): CloudSyncContextValue {
  const ctx = useContext(CloudSyncContext);
  if (!ctx) throw new Error("useCloudSync must be used inside <CloudSyncProvider>");
  return ctx;
}
