import { useCallback, useEffect, useState } from 'react';
import type { AppStorage } from './appStorage';

export interface UseStorageResult<T> {
  data: T;
  /** False until the first load from IndexedDB has finished. */
  ready: boolean;
  /** Set when loading failed (e.g. a migration threw). Data is never wiped in that case. */
  error: Error | null;
  /** Update and persist immediately. */
  update: (fn: (current: T) => T) => Promise<T>;
}

/** React binding for an AppStorage. Re-renders on every save. */
export function useStorage<T>(storage: AppStorage<T>): UseStorageResult<T> {
  const [data, setData] = useState<T>(() => storage.peek());
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let alive = true;
    const unsubscribe = storage.subscribe((v) => alive && setData(v));
    storage.load().then(
      (v) => {
        if (!alive) return;
        setData(v);
        setReady(true);
      },
      (e: unknown) => alive && setError(e instanceof Error ? e : new Error(String(e))),
    );
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [storage]);

  const update = useCallback((fn: (current: T) => T) => storage.update(fn), [storage]);
  if (error) throw error; // surfaces in the app's error boundary; the stored data stays untouched
  return { data, ready, error, update };
}
