import { mulPool } from './modes/multiply';
import { masteryOf } from './modes/pool';
import type { MulRange } from './ranges';
import type { Attempt } from './types';

/**
 * Mastery of a multiply range (0..1): share of its cells whose most recent attempt was correct
 * and within the cap. Unseen cells count as 0. Other modes: modes/pool.ts masteryOf.
 */
export function mastery(r: MulRange, attempts: Attempt[], capMs: number, latest?: Map<string, Attempt>): number {
  return masteryOf(mulPool(r), attempts, capMs, latest);
}
