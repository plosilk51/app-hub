import { defineStorage } from '../../core/storage';
import { DEFAULT_CAPS, MUL_RANGES } from './logic/ranges';
import type { Attempt, Mode } from './logic/types';

export interface MMPrefs {
  mode: Mode;
  rangeId: string;
  timed: boolean;
  /** Time caps in ms, keyed by range id ("10x10"…) or "squares"/"percent". Missing keys use defaults. */
  caps: Record<string, number>;
}

/**
 * schemaVersion history:
 *  1 → { attempts, prefs }
 */
export interface MMData {
  /** Chronological log of every answer. All stats are derived from it. */
  attempts: Attempt[];
  prefs: MMPrefs;
}

export const storage = defineStorage<MMData>({
  appId: 'mental-math',
  schemaVersion: 1,
  initial: () => ({ attempts: [], prefs: { mode: 'mul', rangeId: MUL_RANGES[0]!.id, timed: true, caps: {} } }),
  migrate: (oldData) => oldData as MMData, // no older versions yet
});

export function capFor(prefs: MMPrefs, key: string): number {
  return prefs.caps[key] ?? DEFAULT_CAPS[key] ?? 10000;
}
