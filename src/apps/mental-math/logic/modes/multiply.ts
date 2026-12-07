import { cellKey, inRange, parseCell, rangeCells, type MulRange } from '../ranges';
import { randInt } from '../rng';
import type { Pool } from './pool';

/** Multiplication pool. Cells are unordered pairs; any mul attempt in the range counts. */
export function mulPool(r: MulRange): Pool {
  return {
    mode: 'mul',
    rangeId: r.id,
    keys: rangeCells(r),
    owns: (a) => a.mode === 'mul' && inRange(r, a.a, a.b),
    keyOf: (p) => cellKey(p.a, p.b),
    fromKey: (key, source, rng) => {
      const [x, y] = parseCell(key);
      const [a, b] = rng() < 0.5 ? [x, y] : [y, x];
      return { mode: 'mul', a, b, answer: a * b, source };
    },
    random: (rng) => {
      let a = randInt(rng, r.a[0], r.a[1]);
      let b = randInt(rng, r.b[0], r.b[1]);
      if (rng() < 0.5) [a, b] = [b, a];
      return { mode: 'mul', a, b, answer: a * b, source: 'random' };
    },
  };
}
