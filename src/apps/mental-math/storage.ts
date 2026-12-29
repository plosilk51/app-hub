import { defineStorage } from '../../core/storage';
import { DEFAULT_CAPS } from './logic/ranges';
import type { Attempt, Mode } from './logic/types';

export interface MMPrefs {
  mode: Mode;
  /** Selected range per mode. */
  rangeByMode: Record<Mode, string>;
  timed: boolean;
  /** Time caps in ms, keyed by range id ("10x10"…) or "squares"/"percent". Missing keys use defaults. */
  caps: Record<string, number>;
}

export interface MMData {
  /** Chronological log of every answer. All stats are derived from it. */
  attempts: Attempt[];
  prefs: MMPrefs;
}

export const DEFAULT_RANGE_BY_MODE: Record<Mode, string> = { mul: '10x10', div: '10x10', sq: 'squares', pct: 'pct-mixed', mem: 'mem-5' };
/** Before v3 (no memory mode). Frozen: the v1 → v2 step must produce exactly what v2 stored. */
const V2_RANGE_BY_MODE = { mul: '10x10', div: '10x10', sq: 'squares', pct: 'pct-mixed' };

/**
 * schemaVersion history:
 *  1 → { attempts, prefs: { mode, rangeId, timed, caps } }
 *  2 → prefs.rangeId replaced by prefs.rangeByMode (one selected range per mode). Attempts unchanged
 *      (percent attempts add an optional `variant`).
 *  3 → Number memory mode: prefs.rangeByMode gains `mem` (default 'mem-5'). Attempts unchanged
 *      (memory attempts use mode 'mem', a = the number, b = its digit count).
 */
export const SCHEMA_VERSION = 3;

export function migrateMM(oldData: unknown, fromVersion: number): MMData {
  let d = oldData as Record<string, unknown>;
  if (fromVersion < 2) {
    const prefs = (d.prefs ?? {}) as Record<string, unknown>;
    const { rangeId, ...rest } = prefs;
    d = {
      ...d,
      prefs: { ...rest, rangeByMode: { ...V2_RANGE_BY_MODE, mul: typeof rangeId === 'string' ? rangeId : V2_RANGE_BY_MODE.mul } },
    };
  }
  if (fromVersion < 3) {
    const prefs = (d.prefs ?? {}) as Record<string, unknown>;
    const rangeByMode = (prefs.rangeByMode ?? {}) as Record<string, string>;
    d = { ...d, prefs: { ...prefs, rangeByMode: { ...DEFAULT_RANGE_BY_MODE, ...rangeByMode } } };
  }
  return d as unknown as MMData;
}

export const storage = defineStorage<MMData>({
  appId: 'mental-math',
  schemaVersion: SCHEMA_VERSION,
  initial: () => ({ attempts: [], prefs: { mode: 'mul', rangeByMode: { ...DEFAULT_RANGE_BY_MODE }, timed: true, caps: {} } }),
  migrate: migrateMM,
});

export function capFor(prefs: MMPrefs, key: string): number {
  return prefs.caps[key] ?? DEFAULT_CAPS[key] ?? 10000;
}
