import { median } from '../stats';
import { pick, type Rng } from '../rng';
import type { Attempt, Mode, Problem } from '../types';

/**
 * A problem pool for one mode + range. The generic selection, weak-spot and mastery logic below
 * works for every mode through this interface.
 */
export interface Pool {
  mode: Mode;
  rangeId: string;
  /** Every distinct cell, when the pool is a finite grid (mul/div/sq). Undefined for percent. */
  keys?: string[];
  /** True if an attempt counts towards this pool's cells (for weak spots and mastery). */
  owns(a: Attempt): boolean;
  /** Cell key of an attempt or problem. */
  keyOf(p: { a: number; b: number; variant?: string }): string;
  /** Rebuild a problem for a cell (weak spots, never-seen cells). */
  fromKey(key: string, source: Problem['source'], rng: Rng): Problem;
  /** A uniformly random problem in the range. */
  random(rng: Rng): Problem;
}

/** Target mix per problem: ~70% random, ~20% weak spots, ~10% never-seen cells. */
export const MIX = { random: 0.7, weak: 0.2, new: 0.1 } as const;

/** Most recent owned attempt per cell. The log is chronological. */
export function latestByKey(pool: Pool, attempts: Attempt[]): Map<string, Attempt> {
  const m = new Map<string, Attempt>();
  for (const a of attempts) if (pool.owns(a)) m.set(pool.keyOf(a), a);
  return m;
}

/** Median time of correct answers in this mode + range, or null with fewer than `minSamples`. */
export function poolMedian(pool: Pool, attempts: Attempt[], minSamples = 5): number | null {
  const t = attempts.filter((a) => a.mode === pool.mode && a.range === pool.rangeId && a.correct).map((a) => a.timeMs);
  return t.length >= minSamples ? median(t) : null;
}

/** Weak spot = latest attempt wrong, slower than the cap, or slower than 1.5× the range median. */
export function weakKeys(pool: Pool, attempts: Attempt[], capMs: number, latest = latestByKey(pool, attempts)): string[] {
  const med = poolMedian(pool, attempts);
  const slow = med === null ? Infinity : med * 1.5;
  const out: string[] = [];
  for (const [key, a] of latest) if (!a.correct || a.timeMs > capMs || a.timeMs > slow) out.push(key);
  return out;
}

/** Correct and within the cap. */
export const isMastered = (a: Attempt | undefined, capMs: number) => !!a && a.correct && a.timeMs <= capMs;

/** How many recent attempts define mastery for pools without a finite grid (percent). */
export const RECENT_WINDOW = 20;

/**
 * Mastery 0..1. Grid pools: share of cells whose latest attempt is mastered (unseen = 0).
 * Open pools (percent): share of the last 20 owned attempts that were mastered (missing = 0).
 */
export function masteryOf(pool: Pool, attempts: Attempt[], capMs: number, latest?: Map<string, Attempt>): number {
  if (pool.keys) {
    const l = latest ?? latestByKey(pool, attempts);
    let ok = 0;
    for (const k of pool.keys) if (isMastered(l.get(k), capMs)) ok++;
    return pool.keys.length ? ok / pool.keys.length : 0;
  }
  const recent = attempts.filter((a) => pool.owns(a)).slice(-RECENT_WINDOW);
  return recent.filter((a) => isMastered(a, capMs)).length / RECENT_WINDOW;
}

export interface SessionInput {
  pool: Pool;
  attempts: Attempt[];
  capMs: number;
  count?: number;
  rng?: Rng;
}

/** Build one session. Avoids repeating a cell within a session when possible. */
export function buildSession({ pool, attempts, capMs, count = 20, rng = Math.random }: SessionInput): Problem[] {
  const latest = latestByKey(pool, attempts);
  const weak = weakKeys(pool, attempts, capMs, latest);
  const unseen = pool.keys ? pool.keys.filter((k) => !latest.has(k)) : [];
  const used = new Set<string>();
  const fresh = (list: string[]) => list.filter((k) => !used.has(k));
  const out: Problem[] = [];

  for (let i = 0; i < count; i++) {
    const roll = rng();
    let p: Problem | null = null;
    if (roll >= MIX.random && roll < MIX.random + MIX.weak) {
      const options = fresh(weak);
      if (options.length) p = pool.fromKey(pick(rng, options), 'weak', rng);
    } else if (roll >= MIX.random + MIX.weak) {
      const options = fresh(unseen);
      if (options.length) p = pool.fromKey(pick(rng, options), 'new', rng);
    }
    if (!p) {
      p = pool.random(rng);
      for (let tries = 0; tries < 12 && used.has(pool.keyOf(p)); tries++) p = pool.random(rng);
    }
    used.add(pool.keyOf(p));
    out.push(p);
  }
  return out;
}
