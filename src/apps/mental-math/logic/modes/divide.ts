import type { FastWay } from '../fastWay';
import { cellKey, inRange, parseCell, rangeCells, type MulRange } from '../ranges';
import { randInt, type Rng } from '../rng';
import type { Pool } from './pool';
import type { Problem } from '../types';

/**
 * Division = inverse of a multiply range: (a·b) ÷ a = b, always a whole number.
 * The cell is the same unordered pair as in multiplication; either factor can be the divisor.
 */
export function divPool(r: MulRange): Pool {
  const make = (x: number, y: number, source: Problem['source'], rng: Rng): Problem => {
    const [a, b] = rng() < 0.5 ? [x, y] : [y, x];
    return { mode: 'div', a, b, answer: b, source };
  };
  return {
    mode: 'div',
    rangeId: r.id,
    keys: rangeCells(r),
    owns: (a) => a.mode === 'div' && inRange(r, a.a, a.b),
    keyOf: (p) => cellKey(p.a, p.b),
    fromKey: (key, source, rng) => {
      const [x, y] = parseCell(key);
      return make(x, y, source, rng);
    },
    random: (rng) => make(randInt(rng, r.a[0], r.a[1]), randInt(rng, r.b[0], r.b[1]), 'random', rng),
  };
}

/** Fast way for N ÷ d = q. */
export function fastWayDivide(d: number, q: number): FastWay {
  const n = d * q;
  if (d === 10) return { method: 'Divide by 10', steps: [`${n} ÷ 10 → drop the last 0`, `= ${n / 10}`], result: n / 10 };
  if (q < 10) {
    return { method: 'Times table backwards', steps: [`Think: ${d} × ? = ${n}`, `${d} × ${q} = ${n}`, `→ ${q}`], result: q };
  }
  const tens = Math.floor(q / 10) * 10;
  const part = d * tens;
  const rest = n - part;
  const ones = rest / d;
  if (rest === 0) {
    return { method: 'Chunk out tens', steps: [`Think: ${d} × ? = ${n}`, `${d} × ${tens} = ${part}`, `→ ${tens}`], result: tens };
  }
  return {
    method: 'Chunk out tens',
    steps: [`${d} × ${tens} = ${part}`, `${n} − ${part} = ${rest} left`, `${d} × ${ones} = ${rest}`, `${tens} + ${ones} = ${tens + ones}`],
    result: tens + ones,
  };
}
