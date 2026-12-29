import { cellKey } from './ranges';
import { bestSprint, sprintDeck } from './sprint';
import { bestCombo } from './stats';
import { summarizeSession } from './summary';
import { sessionTrend } from './trend';
import type { Attempt } from './types';

const at = (session: string, correct: boolean, sprint = true, timeMs = 1000): Attempt => ({
  mode: 'mul', a: 3, b: 4, answer: correct ? 12 : 13, correct, timeMs, timed: true,
  date: '2026-01-01T10:00:00Z', range: '12x12', session, ...(sprint ? { sprint: true as const } : {}),
});
const many = (n: number, ...args: Parameters<typeof at>) => Array.from({ length: n }, () => at(...args));

describe('sprint deck', () => {
  it('deals every 12×12 cell exactly once with the right answer', () => {
    const deck = sprintDeck();
    expect(deck).toHaveLength(66);
    expect(new Set(deck.map((p) => cellKey(p.a, p.b))).size).toBe(66);
    for (const p of deck) {
      expect(Math.min(p.a, p.b)).toBeGreaterThanOrEqual(2);
      expect(Math.max(p.a, p.b)).toBeLessThanOrEqual(12);
      expect(p.answer).toBe(p.a * p.b);
    }
  });
  it('never repeats the previous problem across decks', () => {
    const rng = () => 0.3;
    const first = sprintDeck(rng)[0]!;
    const next = sprintDeck(rng, { a: first.b, b: first.a });
    expect(cellKey(next[0]!.a, next[0]!.b)).not.toBe(cellKey(first.a, first.b));
    expect(next).toHaveLength(66);
  });
});

describe('sprint scores', () => {
  const log = [...many(12, 's1', true), ...many(3, 's1', false), ...many(9, 's2', true), ...many(20, 'p1', true, false)];
  it('best = most correct answers in one sprint, ignoring practice sessions', () => {
    expect(bestSprint(log)).toBe(12);
    expect(bestSprint(log, 's1')).toBe(9);
    expect(bestSprint(many(5, 'p1', true, false))).toBeNull();
    expect(bestSprint([])).toBeNull();
    expect(bestSprint(many(2, 's1', false))).toBe(0);
  });
  it('sprints do not touch the records and trend of 20-problem sessions', () => {
    const practice = many(20, 'p1', true, false, 2000);
    const mixed = [...many(40, 's1', true, true, 700), ...practice];
    expect(bestCombo(mixed)).toBe(20);
    expect(sessionTrend(mixed, 'mul', '12x12').map((p) => p.session)).toEqual(['p1']);
    const s = summarizeSession(mixed, 'p1');
    expect(s.prevMedianMs).toBeNull();
    expect(s.recordBefore).toBe(0);
  });
});
