import { MUL_RANGES, cellKey } from './ranges';
import { median } from './stats';
import type { Attempt } from './types';

/** Grid axis: 2..99 (1× is trivial and not practised). */
export const GRID_MIN = 2;
export const GRID_MAX = 99;

/** Speed buckets, fastest first. -1 = unseen. Ratios are median correct time ÷ the cell's cap. */
export const SPEED_BUCKETS = [
  { max: 0.25, label: 'Under ¼ of the limit' },
  { max: 0.5, label: 'Under ½ of the limit' },
  { max: 0.75, label: 'Under ¾ of the limit' },
  { max: 1, label: 'Within the limit' },
  { max: Infinity, label: 'Over the limit or never right' },
] as const;

export interface CellStat {
  key: string;
  attempts: number;
  /** Median time of correct answers, null if never answered correctly. */
  medianMs: number | null;
  lastCorrect: boolean;
  capMs: number;
  /** 0 (fastest) .. 4 (slow / never right); -1 unseen. */
  bucket: number;
}

/** The smallest multiply range containing a×b decides the cell's time cap. */
export function naturalRangeId(a: number, b: number): string {
  const r = MUL_RANGES.find((r) => {
    const fits = (x: number, y: number) => x >= r.a[0] && x <= r.a[1] && y >= r.b[0] && y <= r.b[1];
    return fits(a, b) || fits(b, a);
  });
  return (r ?? MUL_RANGES[MUL_RANGES.length - 1]!).id;
}

export function bucketFor(medianMs: number | null, capMs: number): number {
  if (medianMs === null) return SPEED_BUCKETS.length - 1;
  const ratio = medianMs / capMs;
  return SPEED_BUCKETS.findIndex((b) => ratio <= b.max);
}

/** Per-cell stats from multiplication attempts. */
export function cellStats(attempts: Attempt[], capFor: (rangeId: string) => number): Map<string, CellStat> {
  const groups = new Map<string, Attempt[]>();
  for (const a of attempts) {
    if (a.mode !== 'mul') continue;
    const k = cellKey(a.a, a.b);
    let g = groups.get(k);
    if (!g) groups.set(k, (g = []));
    g.push(a);
  }
  const out = new Map<string, CellStat>();
  for (const [key, list] of groups) {
    const first = list[0]!;
    const capMs = capFor(naturalRangeId(first.a, first.b));
    const medianMs = median(list.filter((a) => a.correct).map((a) => a.timeMs));
    out.set(key, { key, attempts: list.length, medianMs, lastCorrect: list.at(-1)!.correct, capMs, bucket: bucketFor(medianMs, capMs) });
  }
  return out;
}

/** Tens groups for the zoomed-out view: 2–9, 10–19, …, 90–99. */
export const GROUPS: [number, number][] = Array.from({ length: 10 }, (_, g) => [Math.max(GRID_MIN, g * 10), g * 10 + 9]);

export interface BlockStat {
  row: number;
  col: number;
  seen: number;
  total: number;
  /** Median of the seen cells' median ratios → bucket; -1 when nothing seen. */
  bucket: number;
}

/** Aggregate a 10×10 grid of blocks (symmetric: a×b and b×a share a cell). */
export function blockStats(cells: Map<string, CellStat>): BlockStat[] {
  const out: BlockStat[] = [];
  GROUPS.forEach(([r0, r1], row) =>
    GROUPS.forEach(([c0, c1], col) => {
      let seen = 0;
      let total = 0;
      const ratios: number[] = [];
      for (let a = r0; a <= r1; a++)
        for (let b = c0; b <= c1; b++) {
          total++;
          const s = cells.get(cellKey(a, b));
          if (!s) continue;
          seen++;
          ratios.push(s.medianMs === null ? Infinity : s.medianMs / s.capMs);
        }
      const m = median(ratios);
      out.push({ row, col, seen, total, bucket: m === null ? -1 : SPEED_BUCKETS.findIndex((b) => m <= b.max) });
    }),
  );
  return out;
}

/** Share of distinct cells in the 2..99 grid answered at least once. */
export function gridSeenShare(cells: Map<string, CellStat>): number {
  const n = GRID_MAX - GRID_MIN + 1;
  return cells.size / ((n * (n + 1)) / 2);
}
