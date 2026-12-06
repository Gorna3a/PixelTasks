import type { AppStorage } from "./types.ts";

/**
 * Safe fallback for environments where persistent WebView storage is blocked.
 * It preserves the adapter contract for the current session.
 */
export class MemoryStorageAdapter implements AppStorage {
  readonly driver = "memory" as const;
  private readonly entries = new Map<string, string>();

  async get<T>(key: string): Promise<T | null> {
    const value = this.entries.get(key);
    if (value === undefined) return null;

    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    this.entries.set(key, JSON.stringify(value));
  }

  async remove(key: string): Promise<void> {
    this.entries.delete(key);
  }

  async clear(): Promise<void> {
    this.entries.clear();
  }
}
