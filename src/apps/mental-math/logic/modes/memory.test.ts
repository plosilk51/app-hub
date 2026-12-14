import { seeded } from '../rng';
import type { Attempt } from '../types';
import { ENGINES } from './index';
import { chunk, chunkSizes, digitsInPlace, MEM_LEVELS, memLevel, memStats, memTip, randomNumber } from './memory';
import { buildSession, masteryOf, weakKeys } from './pool';

const att = (p: Partial<Attempt>): Attempt => ({
  mode: 'mem', a: 12345, b: 5, answer: 12345, correct: true, timeMs: 2000, timed: true, date: '2026-01-01T10:00:00Z', range: 'mem-5', session: 's', ...p,
});

describe('number memory', () => {
  it('levels get harder on every lever: more digits, never more look time, never less wait', () => {
    for (let i = 1; i < MEM_LEVELS.length; i++) {
      const [prev, cur] = [MEM_LEVELS[i - 1]!, MEM_LEVELS[i]!];
      expect(cur.digits).toBeGreaterThan(prev.digits);
      expect(cur.waitMs).toBeGreaterThanOrEqual(prev.waitMs);
      expect(cur.showMs / cur.digits).toBeLessThanOrEqual(prev.showMs / prev.digits);
    }
    expect(memLevel('mem-5')).toMatchObject({ showMs: 5000, waitMs: 5000 });
    expect(memLevel('nope').id).toBe('mem-5');
  });

  it('numbers have exactly the level’s digits and no leading zero', () => {
    const rng = seeded(3);
    for (const l of MEM_LEVELS)
      for (let i = 0; i < 300; i++) {
        const n = randomNumber(rng, l.digits);
        expect(String(n)).toHaveLength(l.digits);
        expect(Number.isSafeInteger(n)).toBe(true);
      }
  });

  it('sessions draw fresh numbers of the level, and the answer is the number', () => {
    for (const l of MEM_LEVELS) {
      const ps = buildSession({ pool: ENGINES.mem.pool(l.id), attempts: [att({ range: l.id, correct: false })], capMs: 10000, rng: seeded(9) });
      expect(ps).toHaveLength(20);
      for (const p of ps) {
        expect(p.b).toBe(l.digits);
        expect(String(p.a)).toHaveLength(l.digits);
        expect(ENGINES.mem.prompt(p)).toBe(String(p.answer));
        expect(ENGINES.mem.isCorrect(p, p.answer)).toBe(true);
        expect(ENGINES.mem.isCorrect(p, p.answer + 1)).toBe(false);
      }
      expect(new Set(ps.map((p) => p.a)).size).toBeGreaterThan(15);
    }
  });

  it('every level has its look and wait times on the engine', () => {
    for (const r of ENGINES.mem.ranges) {
      expect(r.showMs).toBeGreaterThan(0);
      expect(r.waitMs).toBeGreaterThan(0);
      expect(r.capKey).toBe('memory');
    }
    expect(ENGINES.mem.keypad.maxChars).toBeGreaterThanOrEqual(12);
  });

  it('mastery and weak spots are per level', () => {
    const pool = ENGINES.mem.pool('mem-5');
    const log = [...Array(10).fill(att({})), att({ range: 'mem-6', correct: false })];
    expect(masteryOf(pool, log, 10000)).toBe(0.5);
    expect(weakKeys(pool, log, 10000)).toEqual([]);
    expect(weakKeys(pool, [...log, att({ correct: false })], 10000)).toEqual(['5']);
    expect(masteryOf(ENGINES.mem.pool('mem-6'), log, 10000)).toBe(0);
  });

  it('chunks 3s and splits a remainder of 1 into 2 + 2', () => {
    expect(chunkSizes(4)).toEqual([2, 2]);
    expect(chunkSizes(5)).toEqual([3, 2]);
    expect(chunkSizes(7)).toEqual([3, 2, 2]);
    expect(chunkSizes(12)).toEqual([3, 3, 3, 3]);
    for (let n = 1; n <= 12; n++) expect(chunkSizes(n).reduce((s, x) => s + x, 0)).toBe(n);
    expect(chunk(4738291)).toEqual(['473', '82', '91']);
  });

  it('tip counts digits in the right place', () => {
    expect(digitsInPlace(47382915, 47832915)).toBe(6);
    expect(digitsInPlace(12345, null)).toBe(0);
    expect(memTip(47382915, 4738291).steps.at(-1)).toBe('7 of 8 digits in the right place (you typed 7)');
    expect(memTip(12345).steps).toEqual(['Hold 2 chunks, not 5 digits', '123 · 45', 'Say the chunks as numbers while you wait']);
  });

  it('stats per played level', () => {
    const log = [att({}), att({ correct: false }), att({}), att({}), att({ range: 'mem-8', b: 8 })];
    const s = memStats(log);
    expect(s.map((x) => x.level.id)).toEqual(['mem-5', 'mem-8']);
    expect(s[0]).toMatchObject({ answers: 4, recentAccuracy: 0.75, bestRun: 2 });
  });
});
