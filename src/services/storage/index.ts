import { MemoryStorageAdapter } from "./memoryStorage.ts";
import { TauriStoreStorageAdapter } from "./tauriStoreStorage.ts";
import type { AppStorage, StorageDiagnostics, StorageDriver } from "./types.ts";
import { STORAGE_NAMESPACE, WebViewStorageAdapter } from "./webviewStorage.ts";

const MIGRATION_MARKER_KEY = "__storage_migrated_from_webview_v1__";
const APP_KEYS = ["tasks", "projects", "preferences.theme"] as const;

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);
}

function canUseWebViewStorage(): boolean {
  if (typeof window === "undefined") return false;

  try {
    const probeKey = `${STORAGE_NAMESPACE}:__storage_probe__`;
    window.localStorage.setItem(probeKey, "1");
    window.localStorage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

function readWebViewSnapshot(storage: Storage): Array<{ key: string; value: unknown }> {
  const prefix = `${STORAGE_NAMESPACE}:`;
  const entries: Array<{ key: string; value: unknown }> = [];

  for (let index = 0; index < storage.length; index += 1) {
    const fullKey = storage.key(index);
    if (!fullKey?.startsWith(prefix)) continue;
    const key = fullKey.slice(prefix.length);
    if (!key || key === "__storage_probe__") continue;
    const raw = storage.getItem(fullKey);
    if (raw === null) continue;
    try {
      entries.push({ key, value: JSON.parse(raw) as unknown });
    } catch {
      // Skip malformed legacy entries; do not destroy them.
    }
  }

  return entries;
}

async function hasAnyAppData(storage: AppStorage): Promise<boolean> {
  for (const key of APP_KEYS) {
    const value = await storage.get(key);
    if (value !== null && value !== undefined) return true;
  }
  return false;
}

class ManagedStorage implements AppStorage {
  private active: AppStorage;
  private initPromise: Promise<void> | null = null;
  private diagnosticsState: StorageDiagnostics;

  constructor() {
    const webviewAvailable = canUseWebViewStorage();
    this.active = webviewAvailable
      ? new WebViewStorageAdapter(window.localStorage)
      : new MemoryStorageAdapter();
    this.diagnosticsState = {
      driver: this.active.driver,
      status: "uninitialized",
      migration: "not-needed",
      message: null,
    };
  }

  get driver(): StorageDriver {
    return this.active.driver;
  }

  getDiagnostics(): StorageDiagnostics {
    return { ...this.diagnosticsState };
  }

  private async ensureInitialized(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.initialize();
    }
    await this.initPromise;
  }

  private async initialize(): Promise<void> {
    const webview = canUseWebViewStorage() ? new WebViewStorageAdapter(window.localStorage) : null;

    if (!isTauriRuntime()) {
      this.active = webview ?? new MemoryStorageAdapter();
      this.diagnosticsState = {
        driver: this.active.driver,
        status: "ready",
        migration: "not-needed",
        message: webview ? null : "Persistent storage unavailable; using in-memory fallback.",
      };
      return;
    }

    try {
      const native = await TauriStoreStorageAdapter.create();
      const migration = await this.migrateFromWebView(native, webview);
      this.active = native;
      this.diagnosticsState = {
        driver: "tauri-store",
        status: "ready",
        migration: migration.migration,
        message: migration.message,
      };
    } catch (error) {
      this.active = webview ?? new MemoryStorageAdapter();
      this.diagnosticsState = {
        driver: this.active.driver,
        status: webview ? "fallback" : "error",
        migration: "skipped",
        message:
          webview
            ? `Native storage unavailable; using WebView storage fallback. ${error instanceof Error ? error.message : String(error)}`
            : `Native storage unavailable and no WebView fallback. ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  private async migrateFromWebView(
    native: AppStorage,
    webview: WebViewStorageAdapter | null,
  ): Promise<Pick<StorageDiagnostics, "migration" | "message">> {
    const marker = await native.get<boolean>(MIGRATION_MARKER_KEY);
    if (marker === true) {
      return { migration: "not-needed", message: null };
    }

    if (!webview || !canUseWebViewStorage()) {
      await native.set(MIGRATION_MARKER_KEY, true);
      return { migration: "not-needed", message: null };
    }

    const snapshot = readWebViewSnapshot(window.localStorage);
    if (snapshot.length === 0) {
      await native.set(MIGRATION_MARKER_KEY, true);
      return { migration: "not-needed", message: null };
    }

    const nativeHasData = await hasAnyAppData(native);
    if (nativeHasData) {
      await native.set(MIGRATION_MARKER_KEY, true);
      return { migration: "skipped", message: "Native storage already contained data; WebView data was preserved." };
    }

    try {
      for (const entry of snapshot) {
        await native.set(entry.key, entry.value);
      }

      for (const entry of snapshot) {
        const readBack = await native.get(entry.key);
        if (readBack === null || readBack === undefined) {
          throw new Error(`Migration verification failed for key: ${entry.key}`);
        }
      }

      await native.set(MIGRATION_MARKER_KEY, true);
      return { migration: "completed", message: `Migrated ${snapshot.length} key(s) from WebView storage.` };
    } catch (error) {
      return {
        migration: "failed",
        message: `WebView-to-native storage migration failed; original WebView data preserved. ${error instanceof Error ? error.message : String(error)}`,
      };
    }
  }

  async get<T>(key: string): Promise<T | null> {
    await this.ensureInitialized();
    return this.active.get<T>(key);
  }

  async set<T>(key: string, value: T): Promise<void> {
    await this.ensureInitialized();
    return this.active.set<T>(key, value);
  }

  async remove(key: string): Promise<void> {
    await this.ensureInitialized();
    return this.active.remove(key);
  }

  async clear(): Promise<void> {
    await this.ensureInitialized();
    return this.active.clear();
  }
}

const managedStorage = new ManagedStorage();

export const appStorage: AppStorage = managedStorage;

export function getStorageDiagnostics(): StorageDiagnostics {
  return managedStorage.getDiagnostics();
}

export { STORAGE_NAMESPACE };
export type { AppStorage, StorageDiagnostics, StorageDriver } from "./types";
