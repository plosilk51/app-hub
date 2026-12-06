import { isMastered, latestByCell } from './history';
import { rangeCells, type MulRange } from './ranges';
import type { Attempt } from './types';

/**
 * Mastery of a range (0..1): share of its cells whose most recent attempt was correct
 * and within the cap. Unseen cells count as 0.
 */
export function mastery(r: MulRange, attempts: Attempt[], capMs: number, latest = latestByCell(attempts)): number {
  const cells = rangeCells(r);
  let ok = 0;
  for (const c of cells) if (isMastered(latest.get(c), capMs)) ok++;
  return cells.length ? ok / cells.length : 0;
}
