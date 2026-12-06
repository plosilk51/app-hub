import { latestByCell, weakCells } from './history';
import { mastery } from './mastery';
import { cellKey, getRange, inRange, rangeCells } from './ranges';
import { seeded } from './rng';
import { buildMulSession, MIX } from './selection';
import type { Attempt } from './types';

const att = (a: number, b: number, correct: boolean, timeMs: number, range = '10x10', session = 's1'): Attempt => ({
  mode: 'mul', a, b, answer: correct ? a * b : 0, correct, timeMs, timed: true, date: '2026-01-01T10:00:00Z', range, session,
});

describe('ranges', () => {
  it('counts unordered cells', () => {
    expect(rangeCells(getRange('10x10'))).toHaveLength(45); // 2..10: 9*10/2
    expect(rangeCells(getRange('99x99'))).toHaveLength(89 * 90 / 2);
  });
  it('treats a×b and b×a as one cell', () => expect(cellKey(8, 7)).toBe(cellKey(7, 8)));
});

describe('mastery %', () => {
  const r = getRange('10x10');
  const cap = 3000;
  it('is 0 with no attempts', () => expect(mastery(r, [], cap)).toBe(0));
  it('counts cells whose latest attempt is correct and within the cap', () => {
    const log = [att(2, 3, true, 1000), att(4, 5, true, 4000), att(6, 7, false, 1000)];
    expect(mastery(r, log, cap)).toBeCloseTo(1 / 45);
  });
  it('uses only the most recent attempt per cell', () => {
    expect(mastery(r, [att(2, 3, true, 1000), att(3, 2, false, 900)], cap)).toBe(0);
    expect(mastery(r, [att(2, 3, false, 1000), att(3, 2, true, 900)], cap)).toBeCloseTo(1 / 45);
  });
  it('is 1 when every cell is mastered', () => {
    const log = rangeCells(r).map((k) => {
      const [a, b] = k.split('x').map(Number);
      return att(a!, b!, true, 500);
    });
    expect(mastery(r, log, cap)).toBe(1);
  });
});

describe('weak spots', () => {
  const r = getRange('10x10');
  it('includes wrong, over-cap and >1.5× median cells, and drops fixed ones', () => {
    const log = [
      ...[2, 3, 4, 5, 6].map((b) => att(2, b, true, 1000)), // median 1000
      att(7, 8, false, 900), // wrong
      att(7, 9, true, 3500), // over cap
      att(6, 9, true, 1600), // > 1.5 × median
      att(8, 9, false, 900),
      att(9, 8, true, 800), // fixed later
    ];
    expect(new Set(weakCells(r, log, 3000))).toEqual(new Set(['7x8', '7x9', '6x9']));
  });
  it('ignores cells outside the range', () => {
    expect(weakCells(r, [att(30, 40, false, 1000, '99x99')], 3000)).toEqual([]);
  });
});

describe('problem selection', () => {
  const r = getRange('10x99');

  it('returns 20 problems inside the range with correct answers', () => {
    const s = buildMulSession({ range: r, attempts: [], capMs: 8000, rng: seeded(1) });
    expect(s).toHaveLength(20);
    for (const p of s) {
      expect(inRange(r, p.a, p.b)).toBe(true);
      expect(p.answer).toBe(p.a * p.b);
    }
  });

  it('does not repeat a cell within a session', () => {
    const s = buildMulSession({ range: getRange('10x10'), attempts: [], capMs: 3000, rng: seeded(2) });
    expect(new Set(s.map((p) => cellKey(p.a, p.b))).size).toBe(20);
  });

  it('mixes ~70% random, ~20% weak, ~10% new', () => {
    // Plenty of weak spots and unseen cells available.
    const log: Attempt[] = [];
    for (let b = 11; b <= 99; b++) log.push(att(2, b, false, 1000, '10x99'));
    const counts = { random: 0, weak: 0, new: 0 };
    const rng = seeded(42);
    const sessions = 500;
    for (let i = 0; i < sessions; i++) for (const p of buildMulSession({ range: r, attempts: log, capMs: 8000, rng })) counts[p.source]++;
    const total = sessions * 20;
    // 'random' can also produce cells that happen to be weak/new, but its label stays 'random'.
    expect(counts.weak / total).toBeCloseTo(MIX.weak, 1);
    expect(counts.new / total).toBeCloseTo(MIX.new, 1);
    expect(counts.random / total).toBeCloseTo(MIX.random, 1);
  });

  it('falls back to random when there are no weak spots or unseen cells', () => {
    const r10 = getRange('10x10');
    const log = rangeCells(r10).map((k) => {
      const [a, b] = k.split('x').map(Number);
      return att(a!, b!, true, 500);
    });
    const s = buildMulSession({ range: r10, attempts: log, capMs: 3000, rng: seeded(3) });
    expect(s.every((p) => p.source === 'random')).toBe(true);
  });

  it('brings back missed problems as weak spots', () => {
    const r10 = getRange('10x10');
    const log = [att(7, 8, false, 1000)];
    const rng = seeded(9);
    let seen = false;
    for (let i = 0; i < 30 && !seen; i++) seen = buildMulSession({ range: r10, attempts: log, capMs: 3000, rng }).some((p) => p.source === 'weak' && cellKey(p.a, p.b) === '7x8');
    expect(seen).toBe(true);
  });

  it('latestByCell keeps the most recent attempt', () => {
    expect(latestByCell([att(2, 3, false, 1), att(3, 2, true, 2)]).get('2x3')?.correct).toBe(true);
  });
});
