import type { AppStorage } from "./types.ts";

export const STORAGE_NAMESPACE = "pixeltasks";

/**
 * The only module that talks to WebView storage directly. All app data access
 * goes through AppStorage so the adapter can be swapped for a native one later.
 */
export class WebViewStorageAdapter implements AppStorage {
  readonly driver = "webview-local-storage" as const;
  private readonly storage: Storage;
  private readonly namespace: string;

  constructor(storage: Storage, namespace: string = STORAGE_NAMESPACE) {
    this.storage = storage;
    this.namespace = namespace;
  }

  private scopedKey(key: string): string {
    return `${this.namespace}:${key}`;
  }

  async get<T>(key: string): Promise<T | null> {
    const value = this.storage.getItem(this.scopedKey(key));
    if (value === null) return null;

    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    this.storage.setItem(this.scopedKey(key), JSON.stringify(value));
  }

  async remove(key: string): Promise<void> {
    this.storage.removeItem(this.scopedKey(key));
  }

  async clear(): Promise<void> {
    const prefix = `${this.namespace}:`;
    const keysToRemove: string[] = [];

    for (let index = 0; index < this.storage.length; index += 1) {
      const key = this.storage.key(index);
      if (key?.startsWith(prefix)) keysToRemove.push(key);
    }

    keysToRemove.forEach((key) => this.storage.removeItem(key));
  }
}
