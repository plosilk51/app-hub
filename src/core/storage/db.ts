import { clear, createStore, del, entries, get, set, setMany } from 'idb-keyval';

/** One IndexedDB database for the whole hub; every app gets its own key namespace. */
const kv = createStore('app-hub', 'kv');

export const APP_KEY_PREFIX = 'app:';
export const appKey = (appId: string) => `${APP_KEY_PREFIX}${appId}`;

/** What is persisted for each app. */
export interface StoredRecord {
  schemaVersion: number;
  data: unknown;
  /** ISO timestamp of the last write. */
  updatedAt: string;
}

export const db = {
  get: <T>(key: string) => get<T>(key, kv),
  set: (key: string, value: unknown) => set(key, value, kv),
  setMany: (items: [string, unknown][]) => setMany(items, kv),
  del: (key: string) => del(key, kv),
  entries: () => entries<string, unknown>(kv),
  clear: () => clear(kv),
};

export function isStoredRecord(value: unknown): value is StoredRecord {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.schemaVersion === 'number' && Number.isInteger(v.schemaVersion) && 'data' in v;
}
