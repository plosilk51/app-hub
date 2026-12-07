import type { FastWay } from '../fastWay';
import { pick, randInt, type Rng } from '../rng';
import type { PctVariant, Problem } from '../types';
import type { Pool } from './pool';

/**
 * Percent problems. Operands per variant:
 *  of:      a% of b                     → a·b/100
 *  what:    a is what % of b?           → a/b·100
 *  change:  a → b, percent change?      → (b−a)/a·100 (negative for a decrease)
 *  reverse: after a% change it's b, original? → b / (1 + a/100)
 * Accepted: within ±0.5% of the exact value for "of"/"reverse" (values), and within
 * ±0.5 percentage points for "what"/"change" (answers that are themselves percentages).
 */
export const PCT_VARIANTS: PctVariant[] = ['of', 'what', 'change', 'reverse'];

export const PCT_RANGES: { id: string; label: string; variant?: PctVariant }[] = [
  { id: 'pct-mixed', label: 'Mixed' },
  { id: 'pct-of', label: 'X% of Y', variant: 'of' },
  { id: 'pct-what', label: 'What %', variant: 'what' },
  { id: 'pct-change', label: '% change', variant: 'change' },
  { id: 'pct-reverse', label: 'Reverse', variant: 'reverse' },
];

export function pctExpected(v: PctVariant, a: number, b: number): number {
  switch (v) {
    case 'of':
      return (a * b) / 100;
    case 'what':
      return (a / b) * 100;
    case 'change':
      return ((b - a) / a) * 100;
    case 'reverse':
      return (b * 100) / (100 + a);
  }
}

export const answerIsPercent = (v: PctVariant) => v === 'what' || v === 'change';

export function pctIsCorrect(v: PctVariant, a: number, b: number, value: number): boolean {
  const e = pctExpected(v, a, b);
  const tol = answerIsPercent(v) ? 0.5 : 0.005 * Math.abs(e);
  return Math.abs(value - e) <= tol + 1e-9;
}

/** Up to 2 decimals, trailing zeros dropped. */
export function fmt(n: number): string {
  const r = Math.round(n * 100) / 100;
  const s = (Object.is(r, -0) ? 0 : r).toLocaleString('en-US', { maximumFractionDigits: 2, useGrouping: false });
  return s.replace('-', '−'); // typographic minus
}
const signed = (p: number) => (p > 0 ? `+${fmt(p)}` : fmt(p));

export function pctPrompt(v: PctVariant, a: number, b: number): string {
  switch (v) {
    case 'of':
      return `${fmt(a)}% of ${b}`;
    case 'what':
      return `${a} is what % of ${b}?`;
    case 'change':
      return `${a} → ${b}, % change?`;
    case 'reverse':
      return `${signed(a)}% gives ${b}. Original?`;
  }
}

const FRIENDLY = [5, 10, 12.5, 15, 20, 25, 30, 40, 45, 50, 60, 70, 75, 80, 90];
const REVERSE_P = [5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100, -10, -15, -20, -25, -40, -50];

export function generatePct(v: PctVariant, rng: Rng): { a: number; b: number } {
  switch (v) {
    case 'of': {
      const a = rng() < 0.5 ? pick(rng, FRIENDLY) : randInt(rng, 1, 99);
      const b = rng() < 0.5 ? randInt(rng, 2, 90) * 10 : randInt(rng, 11, 499);
      return { a, b };
    }
    case 'what': {
      const b = rng() < 0.5 ? randInt(rng, 2, 40) * 10 : randInt(rng, 12, 400);
      const p = rng() < 0.5 ? pick(rng, FRIENDLY) : randInt(rng, 1, 150);
      return { a: Math.max(1, Math.round((b * p) / 100)), b };
    }
    case 'change': {
      const a = rng() < 0.5 ? randInt(rng, 2, 50) * 10 : randInt(rng, 20, 500);
      const p = randInt(rng, 5, 90) * (rng() < 0.5 ? -1 : 1);
      let b = Math.round(a * (1 + p / 100));
      if (b === a) b = a + 1;
      return { a, b };
    }
    case 'reverse': {
      const p = pick(rng, REVERSE_P);
      const original = randInt(rng, 1, 25) * 20;
      return { a: p, b: (original * (100 + p)) / 100 };
    }
  }
}

export function pctPool(rangeId: string): Pool {
  const variant = PCT_RANGES.find((r) => r.id === rangeId)?.variant;
  const make = (v: PctVariant, a: number, b: number, source: Problem['source']): Problem => ({
    mode: 'pct', variant: v, a, b, answer: pctExpected(v, a, b), source,
  });
  return {
    mode: 'pct',
    rangeId,
    owns: (a) => a.mode === 'pct' && !!a.variant && (!variant || a.variant === variant),
    keyOf: (p) => `${p.variant}:${p.a}:${p.b}`,
    fromKey: (key, source) => {
      const [v, a, b] = key.split(':');
      return make(v as PctVariant, Number(a), Number(b), source);
    },
    random: (rng) => {
      const v = variant ?? pick(rng, PCT_VARIANTS);
      const { a, b } = generatePct(v, rng);
      return make(v, a, b, 'random');
    },
  };
}

// ---------------------------------------------------------------- fast ways

const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : Math.abs(x));
/** Percent → simplest fraction, when it is a handy one (denominator ≤ 10, or a unit fraction like 1/20). */
function niceFraction(p: number): [number, number] | null {
  const scaled = Math.round(p * 10);
  if (Math.abs(scaled - p * 10) > 1e-9) return null;
  const g = gcd(scaled, 1000);
  const [n, d] = [scaled / g, 1000 / g];
  return d > 1 && (d <= 10 || (n === 1 && d <= 20)) ? [n, d] : null;
}

function percentOf(x: number, y: number, allowSwap = true): FastWay {
  const isFriendly = (p: number) => niceFraction(p) !== null || p % 10 === 0;
  // x% of y = y% of x, when y is the easier percentage.
  if (allowSwap && Number.isInteger(y) && y <= 100 && !isFriendly(x) && isFriendly(y)) {
    const inner = percentOf(y, x, false);
    return { method: 'Swap: x% of y = y% of x', steps: [`${fmt(x)}% of ${y} = ${y}% of ${fmt(x)}`, ...inner.steps], result: inner.result };
  }
  const frac = niceFraction(x);
  if (frac) {
    const [n, d] = frac;
    const part = y / d;
    const result = part * n;
    return {
      method: 'Fraction equivalent',
      steps: [`${fmt(x)}% = ${n}/${d}`, `${y} ÷ ${d} = ${fmt(part)}`, ...(n === 1 ? [] : [`${fmt(part)} × ${n} = ${fmt(result)}`])],
      result,
    };
  }
  // Build from 10%, 5% and 1%.
  const ten = y / 10;
  const one = y / 100;
  const tens = Math.floor(x / 10);
  let rest = x - tens * 10;
  const steps = [`10% of ${y} = ${fmt(ten)}`];
  let result = 0;
  const parts: string[] = [];
  if (tens) {
    const v = ten * tens;
    if (tens > 1) steps.push(`${tens * 10}% = ${fmt(ten)} × ${tens} = ${fmt(v)}`);
    result += v;
    parts.push(fmt(v));
  }
  if (rest >= 5) {
    const five = ten / 2;
    steps.push(`5% = half of 10% = ${fmt(five)}`);
    result += five;
    parts.push(fmt(five));
    rest -= 5;
  }
  if (rest > 0) {
    const v = one * rest;
    steps.push(rest === 1 ? `1% = ${fmt(one)}` : `1% = ${fmt(one)}, × ${fmt(rest)} = ${fmt(v)}`);
    result += v;
    parts.push(fmt(v));
  }
  if (parts.length > 1) steps.push(`${parts.join(' + ')} = ${fmt(result)}`);
  return { method: 'Build from 10%, 5% and 1%', steps, result };
}

function whatPercent(a: number, b: number): FastWay {
  const result = (a / b) * 100;
  if (100 % b === 0) {
    const k = 100 / b;
    return { method: 'Scale to 100', steps: [`× ${k} top and bottom: ${a}/${b} = ${a * k}/100`, `= ${fmt(result)}%`], result };
  }
  const g = gcd(a, b);
  const [n, d] = [a / g, b / g];
  if (d <= 20 && 100 % d === 0) {
    return { method: 'Simplify the fraction', steps: [`${a}/${b} = ${n}/${d}`, `1/${d} = ${100 / d}%`, `${n} × ${100 / d}% = ${fmt(result)}%`], result };
  }
  const one = b / 100;
  return {
    method: 'Use 1%',
    steps: [`1% of ${b} = ${fmt(one)}`, `${a} ÷ ${fmt(one)} = ${fmt(result)}`, `→ ${fmt(result)}%`],
    result,
  };
}

function percentChange(a: number, b: number): FastWay {
  const diff = b - a;
  const inner = whatPercent(Math.abs(diff), a);
  const result = (diff / a) * 100;
  return {
    method: 'Change ÷ start',
    steps: [`Change: ${b} − ${a} = ${fmt(diff)}`, `${Math.abs(diff)} is what % of ${a}?`, ...inner.steps, `${diff < 0 ? 'Down' : 'Up'} → ${fmt(result)}%`],
    result,
  };
}

function reverse(p: number, n: number): FastWay {
  const total = 100 + p;
  const result = (n * 100) / total;
  const g = gcd(total, 100);
  const [num, den] = [total / g, 100 / g];
  if (den > 1 && den <= 20) {
    return {
      method: 'Undo with a fraction',
      steps: [`${n} is ${total}% of the original = ${num}/${den}`, `Original = ${n} ÷ ${num} × ${den}`, `${n} ÷ ${num} = ${fmt(n / num)}`, `× ${den} = ${fmt(result)}`],
      result,
    };
  }
  const one = n / total;
  return {
    method: 'Find 1%',
    steps: [`${n} is ${total}% of the original`, `1% = ${n} ÷ ${total} = ${fmt(one)}`, `100% = ${fmt(result)}`],
    result,
  };
}

export function fastWayPercent(v: PctVariant, a: number, b: number): FastWay {
  switch (v) {
    case 'of':
      return percentOf(a, b);
    case 'what':
      return whatPercent(a, b);
    case 'change':
      return percentChange(a, b);
    case 'reverse':
      return reverse(a, b);
  }
}
