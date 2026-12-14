import { fastWayMultiply, type FastWay } from '../fastWay';
import { getRange, MUL_RANGES } from '../ranges';
import type { Attempt, Mode, Problem } from '../types';
import { divPool, fastWayDivide } from './divide';
import { mulPool } from './multiply';
import { answerIsPercent, fastWayPercent, fmt, PCT_RANGES, pctExpected, pctIsCorrect, pctPool, pctPrompt } from './percent';
import type { Pool } from './pool';
import { fastWaySquare, sqPool } from './squares';
import { MEM_DEFAULT, MEM_LEVELS, MEM_MAX_DIGITS, memPool, memTip } from './memory';

export interface RangeDef {
  id: string;
  label: string;
  /** Key into prefs.caps / DEFAULT_CAPS. */
  capKey: string;
  /** Short muted note next to the label (e.g. memory timings). */
  hint?: string;
  /** Memory modes: show the problem for showMs, hide it for waitMs, then ask. The cap counts from the ask. */
  showMs?: number;
  waitMs?: number;
}

type ProblemLike = Pick<Problem, 'a' | 'b' | 'variant'>;

/** Everything the screens need to run one mode. */
export interface ModeEngine {
  mode: Mode;
  label: string;
  symbol: string;
  ranges: RangeDef[];
  pool(rangeId: string): Pool;
  prompt(p: ProblemLike): string;
  expected(p: ProblemLike): number;
  isCorrect(p: ProblemLike, value: number): boolean;
  /** Format an answer value for display (adds % where the answer is a percentage). */
  formatAnswer(p: ProblemLike, value: number): string;
  /** The tip shown after a miss. `answer` is what the user typed, when known. */
  fastWay(p: ProblemLike, answer?: number | null): FastWay;
  keypad: { decimal?: boolean; negative?: boolean; maxChars?: number };
  /** The prompt is the answer itself (memory): screens show the answer alone, not "prompt = answer". */
  answerIsPrompt?: boolean;
}

const mulRanges: RangeDef[] = MUL_RANGES.map((r) => ({ id: r.id, label: r.label, capKey: r.id }));
const exact = (v: number, e: number) => v === e;

export const ENGINES: Record<Mode, ModeEngine> = {
  mul: {
    mode: 'mul',
    label: 'Multiply',
    symbol: '×',
    ranges: mulRanges,
    pool: mulPoolFor,
    prompt: (p) => `${p.a} × ${p.b}`,
    expected: (p) => p.a * p.b,
    isCorrect: (p, v) => exact(v, p.a * p.b),
    formatAnswer: (_p, v) => String(v),
    fastWay: (p) => fastWayMultiply(p.a, p.b),
    keypad: {},
  },
  pct: {
    mode: 'pct',
    label: 'Percent',
    symbol: '%',
    ranges: PCT_RANGES.map((r) => ({ id: r.id, label: r.label, capKey: 'percent' })),
    pool: (id) => pctPool(PCT_RANGES.some((r) => r.id === id) ? id : 'pct-mixed'),
    prompt: (p) => pctPrompt(p.variant ?? 'of', p.a, p.b),
    expected: (p) => pctExpected(p.variant ?? 'of', p.a, p.b),
    isCorrect: (p, v) => pctIsCorrect(p.variant ?? 'of', p.a, p.b, v),
    formatAnswer: (p, v) => `${fmt(v)}${answerIsPercent(p.variant ?? 'of') ? '%' : ''}`,
    fastWay: (p) => fastWayPercent(p.variant ?? 'of', p.a, p.b),
    keypad: { decimal: true, negative: true },
  },
  div: {
    mode: 'div',
    label: 'Divide',
    symbol: '÷',
    ranges: mulRanges,
    pool: (id) => divPool(getRange(id)),
    prompt: (p) => `${p.a * p.b} ÷ ${p.a}`,
    expected: (p) => p.b,
    isCorrect: (p, v) => exact(v, p.b),
    formatAnswer: (_p, v) => String(v),
    fastWay: (p) => fastWayDivide(p.a, p.b),
    keypad: {},
  },
  sq: {
    mode: 'sq',
    label: 'Squares',
    symbol: 'x²',
    ranges: [{ id: 'squares', label: '11²–99²', capKey: 'squares' }],
    pool: () => sqPool(),
    prompt: (p) => `${p.a}²`,
    expected: (p) => p.a * p.a,
    isCorrect: (p, v) => exact(v, p.a * p.a),
    formatAnswer: (_p, v) => String(v),
    fastWay: (p) => fastWaySquare(p.a),
    keypad: {},
  },
  mem: {
    mode: 'mem',
    label: 'Memory',
    symbol: '#',
    ranges: MEM_LEVELS.map((l) => ({
      id: l.id,
      label: l.label,
      capKey: 'memory',
      hint: `${l.showMs / 1000}s look · ${l.waitMs / 1000}s wait`,
      showMs: l.showMs,
      waitMs: l.waitMs,
    })),
    pool: memPool,
    prompt: (p) => String(p.a),
    expected: (p) => p.a,
    isCorrect: (p, v) => exact(v, p.a),
    formatAnswer: (_p, v) => String(v),
    fastWay: (p, answer) => memTip(p.a, answer),
    keypad: { maxChars: MEM_MAX_DIGITS },
    answerIsPrompt: true,
  },
};

function mulPoolFor(id: string): Pool {
  return mulPool(getRange(id));
}

export const MODES: Mode[] = ['mul', 'pct', 'div', 'sq', 'mem'];

export function rangeDef(mode: Mode, rangeId: string): RangeDef {
  const e = ENGINES[mode];
  return e.ranges.find((r) => r.id === rangeId) ?? e.ranges[0]!;
}

export const DEFAULT_RANGE: Record<Mode, string> = { mul: '10x10', div: '10x10', sq: 'squares', pct: 'pct-mixed', mem: MEM_DEFAULT };

/** Engine-level view of an attempt (for summaries). */
export const engineFor = (a: Pick<Attempt, 'mode'>) => ENGINES[a.mode];
