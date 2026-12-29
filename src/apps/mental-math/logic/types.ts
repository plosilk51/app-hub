/** Practice modes. */
export type Mode = 'mul' | 'pct' | 'div' | 'sq' | 'mem';

/** Percent problem types. */
export type PctVariant = 'of' | 'what' | 'change' | 'reverse';

/**
 * One answered problem. Everything else (stats, weak spots, grid, mastery) is derived from the log of these.
 * Operand meaning per mode:
 *  - mul: a × b
 *  - div: (a·b) ÷ a = b  (a = divisor, b = quotient)
 *  - sq:  a² (b = a)
 *  - pct: see percent.ts (variant says which of the four types)
 *  - mem: a = the number to remember, b = its digit count (timeMs = typing time, after the wait)
 */
export interface Attempt {
  mode: Mode;
  a: number;
  b: number;
  /** Percent problems only. Optional so v1 records stay valid. */
  variant?: PctVariant;
  /** What the user entered; null when time ran out with nothing typed. */
  answer: number | null;
  correct: boolean;
  timeMs: number;
  timed: boolean;
  /** ISO timestamp. */
  date: string;
  /** Range the problem was drawn from (e.g. "10x99", "squares", "pct-mixed"). */
  range: string;
  /** Groups attempts of one 20-problem session (for combos and session comparisons). */
  session: string;
  /** Set on answers from a one-minute sprint (logic/sprint.ts). Optional, so older records stay valid. */
  sprint?: true;
}

export interface Problem {
  mode: Mode;
  /** Operands in display order (see Attempt). */
  a: number;
  b: number;
  variant?: PctVariant;
  /** Exact expected answer. */
  answer: number;
  /** Why it was picked. */
  source: 'random' | 'weak' | 'new';
}
