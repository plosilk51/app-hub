import { mulPool } from './modes/multiply';
import { latestByKey, poolMedian, weakKeys } from './modes/pool';
import { cellKey, getRange, type MulRange } from './ranges';
import type { Attempt } from './types';

export { isMastered } from './modes/pool';

/** Most recent multiplication attempt per cell (any range). */
export function latestByCell(attempts: Attempt[]): Map<string, Attempt> {
  const m = new Map<string, Attempt>();
  for (const a of attempts) if (a.mode === 'mul') m.set(cellKey(a.a, a.b), a);
  return m;
}

/** Median time of correct multiplication answers drawn from this range. */
export function rangeMedian(attempts: Attempt[], rangeId: string, minSamples = 5): number | null {
  return poolMedian(mulPool(getRange(rangeId)), attempts, minSamples);
}

/** Multiplication weak spots inside the range (see modes/pool.ts weakKeys). */
export function weakCells(r: MulRange, attempts: Attempt[], capMs: number, latest?: Map<string, Attempt>): string[] {
  const pool = mulPool(r);
  return weakKeys(pool, attempts, capMs, latest ? new Map([...latest].filter(([, a]) => pool.owns(a))) : latestByKey(pool, attempts));
}
