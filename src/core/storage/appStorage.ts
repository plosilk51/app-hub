import { appKey, db, isStoredRecord, type StoredRecord } from './db';

export interface StorageConfig<T> {
  /** Must equal the app's manifest id (and folder name). */
  appId: string;
  /** Bump this whenever the shape of T changes, and handle the old version in `migrate`. */
  schemaVersion: number;
  /** Data for a brand-new user. */
  initial: () => T;
  /**
   * Upgrade data saved by an older schema version to the current shape.
   * Called with the raw stored data and the version it was saved with (always < schemaVersion).
   * Must never throw away user data. Write it as a chain: if (from < 2) {...} if (from < 3) {...}
   */
  migrate: (oldData: unknown, fromVersion: number) => T;
}

export interface AppStorage<T> {
  readonly appId: string;
  readonly schemaVersion: number;
  /** Read from IndexedDB (running migrations if needed). Cached after the first call. */
  load(): Promise<T>;
  /** Last loaded/saved value, synchronously. Returns initial() if nothing is loaded yet. */
  peek(): T;
  /** Persist immediately. Writes for one app are applied in order. */
  save(data: T): Promise<void>;
  /** Read-modify-write helper. */
  update(fn: (current: T) => T): Promise<T>;
  /** Re-read from IndexedDB, ignoring the cache (used after an import). */
  reload(): Promise<T>;
  /** Called after every load/save with the new value. Returns an unsubscribe function. */
  subscribe(listener: (data: T) => void): () => void;
}

/** Thrown when stored data was written by a newer version of the app than the one running. */
export class NewerDataError extends Error {}

const registry = new Map<string, AppStorage<unknown>>();

/** All storages that have been defined so far (each app's manifest imports its storage). */
export function registeredStorages(): AppStorage<unknown>[] {
  return [...registry.values()];
}

export function defineStorage<T>(config: StorageConfig<T>): AppStorage<T> {
  const { appId, schemaVersion, initial, migrate } = config;
  if (!Number.isInteger(schemaVersion) || schemaVersion < 1) {
    throw new Error(`[storage:${appId}] schemaVersion must be an integer >= 1`);
  }
  const key = appKey(appId);
  let cache: { value: T } | null = null;
  /** True if IndexedDB holds data from a newer schema: we must not overwrite it. */
  let readOnly = false;
  let writeChain: Promise<void> = Promise.resolve();
  const listeners = new Set<(data: T) => void>();

  const emit = (value: T) => listeners.forEach((l) => l(value));

  async function readFromDb(): Promise<T> {
    const raw = await db.get<unknown>(key);
    if (raw === undefined) return initial();
    if (!isStoredRecord(raw)) {
      throw new Error(`[storage:${appId}] stored record is malformed; it was left untouched.`);
    }
    if (raw.schemaVersion === schemaVersion) return raw.data as T;
    if (raw.schemaVersion > schemaVersion) {
      readOnly = true;
      throw new NewerDataError(
        `Saved data for "${appId}" is from a newer version (v${raw.schemaVersion}) than this app (v${schemaVersion}). Reload to update the app; your data was not changed.`,
      );
    }
    // Older data: keep a copy of the original before migrating, then migrate and persist.
    await db.set(`backup:${appId}:v${raw.schemaVersion}`, raw);
    const migrated = migrate(raw.data, raw.schemaVersion);
    await writeRecord(migrated);
    return migrated;
  }

  async function writeRecord(data: T) {
    const record: StoredRecord = { schemaVersion, data, updatedAt: new Date().toISOString() };
    await db.set(key, record);
  }

  const storage: AppStorage<T> = {
    appId,
    schemaVersion,
    async load() {
      if (cache) return cache.value;
      const value = await readFromDb();
      cache = { value };
      emit(value);
      return value;
    },
    async reload() {
      cache = null;
      readOnly = false;
      return storage.load();
    },
    peek() {
      return cache ? cache.value : initial();
    },
    save(data: T) {
      if (readOnly) return Promise.reject(new NewerDataError(`[storage:${appId}] refusing to overwrite newer data`));
      cache = { value: data };
      emit(data);
      writeChain = writeChain.catch(() => undefined).then(() => writeRecord(data));
      return writeChain;
    },
    async update(fn) {
      const next = fn(await storage.load());
      await storage.save(next);
      return next;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  registry.set(appId, storage as AppStorage<unknown>);
  return storage;
}

/** Load every registered storage so `peek()` works synchronously (e.g. for tile stats). */
export async function preloadAll(): Promise<void> {
  await Promise.allSettled(registeredStorages().map((s) => s.load()));
}
