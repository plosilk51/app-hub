import type { FastWay } from '../fastWay';
import { randInt, type Rng } from '../rng';
import type { Attempt, Problem } from '../types';
import type { Pool } from './pool';

/**
 * Number memory: a number is shown for `showMs`, hidden for `waitMs`, then typed from memory.
 * Operands: a = the number, b = its digit count. The first digit is never 0, so the typed
 * number and its length round-trip exactly (12 digits stay far below 2^53).
 *
 * Difficulty rises with three levers at once: more digits, less time to look, a longer wait.
 * Level 2 is the requested default (5 s look, 5 s wait).
 */
export interface MemLevel {
  id: string;
  label: string;
  digits: number;
  showMs: number;
  waitMs: number;
}

export const MEM_LEVELS: MemLevel[] = [
  { id: 'mem-4', label: '4 digits', digits: 4, showMs: 5000, waitMs: 3000 },
  { id: 'mem-5', label: '5 digits', digits: 5, showMs: 5000, waitMs: 5000 },
  { id: 'mem-6', label: '6 digits', digits: 6, showMs: 5000, waitMs: 5000 },
  { id: 'mem-7', label: '7 digits', digits: 7, showMs: 5000, waitMs: 8000 },
  { id: 'mem-8', label: '8 digits', digits: 8, showMs: 4000, waitMs: 10000 },
  { id: 'mem-9', label: '9 digits', digits: 9, showMs: 4000, waitMs: 12000 },
  { id: 'mem-10', label: '10 digits', digits: 10, showMs: 4000, waitMs: 15000 },
  { id: 'mem-12', label: '12 digits', digits: 12, showMs: 4500, waitMs: 20000 },
];

export const MEM_DEFAULT = 'mem-5';
export const MEM_MAX_DIGITS = Math.max(...MEM_LEVELS.map((l) => l.digits));

export function memLevel(id: string): MemLevel {
  return MEM_LEVELS.find((l) => l.id === id) ?? MEM_LEVELS.find((l) => l.id === MEM_DEFAULT)!;
}

/** A random number with exactly `digits` digits (first digit 1–9). */
export function randomNumber(rng: Rng, digits: number): number {
  let s = String(randInt(rng, 1, 9));
  for (let i = 1; i < digits; i++) s += String(randInt(rng, 0, 9));
  return Number(s);
}

/**
 * Every level is an open pool (no finite grid), so mastery = share of the last 20 answers in that level
 * right within the cap. A level has a single cell ("<digits>"): when the last answer was wrong it is a
 * weak spot, and a weak-spot pick is simply a fresh number of the same length.
 */
export function memPool(rangeId: string): Pool {
  const level = memLevel(rangeId);
  const make = (source: Problem['source'], rng: Rng): Problem => {
    const n = randomNumber(rng, level.digits);
    return { mode: 'mem', a: n, b: level.digits, answer: n, source };
  };
  return {
    mode: 'mem',
    rangeId: level.id,
    owns: (a) => a.mode === 'mem' && a.range === level.id,
    keyOf: (p) => String(p.b),
    fromKey: (_key, source, rng) => make(source, rng),
    random: (rng) => make('random', rng),
  };
}

/** Chunk sizes for n digits: threes, with a remainder of 1 split as 2 + 2 (7 → 3·2·2, 4 → 2·2). */
export function chunkSizes(n: number): number[] {
  if (n <= 3) return [n];
  const r = n % 3;
  if (r === 0) return Array<number>(n / 3).fill(3);
  if (r === 2) return [...Array<number>((n - 2) / 3).fill(3), 2];
  return [...Array<number>((n - 4) / 3).fill(3), 2, 2];
}

export function chunk(n: number): string[] {
  const s = String(n);
  const out: string[] = [];
  let i = 0;
  for (const size of chunkSizes(s.length)) {
    out.push(s.slice(i, i + size));
    i += size;
  }
  return out;
}

/** How many digits of `answer` match `target` at the same position. */
export function digitsInPlace(target: number, answer: number | null): number {
  if (answer === null) return 0;
  const t = String(target);
  const a = String(answer);
  let k = 0;
  for (let i = 0; i < t.length; i++) if (t[i] === a[i]) k++;
  return k;
}

/** The "fast way" for a missed number: hold it as a few chunks, and say how close the answer was. */
export function memTip(target: number, answer?: number | null): FastWay {
  const parts = chunk(target);
  const len = String(target).length;
  const steps = [`Hold ${parts.length} chunks, not ${len} digits`, parts.join(' · '), 'Say the chunks as numbers while you wait'];
  if (answer !== undefined && answer !== null) {
    const got = String(answer).length;
    steps.push(`${digitsInPlace(target, answer)} of ${len} digits in the right place${got !== len ? ` (you typed ${got})` : ''}`);
  }
  return { method: 'Chunk it', steps, result: target };
}

export interface MemLevelStats {
  level: MemLevel;
  answers: number;
  /** Share right among the last 20 answers of this level (null when unplayed). */
  recentAccuracy: number | null;
  /** Longest run of right answers in a row in this level. */
  bestRun: number;
}

/** Per-level summary for the Stats screen, only for levels that were played. */
export function memStats(attempts: Attempt[], window = 20): MemLevelStats[] {
  const out: MemLevelStats[] = [];
  for (const level of MEM_LEVELS) {
    const mine = attempts.filter((a) => a.mode === 'mem' && a.range === level.id);
    if (!mine.length) continue;
    const recent = mine.slice(-window);
    let run = 0;
    let bestRun = 0;
    for (const a of mine) bestRun = Math.max(bestRun, (run = a.correct ? run + 1 : 0));
    out.push({ level, answers: mine.length, recentAccuracy: recent.filter((a) => a.correct).length / recent.length, bestRun });
  }
  return out;
}
