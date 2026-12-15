/** Pure geometry for the board: edge paths, child placement, fit and zoom maths. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Point {
  x: number;
  y: number;
}
/** Screen = world × k + (tx, ty). */
export interface View {
  k: number;
  tx: number;
  ty: number;
}
export interface Size {
  w: number;
  h: number;
}

export const MIN_ZOOM = 0.3;
export const MAX_ZOOM = 2.5;
export const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k));

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * A soft cubic Bézier from parent `a` to child `b`. Vertical (bottom-centre → top-centre) unless the child is
 * mostly beside the parent, then side to side (right edge → left edge). Mirrors when the child is above/left.
 */
export interface Curve {
  x1: number;
  y1: number;
  c1x: number;
  c1y: number;
  c2x: number;
  c2y: number;
  x2: number;
  y2: number;
}

/**
 * A soft cubic Bézier from parent `a` to child `b`. Vertical (bottom-centre → top-centre) unless the child is
 * mostly beside the parent, then side to side (right edge → left edge). Mirrors when the child is above/left.
 */
export function edgeCurve(a: Rect, b: Rect): Curve {
  const ac = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
  const bc = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  const dx = bc.x - ac.x;
  const dy = bc.y - ac.y;
  if (Math.abs(dy) >= Math.abs(dx) * 0.45) {
    const down = dy >= 0;
    const y1 = down ? a.y + a.h : a.y;
    const y2 = down ? b.y : b.y + b.h;
    const m = (y2 - y1) / 2;
    return { x1: ac.x, y1, c1x: ac.x, c1y: y1 + m, c2x: bc.x, c2y: y2 - m, x2: bc.x, y2 };
  }
  const right = dx >= 0;
  const x1 = right ? a.x + a.w : a.x;
  const x2 = right ? b.x : b.x + b.w;
  const m = (x2 - x1) / 2;
  return { x1, y1: ac.y, c1x: x1 + m, c1y: ac.y, c2x: x2 - m, c2y: bc.y, x2, y2: bc.y };
}

export function edgePath(a: Rect, b: Rect): string {
  const c = edgeCurve(a, b);
  return `M${r1(c.x1)} ${r1(c.y1)}C${r1(c.c1x)} ${r1(c.c1y)} ${r1(c.c2x)} ${r1(c.c2y)} ${r1(c.x2)} ${r1(c.y2)}`;
}

/** The point at `t` (0 = start, 1 = end) along the line from `a` to `b`. */
export function edgePointAt(a: Rect, b: Rect, t: number): Point {
  const c = edgeCurve(a, b);
  const u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
  return {
    x: w[0] * c.x1 + w[1] * c.c1x + w[2] * c.c2x + w[3] * c.x2,
    y: w[0] * c.y1 + w[1] * c.c1y + w[2] * c.c2y + w[3] * c.y2,
  };
}

/** The point halfway along the line from `a` to `b`. */
export const edgeMidpoint = (a: Rect, b: Rect): Point => edgePointAt(a, b, 0.5);

/** Where the n-th new child goes: about 60px under the parent, spread sideways three per row. */
export function childPosition(parent: Rect, siblingIndex: number): Point {
  return {
    x: Math.round(parent.x + ((siblingIndex % 3) - 1) * 130 + 20),
    y: Math.round(parent.y + parent.h + 60 + Math.floor(siblingIndex / 3) * 60),
  };
}

export function boundsOf(rects: readonly Rect[]): Rect | null {
  if (!rects.length) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const r of rects) {
    x0 = Math.min(x0, r.x);
    y0 = Math.min(y0, r.y);
    x1 = Math.max(x1, r.x + r.w);
    y1 = Math.max(y1, r.y + r.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Scale and centre everything (0.4×–1.2×), leaving room at the top for the legend strip. */
export function fitView(rects: readonly Rect[], viewport: Size): View {
  const b = boundsOf(rects);
  if (!b) return { k: 1, tx: 20, ty: 60 };
  const bw = Math.max(b.w, 1);
  const bh = Math.max(b.h, 1);
  const k = Math.max(0.4, Math.min(1.2, (viewport.w - 28) / bw, (viewport.h - 130) / bh));
  return {
    k,
    tx: (viewport.w - bw * k) / 2 - b.x * k,
    ty: Math.max(54, (viewport.h - 60 - bh * k) / 2 + 20) - b.y * k,
  };
}

/** Zoom to `nextK` (clamped) keeping the screen point (px, py) fixed. */
export function zoomAt(v: View, px: number, py: number, nextK: number): View {
  const k = clampZoom(nextK);
  return { k, tx: px - ((px - v.tx) * k) / v.k, ty: py - ((py - v.ty) * k) / v.k };
}

/** Put a rect in the middle of the visible band (top `visibleH` px of the viewport), zoomed to at least 0.85. */
export function focusView(v: View, r: Rect, viewportW: number, visibleH: number): View {
  const k = clampZoom(Math.max(v.k, 0.85));
  return { k, tx: viewportW / 2 - (r.x + r.w / 2) * k, ty: visibleH / 2 - (r.y + r.h / 2) * k };
}

export const toWorld = (v: View, p: Point): Point => ({ x: (p.x - v.tx) / v.k, y: (p.y - v.ty) / v.k });
