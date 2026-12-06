import { cellKey, inRange, type MulRange } from './ranges';
import { median } from './stats';
import type { Attempt } from './types';

/** Most recent multiplication attempt per cell (any range). */
export function latestByCell(attempts: Attempt[]): Map<string, Attempt> {
  const m = new Map<string, Attempt>();
  for (const a of attempts) if (a.mode === 'mul') m.set(cellKey(a.a, a.b), a); // log is chronological
  return m;
}

/** Median time of correct answers drawn from this range, or null with too little data. */
export function rangeMedian(attempts: Attempt[], rangeId: string, minSamples = 5): number | null {
  const times = attempts.filter((a) => a.mode === 'mul' && a.range === rangeId && a.correct).map((a) => a.timeMs);
  return times.length >= minSamples ? median(times) : null;
}

/** "Mastered" = most recent attempt correct and within the cap. */
export const isMastered = (a: Attempt | undefined, capMs: number) => !!a && a.correct && a.timeMs <= capMs;

/**
 * Weak spot = most recent attempt was wrong, slower than the cap, or slower than 1.5× the range median.
 * Returns cell keys inside the range.
 */
export function weakCells(r: MulRange, attempts: Attempt[], capMs: number, latest = latestByCell(attempts)): string[] {
  const med = rangeMedian(attempts, r.id);
  const slow = med === null ? Infinity : med * 1.5;
  const out: string[] = [];
  for (const [key, a] of latest) {
    if (!inRange(r, a.a, a.b)) continue;
    if (!a.correct || a.timeMs > capMs || a.timeMs > slow) out.push(key);
  }
  return out;
}
