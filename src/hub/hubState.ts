import { useSyncExternalStore } from 'react';
import { rawDb } from '../core/storage';
import { setSoundsEnabled } from '../core/sound';

/** Hub-level preferences. Not part of app backups. */
export interface HubState {
  firstLaunchAt: string;
  lastExportAt: string | null;
  sounds: boolean;
  resume: { appId: string; label: string; state?: unknown } | null;
}

const KEY = 'hub:state';
let state: HubState = { firstLaunchAt: new Date().toISOString(), lastExportAt: null, sounds: true, resume: null };
const listeners = new Set<() => void>();

export async function loadHubState(): Promise<{ firstLaunch: boolean }> {
  const saved = await rawDb.get<Partial<HubState>>(KEY);
  state = { ...state, ...(saved ?? {}) };
  setSoundsEnabled(state.sounds);
  if (!saved) await rawDb.set(KEY, state);
  listeners.forEach((l) => l());
  return { firstLaunch: !saved };
}

export function updateHubState(patch: Partial<HubState>) {
  state = { ...state, ...patch };
  if ('sounds' in patch) setSoundsEnabled(state.sounds);
  listeners.forEach((l) => l());
  void rawDb.set(KEY, state);
}

export function getHubState() {
  return state;
}

export function useHubState(): HubState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

/** Whole days between two dates (floor), never negative. */
export function daysBetween(fromIso: string, now = new Date()): number {
  const ms = now.getTime() - new Date(fromIso).getTime();
  return Math.max(0, Math.floor(ms / 86_400_000));
}

export function backupAgeText(s: HubState, now = new Date()): string {
  if (!s.lastExportAt) return 'no backup yet';
  const d = daysBetween(s.lastExportAt, now);
  if (d === 0) return 'last backup today';
  if (d === 1) return 'last backup 1 day ago';
  return `last backup ${d} days ago`;
}

/** Remind after 7 days without an export (counting from first launch if never exported). */
export function needsBackupReminder(s: HubState, now = new Date()): boolean {
  return daysBetween(s.lastExportAt ?? s.firstLaunchAt, now) > 7;
}
