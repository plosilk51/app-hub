import { cellKey, getRange, parseCell, rangeCells } from './ranges';
import type { Rng } from './rng';
import { bySession } from './stats';
import type { Attempt, Problem } from './types';

/** One-minute sprint: as many 12×12 problems as possible in 60 seconds. */
export const SPRINT_MS = 60_000;
export const SPRINT_RANGE_ID = '12x12';

/**
 * A shuffled deck with every 12×12 cell exactly once, in random operand order. Unlike a practice session it is
 * not weighted towards weak spots, so scores from different days are comparable.
 * `avoid` (the last problem of the previous deck) is never dealt first.
 */
export function sprintDeck(rng: Rng = Math.random, avoid?: Pick<Problem, 'a' | 'b'>): Problem[] {
  const keys = [...rangeCells(getRange(SPRINT_RANGE_ID))];
  for (let i = keys.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [keys[i], keys[j]] = [keys[j]!, keys[i]!];
  }
  if (avoid && keys[0] === cellKey(avoid.a, avoid.b)) keys.push(keys.shift()!);
  return keys.map((key) => {
    const [x, y] = parseCell(key);
    const [a, b] = rng() < 0.5 ? [x, y] : [y, x];
    return { mode: 'mul', a, b, answer: a * b, source: 'random' };
  });
}

/** Most correct answers in one sprint, or null if none was played. `exceptSession` leaves one sprint out. */
export function bestSprint(attempts: Attempt[], exceptSession?: string): number | null {
  let best: number | null = null;
  for (const [id, list] of bySession(attempts.filter((a) => a.sprint))) {
    if (id !== exceptSession) best = Math.max(best ?? 0, list.filter((a) => a.correct).length);
  }
  return best;
}
