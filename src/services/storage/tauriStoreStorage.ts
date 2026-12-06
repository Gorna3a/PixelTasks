import type { AppStorage } from "./types.ts";

type TauriStore = {
  get<T>(key: string): Promise<T | undefined | null>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<boolean>;
  clear(): Promise<void>;
  save(): Promise<void>;
};

export class TauriStoreStorageAdapter implements AppStorage {
  readonly driver = "tauri-store" as const;
  private readonly store: TauriStore;

  constructor(store: TauriStore) {
    this.store = store;
  }

  static async create(fileName = "pixeltasks.store.json"): Promise<TauriStoreStorageAdapter> {
    const mod = await import("@tauri-apps/plugin-store");
    const store = (await mod.Store.load(fileName)) as unknown as TauriStore;
    return new TauriStoreStorageAdapter(store);
  }

  async get<T>(key: string): Promise<T | null> {
    const value = await this.store.get<T>(key);
    return value === undefined ? null : (value as T | null);
  }

  async set<T>(key: string, value: T): Promise<void> {
    await this.store.set(key, value);
    await this.store.save();
  }

  async remove(key: string): Promise<void> {
    await this.store.delete(key);
    await this.store.save();
  }

  async clear(): Promise<void> {
    await this.store.clear();
    await this.store.save();
  }
}
