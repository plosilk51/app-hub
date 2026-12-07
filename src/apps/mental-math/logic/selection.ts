import { mulPool } from './modes/multiply';
import { buildSession } from './modes/pool';
import type { MulRange } from './ranges';
import type { Rng } from './rng';
import type { Attempt, Problem } from './types';

export { MIX, buildSession } from './modes/pool';

export interface MulSessionInput {
  range: MulRange;
  attempts: Attempt[];
  capMs: number;
  count?: number;
  rng?: Rng;
}

/** Multiplication session (see buildSession for the 70/20/10 mix). */
export function buildMulSession({ range, ...rest }: MulSessionInput): Problem[] {
  return buildSession({ pool: mulPool(range), ...rest });
}
