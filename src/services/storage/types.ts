export type StorageDriver = "tauri-store" | "webview-local-storage" | "memory";

export type StorageStatus = "uninitialized" | "ready" | "fallback" | "error";

/**
 * Platform-neutral storage boundary.
 *
 * Native Tauri Store is preferred when running inside Tauri. WebView local
 * storage remains an explicit fallback for browser/dev environments or when
 * native storage is unavailable.
 */
export interface AppStorage {
  readonly driver: StorageDriver;
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;
}

export interface StorageDiagnostics {
  driver: StorageDriver;
  status: StorageStatus;
  migration: "not-needed" | "completed" | "skipped" | "failed";
  message: string | null;
}
