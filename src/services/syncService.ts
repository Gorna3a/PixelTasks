import type { Firestore } from "firebase/firestore";
import { getFirebaseDb, isFirebaseConfigured } from "./firebase/app.ts";
import { appStorage } from "./storage/index.ts";
import { loadTasks, persistTasks } from "./taskService";
import { loadProjects, persistProjects } from "./projectService";
import { loadTags, persistTags } from "./tagService";
import type { Project, Tag, Task } from "../types";
import { hasMeaningfulLocalData, mergeById, uniq, decideSyncPlan } from "./syncMerge";

export type SyncStatus = "disabled" | "idle" | "syncing" | "synced" | "offline" | "error" | "needs-decision";

export interface SyncSettings {
  enabled: boolean;
  lastUid: string | null;
}

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
  pendingChanges: boolean;
  decisionRequired?: SyncDecisionReason | null;
}

export type SyncDecisionReason = "local-and-cloud" | "account-switch" | "cloud-has-data" | "local-has-data";
export type SyncChoice = "merge" | "keep-local" | "keep-cloud";

const SYNC_SETTINGS_KEY = "sync.settings";
const SYNC_META_KEY = "sync.meta";

interface SyncMeta {
  lastSyncedAt: string | null;
  deletedTaskIds: string[];
  deletedProjectIds: string[];
  deletedTagIds: string[];
  knownTaskIds: string[];
  knownProjectIds: string[];
  knownTagIds: string[];
  lastUid: string | null;
}

interface CloudState {
  schemaVersion: 1;
  updatedAt?: unknown;
  tasks: Task[];
  projects: Project[];
  tags: Tag[];
  deletedTaskIds: string[];
  deletedProjectIds: string[];
  deletedTagIds: string[];
}

const defaultMeta: SyncMeta = {
  lastSyncedAt: null,
  deletedTaskIds: [],
  deletedProjectIds: [],
  deletedTagIds: [],
  knownTaskIds: [],
  knownProjectIds: [],
  knownTagIds: [],
  lastUid: null,
};

export async function loadSyncSettings(): Promise<SyncSettings> {
  const stored = await appStorage.get<SyncSettings>(SYNC_SETTINGS_KEY);
  return {
    enabled: stored?.enabled === true,
    lastUid: typeof stored?.lastUid === "string" ? stored.lastUid : null,
  };
}

export async function saveSyncSettings(settings: SyncSettings): Promise<void> {
  await appStorage.set(SYNC_SETTINGS_KEY, settings);
}

async function loadMeta(): Promise<SyncMeta> {
  const stored = await appStorage.get<SyncMeta>(SYNC_META_KEY);
  if (!stored || typeof stored !== "object") return { ...defaultMeta };
  const asIds = (v: unknown) => Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  return {
    lastSyncedAt: typeof stored.lastSyncedAt === "string" ? stored.lastSyncedAt : null,
    deletedTaskIds: asIds((stored as any).deletedTaskIds),
    deletedProjectIds: asIds((stored as any).deletedProjectIds),
    deletedTagIds: asIds((stored as any).deletedTagIds),
    knownTaskIds: asIds((stored as any).knownTaskIds),
    knownProjectIds: asIds((stored as any).knownProjectIds),
    knownTagIds: asIds((stored as any).knownTagIds),
    lastUid: typeof (stored as any).lastUid === "string" ? (stored as any).lastUid : null,
  };
}

async function saveMeta(meta: SyncMeta): Promise<void> {
  await appStorage.set(SYNC_META_KEY, meta);
}




export function canSync(): boolean {
  return isFirebaseConfigured;
}

async function stateDoc(uid: string) {
  const db = await getFirebaseDb();
  if (!db) throw new Error("Firebase is not configured.");
  const { doc } = await import("firebase/firestore");
  return doc(db as Firestore, "users", uid, "pixelTasks", "appState");
}

async function readCloud(uid: string): Promise<CloudState | null> {
  const ref = await stateDoc(uid);
  const { getDoc } = await import("firebase/firestore");
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  const data = snap.data() as Partial<CloudState>;
  return {
    schemaVersion: 1,
    updatedAt: data.updatedAt,
    tasks: Array.isArray(data.tasks) ? (data.tasks as Task[]) : [],
    projects: Array.isArray(data.projects) ? (data.projects as Project[]) : [],
    tags: Array.isArray(data.tags) ? (data.tags as Tag[]) : [],
    deletedTaskIds: Array.isArray(data.deletedTaskIds) ? data.deletedTaskIds.filter((v): v is string => typeof v === "string") : [],
    deletedProjectIds: Array.isArray(data.deletedProjectIds) ? data.deletedProjectIds.filter((v): v is string => typeof v === "string") : [],
    deletedTagIds: Array.isArray(data.deletedTagIds) ? data.deletedTagIds.filter((v): v is string => typeof v === "string") : [],
  };
}

export interface SyncPlan {
  status: "ready" | "needs-decision" | "offline" | "error";
  reason?: SyncDecisionReason;
  localHasData: boolean;
  cloudHasData: boolean;
  lastSyncedAt: string | null;
  error?: string;
}


export async function planSync(uid: string): Promise<SyncPlan> {
  if (!isFirebaseConfigured) return { status: "error", localHasData: false, cloudHasData: false, lastSyncedAt: null, error: "Firebase is not configured." };
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const meta = await loadMeta();
    return { status: "offline", localHasData: false, cloudHasData: false, lastSyncedAt: meta.lastSyncedAt, error: "You are offline." };
  }
  const [meta, localTasks, localProjects, localTags, remote] = await Promise.all([
    loadMeta(),
    loadTasks(),
    loadProjects(),
    loadTags(),
    readCloud(uid),
  ]);
  const localHasData = hasMeaningfulLocalData(localTasks, localProjects, localTags);
  const cloudHasData = !!remote && hasMeaningfulLocalData(remote.tasks, remote.projects, remote.tags);

  const decision = decideSyncPlan({
    sameAccount: meta.lastUid === uid,
    hasPreviousSync: Boolean(meta.lastSyncedAt),
    localHasData,
    cloudHasData,
  });
  return { ...decision, localHasData, cloudHasData, lastSyncedAt: meta.lastSyncedAt };
}

export async function applySync(uid: string, choice: SyncChoice | "auto"): Promise<SyncState> {
  if (!isFirebaseConfigured) {
    return { status: "error", lastSyncedAt: null, lastError: "Firebase is not configured.", pendingChanges: false };
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const meta = await loadMeta();
    return { status: "offline", lastSyncedAt: meta.lastSyncedAt, lastError: null, pendingChanges: true };
  }

  const meta = await loadMeta();
  const [localTasks, localProjects, localTags, remote] = await Promise.all([
    loadTasks(),
    loadProjects(),
    loadTags(),
    readCloud(uid),
  ]);

  const remoteTasks = remote?.tasks ?? [];
  const remoteProjects = remote?.projects ?? [];
  const remoteTags = remote?.tags ?? [];

  // Account switch safety: never reuse tombstones/known ids from another account.
  const sameAccount = meta.lastUid === uid;
  const baseDeletedTaskIds = sameAccount ? meta.deletedTaskIds : [];
  const baseDeletedProjectIds = sameAccount ? meta.deletedProjectIds : [];
  const baseDeletedTagIds = sameAccount ? meta.deletedTagIds : [];
  const baseKnownTaskIds = sameAccount ? meta.knownTaskIds : [];
  const baseKnownProjectIds = sameAccount ? meta.knownProjectIds : [];
  const baseKnownTagIds = sameAccount ? meta.knownTagIds : [];

  const localTaskIds = new Set(localTasks.map((t) => t.id));
  const localProjectIds = new Set(localProjects.map((p) => p.id));
  const localTagIds = new Set(localTags.map((t) => t.id));

  const deletedTaskIds = uniq([
    ...baseDeletedTaskIds,
    ...(remote?.deletedTaskIds ?? []),
    ...baseKnownTaskIds.filter((id) => !localTaskIds.has(id)),
  ]);
  const deletedProjectIds = uniq([
    ...baseDeletedProjectIds,
    ...(remote?.deletedProjectIds ?? []),
    ...baseKnownProjectIds.filter((id) => !localProjectIds.has(id)),
  ]);
  const deletedTagIds = uniq([
    ...baseDeletedTagIds,
    ...(remote?.deletedTagIds ?? []),
    ...baseKnownTagIds.filter((id) => !localTagIds.has(id)),
  ]);

  let mergedTasks: Task[];
  let mergedProjects: Project[];
  let mergedTags: Tag[];

  if (choice === "keep-local") {
    mergedTasks = localTasks;
    mergedProjects = localProjects;
    mergedTags = localTags;
  } else if (choice === "keep-cloud") {
    mergedTasks = remoteTasks;
    mergedProjects = remoteProjects;
    mergedTags = remoteTags;
  } else {
    // merge/auto: safe merge by id + updatedAt with tombstones
    const deletedTaskSet = new Set(deletedTaskIds);
    const deletedProjectSet = new Set(deletedProjectIds);
    const deletedTagSet = new Set(deletedTagIds);
    mergedTasks = mergeById(localTasks, remoteTasks, deletedTaskSet);
    mergedProjects = mergeById(localProjects, remoteProjects, deletedProjectSet);
    mergedTags = mergeById(localTags, remoteTags, deletedTagSet);
  }

  await Promise.all([persistTasks(mergedTasks), persistProjects(mergedProjects), persistTags(mergedTags)]);

  const payload: CloudState = {
    schemaVersion: 1,
    updatedAt: null,
    tasks: mergedTasks,
    projects: mergedProjects,
    tags: mergedTags,
    deletedTaskIds: choice === "keep-cloud" ? (remote?.deletedTaskIds ?? []) : deletedTaskIds,
    deletedProjectIds: choice === "keep-cloud" ? (remote?.deletedProjectIds ?? []) : deletedProjectIds,
    deletedTagIds: choice === "keep-cloud" ? (remote?.deletedTagIds ?? []) : deletedTagIds,
  };

  const { setDoc, serverTimestamp } = await import("firebase/firestore");
  const ref = await stateDoc(uid);
  // replace updatedAt with serverTimestamp at write time
  await setDoc(ref, { ...payload, updatedAt: serverTimestamp() }, { merge: true });

  const nextMeta: SyncMeta = {
    lastSyncedAt: new Date().toISOString(),
    deletedTaskIds: payload.deletedTaskIds,
    deletedProjectIds: payload.deletedProjectIds,
    deletedTagIds: payload.deletedTagIds,
    knownTaskIds: uniq(mergedTasks.map((t) => t.id)),
    knownProjectIds: uniq(mergedProjects.map((p) => p.id)),
    knownTagIds: uniq(mergedTags.map((t) => t.id)),
    lastUid: uid,
  };
  await saveMeta(nextMeta);

  const settings = await loadSyncSettings();
  await saveSyncSettings({ ...settings, lastUid: uid });

  return { status: "synced", lastSyncedAt: nextMeta.lastSyncedAt, lastError: null, pendingChanges: false };
}

export async function syncNow(uid: string): Promise<SyncState> {
  const plan = await planSync(uid);
  if (plan.status === "offline") {
    return { status: "offline", lastSyncedAt: plan.lastSyncedAt, lastError: null, pendingChanges: true };
  }
  if (plan.status === "error") {
    return { status: "error", lastSyncedAt: plan.lastSyncedAt, lastError: plan.error ?? "Sync failed.", pendingChanges: false };
  }
  if (plan.status === "needs-decision") {
    return {
      status: "needs-decision",
      lastSyncedAt: plan.lastSyncedAt,
      lastError: null,
      pendingChanges: false,
      decisionRequired: plan.reason ?? "local-and-cloud",
    };
  }
  return applySync(uid, "auto");
}

export async function clearSyncMetaForAccountSwitch(): Promise<void> {
  // Keep local data intact. Only clear sync bookkeeping so a new account can't inherit tombstones.
  await saveMeta({ ...defaultMeta });
}
