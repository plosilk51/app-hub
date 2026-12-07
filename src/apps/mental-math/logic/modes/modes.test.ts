import { seeded } from '../rng';
import { getRange, MUL_RANGES } from '../ranges';
import type { Attempt, PctVariant } from '../types';
import { fastWayDivide } from './divide';
import { ENGINES, MODES } from './index';
import { fastWayPercent, generatePct, pctExpected, pctIsCorrect, PCT_RANGES, PCT_VARIANTS } from './percent';
import { buildSession, masteryOf, weakKeys } from './pool';
import { fastWaySquare } from './squares';

const att = (p: Partial<Attempt>): Attempt => ({
  mode: 'mul', a: 2, b: 3, answer: 6, correct: true, timeMs: 1000, timed: true, date: '2026-01-01T10:00:00Z', range: '10x10', session: 's', ...p,
});

describe('squares', () => {
  it('fast way is right for every square 11²–99²', () => {
    for (let n = 11; n <= 99; n++) {
      const f = fastWaySquare(n);
      expect(f.result).toBe(n * n);
      expect(f.steps.at(-1)).toContain(String(n * n));
    }
  });
  it('uses the spec rules where they apply', () => {
    expect(fastWaySquare(65).method).toBe('Squares ending in 5');
    expect(fastWaySquare(97).method).toBe('Near 100');
    expect(fastWaySquare(47).steps[0]).toBe('47² = 44 × 50 + 3²');
  });
  it('sessions stay in 11..99', () => {
    for (const p of buildSession({ pool: ENGINES.sq.pool('squares'), attempts: [], capMs: 10000, rng: seeded(1) })) {
      expect(p.a).toBe(p.b);
      expect(p.a).toBeGreaterThanOrEqual(11);
      expect(p.a).toBeLessThanOrEqual(99);
    }
  });
});

describe('divide', () => {
  it('always has a whole-number answer inside the range', () => {
    for (const r of MUL_RANGES) {
      for (const p of buildSession({ pool: ENGINES.div.pool(r.id), attempts: [], capMs: 5000, rng: seeded(7) })) {
        expect(Number.isInteger(p.answer)).toBe(true);
        expect(p.answer).toBe(p.b);
        expect(ENGINES.div.prompt(p)).toBe(`${p.a * p.b} ÷ ${p.a}`);
      }
    }
  });
  it('fast way is right for every division in 99×99', () => {
    for (let d = 2; d <= 99; d++)
      for (let q = 2; q <= 99; q++) {
        const f = fastWayDivide(d, q);
        if (f.result !== q) throw new Error(`${d * q} ÷ ${d}: ${f.result}`);
      }
  });
  it('1386 ÷ 42 chunks out tens', () => {
    expect(fastWayDivide(42, 33).steps).toEqual(['42 × 30 = 1260', '1386 − 1260 = 126 left', '42 × 3 = 126', '30 + 3 = 33']);
  });
  it('division weak spots are separate from multiplication', () => {
    const pool = ENGINES.div.pool('10x10');
    expect(weakKeys(pool, [att({ a: 7, b: 8, correct: false })], 3000)).toEqual([]);
    expect(weakKeys(pool, [att({ mode: 'div', a: 7, b: 8, correct: false })], 3000)).toEqual(['7x8']);
  });
});

describe('percent', () => {
  it('computes the four types', () => {
    expect(pctExpected('of', 35, 240)).toBeCloseTo(84);
    expect(pctExpected('what', 12, 80)).toBeCloseTo(15);
    expect(pctExpected('change', 80, 92)).toBeCloseTo(15);
    expect(pctExpected('change', 80, 60)).toBeCloseTo(-25);
    expect(pctExpected('reverse', 20, 120)).toBeCloseTo(100);
  });
  it('accepts ±0.5% for values and ±0.5 points for percentages', () => {
    expect(pctIsCorrect('of', 37, 243, 89.91)).toBe(true);
    expect(pctIsCorrect('of', 37, 243, 90.3)).toBe(true); // within 0.5% of 89.91
    expect(pctIsCorrect('of', 37, 243, 90.5)).toBe(false);
    expect(pctIsCorrect('what', 1, 7, 14.3)).toBe(true); // exact 14.2857…
    expect(pctIsCorrect('what', 1, 7, 15)).toBe(false);
    expect(pctIsCorrect('change', 80, 60, -25)).toBe(true);
    expect(pctIsCorrect('change', 80, 60, 25)).toBe(false);
  });
  it('spec hints: 12.5% = 1/8 and x% of y = y% of x', () => {
    expect(fastWayPercent('of', 12.5, 240)).toMatchObject({ method: 'Fraction equivalent', result: 30 });
    expect(fastWayPercent('of', 12.5, 240).steps[0]).toBe('12.5% = 1/8');
    expect(fastWayPercent('of', 48, 25)).toMatchObject({ method: 'Swap: x% of y = y% of x', result: 12 });
    expect(fastWayPercent('of', 35, 240)).toMatchObject({ method: 'Build from 10%, 5% and 1%', result: 84 });
    expect(fastWayPercent('reverse', 20, 120).steps[0]).toBe('120 is 120% of the original = 6/5');
  });
  it('every generated problem is valid and its fast way lands on the exact answer', () => {
    const rng = seeded(11);
    for (const v of PCT_VARIANTS)
      for (let i = 0; i < 3000; i++) {
        const { a, b } = generatePct(v, rng);
        const e = pctExpected(v, a, b);
        expect(Number.isFinite(e)).toBe(true);
        expect(b).toBeGreaterThan(0);
        if (v === 'reverse') expect(Number.isInteger(e)).toBe(true);
        const f = fastWayPercent(v, a, b);
        if (Math.abs(f.result - e) > 1e-6) throw new Error(`${v} ${a} ${b}: ${f.result} vs ${e}`);
        expect(pctIsCorrect(v, a, b, e)).toBe(true);
      }
  });
  it('per-type ranges only draw their type; mixed draws all four', () => {
    for (const r of PCT_RANGES.filter((r) => r.variant)) {
      const s = buildSession({ pool: ENGINES.pct.pool(r.id), attempts: [], capMs: 15000, rng: seeded(3) });
      expect(s.every((p) => p.variant === r.variant)).toBe(true);
    }
    const mixed = buildSession({ pool: ENGINES.pct.pool('pct-mixed'), attempts: [], capMs: 15000, count: 200, rng: seeded(4) });
    expect(new Set(mixed.map((p) => p.variant)).size).toBe(4);
  });
  it('brings back a missed percent problem exactly', () => {
    const missed = att({ mode: 'pct', variant: 'of' as PctVariant, a: 37, b: 243, correct: false, range: 'pct-of' });
    const rng = seeded(5);
    let back = false;
    for (let i = 0; i < 30 && !back; i++)
      back = buildSession({ pool: ENGINES.pct.pool('pct-of'), attempts: [missed], capMs: 15000, rng }).some((p) => p.source === 'weak' && p.a === 37 && p.b === 243);
    expect(back).toBe(true);
  });
  it('mastery for percent = share of the last 20 answers right within the cap', () => {
    const pool = ENGINES.pct.pool('pct-mixed');
    const log = Array.from({ length: 10 }, () => att({ mode: 'pct', variant: 'of', timeMs: 1000 }));
    expect(masteryOf(pool, log, 15000)).toBe(0.5);
  });
});

describe('engines', () => {
  it('every engine prompt/answer agrees with its fast way', () => {
    const rng = seeded(9);
    for (const m of MODES)
      for (const r of ENGINES[m].ranges)
        for (const p of buildSession({ pool: ENGINES[m].pool(r.id), attempts: [], capMs: 5000, rng })) {
          const e = ENGINES[m];
          expect(e.isCorrect(p, e.expected(p))).toBe(true);
          expect(Math.abs(e.fastWay(p).result - e.expected(p))).toBeLessThan(1e-6);
          expect(e.prompt(p).length).toBeGreaterThan(0);
        }
  });
  it('multiply ranges are unchanged', () => expect(ENGINES.mul.ranges.map((r) => r.id)).toEqual(MUL_RANGES.map((r) => r.id)));
  it('getRange falls back safely', () => expect(getRange('nope').id).toBe('10x10'));
});
