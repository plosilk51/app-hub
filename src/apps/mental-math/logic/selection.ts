import { latestByCell, weakCells } from './history';
import { cellKey, parseCell, rangeCells, type MulRange } from './ranges';
import { pick, randInt, type Rng } from './rng';
import type { Attempt, Problem } from './types';

/** Target mix per problem: ~70% random, ~20% weak spots, ~10% never-seen cells. */
export const MIX = { random: 0.7, weak: 0.2, new: 0.1 } as const;

export interface SessionInput {
  range: MulRange;
  attempts: Attempt[];
  capMs: number;
  count?: number;
  rng?: Rng;
}

/** Build the problems for one multiplication session. Avoids repeating a cell within a session when possible. */
export function buildMulSession({ range, attempts, capMs, count = 20, rng = Math.random }: SessionInput): Problem[] {
  const latest = latestByCell(attempts);
  const weak = weakCells(range, attempts, capMs, latest);
  const unseen = rangeCells(range).filter((c) => !latest.has(c));
  const used = new Set<string>();
  const out: Problem[] = [];

  const fresh = (list: string[]) => list.filter((c) => !used.has(c));

  for (let i = 0; i < count; i++) {
    const roll = rng();
    let p: Problem | null = null;
    if (roll >= MIX.random && roll < MIX.random + MIX.weak) {
      const options = fresh(weak);
      if (options.length) p = fromCell(pick(rng, options), 'weak', rng);
    } else if (roll >= MIX.random + MIX.weak) {
      const options = fresh(unseen);
      if (options.length) p = fromCell(pick(rng, options), 'new', rng);
    }
    p ??= randomProblem(range, rng, used);
    used.add(cellKey(p.a, p.b));
    out.push(p);
  }
  return out;
}

function fromCell(key: string, source: Problem['source'], rng: Rng): Problem {
  const [x, y] = parseCell(key);
  const [a, b] = rng() < 0.5 ? [x, y] : [y, x];
  return { mode: 'mul', a, b, answer: a * b, source };
}

/** Uniform over the range's (a, b) grid; retries a few times to avoid cells already used this session. */
function randomProblem(r: MulRange, rng: Rng, used: Set<string>): Problem {
  let a = 0;
  let b = 0;
  for (let tries = 0; tries < 12; tries++) {
    a = randInt(rng, r.a[0], r.a[1]);
    b = randInt(rng, r.b[0], r.b[1]);
    if (!used.has(cellKey(a, b))) break;
  }
  if (rng() < 0.5) [a, b] = [b, a];
  return { mode: 'mul', a, b, answer: a * b, source: 'random' };
}
