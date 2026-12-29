/** A multiplication range: a ∈ [aMin, aMax], b ∈ [bMin, bMax]. Cells are unordered pairs. */
export interface MulRange {
  id: string;
  label: string;
  a: [number, number];
  b: [number, number];
  /** Default time cap in ms. */
  capMs: number;
}

export const MUL_RANGES: MulRange[] = [
  { id: '10x10', label: '10×10', a: [2, 10], b: [2, 10], capMs: 3000 },
  { id: '12x12', label: '12×12', a: [2, 12], b: [2, 12], capMs: 4000 },
  { id: '10x50', label: '10×50', a: [2, 10], b: [2, 50], capMs: 6000 },
  { id: '10x99', label: '10×99', a: [2, 10], b: [2, 99], capMs: 8000 },
  { id: '99x99', label: '99×99', a: [11, 99], b: [11, 99], capMs: 25000 },
];

/** Caps for the other modes (memory: typing time after the wait), keyed like ranges so all caps live in one settings map. */
export const OTHER_CAPS: Record<string, number> = { squares: 10000, percent: 15000, memory: 10000 };

export const DEFAULT_CAPS: Record<string, number> = {
  ...Object.fromEntries(MUL_RANGES.map((r) => [r.id, r.capMs])),
  ...OTHER_CAPS,
};

export function getRange(id: string): MulRange {
  return MUL_RANGES.find((r) => r.id === id) ?? MUL_RANGES[0]!;
}

/** Unordered cell key: 7×8 and 8×7 are the same cell. */
export const cellKey = (a: number, b: number) => (a <= b ? `${a}x${b}` : `${b}x${a}`);

const cellCache = new Map<string, string[]>();
/** Every distinct cell in the range. */
export function rangeCells(r: MulRange): string[] {
  let cells = cellCache.get(r.id);
  if (!cells) {
    const set = new Set<string>();
    for (let a = r.a[0]; a <= r.a[1]; a++) for (let b = r.b[0]; b <= r.b[1]; b++) set.add(cellKey(a, b));
    cells = [...set];
    cellCache.set(r.id, cells);
  }
  return cells;
}

export function inRange(r: MulRange, a: number, b: number): boolean {
  const fits = (x: number, y: number) => x >= r.a[0] && x <= r.a[1] && y >= r.b[0] && y <= r.b[1];
  return fits(a, b) || fits(b, a);
}

export function parseCell(key: string): [number, number] {
  const [a, b] = key.split('x').map(Number);
  return [a!, b!];
}
