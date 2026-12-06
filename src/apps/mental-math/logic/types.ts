/** Practice modes. Phase 1 ships 'mul'; 'pct', 'div', 'sq' come in phase 3. */
export type Mode = 'mul' | 'pct' | 'div' | 'sq';

/** One answered problem. Everything else (stats, weak spots, grid, mastery) is derived from the log of these. */
export interface Attempt {
  mode: Mode;
  a: number;
  b: number;
  /** What the user entered; null when time ran out with nothing typed. */
  answer: number | null;
  correct: boolean;
  timeMs: number;
  timed: boolean;
  /** ISO timestamp. */
  date: string;
  /** Range the problem was drawn from (e.g. "10x99"). */
  range: string;
  /** Groups attempts of one 20-problem session (for combos and session comparisons). */
  session: string;
}

export interface Problem {
  mode: Mode;
  /** Operands in display order. */
  a: number;
  b: number;
  answer: number;
  /** Why it was picked: mostly for tests and a subtle label. */
  source: 'random' | 'weak' | 'new';
}
