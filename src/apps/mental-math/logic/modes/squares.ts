import type { FastWay } from '../fastWay';
import { fastWayMultiply } from '../fastWay';
import { pick, type Rng } from '../rng';
import type { Pool } from './pool';
import type { Problem } from '../types';

export const SQ_MIN = 11;
export const SQ_MAX = 99;
const KEYS = Array.from({ length: SQ_MAX - SQ_MIN + 1 }, (_, i) => String(SQ_MIN + i));

export function sqPool(): Pool {
  const make = (n: number, source: Problem['source']): Problem => ({ mode: 'sq', a: n, b: n, answer: n * n, source });
  return {
    mode: 'sq',
    rangeId: 'squares',
    keys: KEYS,
    owns: (a) => a.mode === 'sq' && a.a >= SQ_MIN && a.a <= SQ_MAX,
    keyOf: (p) => String(p.a),
    fromKey: (key, source) => make(Number(key), source),
    random: (rng: Rng) => make(Number(pick(rng, KEYS)), 'random'),
  };
}

/**
 * Fast way for n²: squares ending in 5 and near-100 reuse the multiply rules; tens are trivial;
 * otherwise "up–down": n² = (n − d)(n + d) + d², with d = distance to the nearest multiple of 10.
 */
export function fastWaySquare(n: number): FastWay {
  if (n % 10 === 5 || n >= 90) return fastWayMultiply(n, n);
  if (n % 10 === 0) {
    const t = n / 10;
    return { method: 'Square the tens', steps: [`${t}² = ${t * t}`, `Append 00 → ${t * t * 100}`], result: t * t * 100 };
  }
  const u = n % 10;
  const d = u <= 5 ? u : 10 - u;
  const lo = n - d;
  const hi = n + d;
  const prod = lo * hi;
  const result = prod + d * d;
  return {
    method: 'Up–down to a round number',
    steps: [`${n}² = ${lo} × ${hi} + ${d}²`, `${lo} × ${hi} = ${prod}`, `${d}² = ${d * d}`, `${prod} + ${d * d} = ${result}`],
    result,
  };
}
