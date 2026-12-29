import type { Edge, Item } from '../types';
import { boundsOf, edgeCurve, type Rect } from './layout';
import { PAGE, SWATCH } from './palette';
import type { ItemStatsLike } from './snapshotTypes';

/** Measures the width of `text` in CSS px for a CSS `font` string. */
export type Measure = (text: string, font: string) => number;

export const FONTS = {
  goal: "600 19px 'Source Serif 4', Georgia, serif",
  step: "600 15px 'Instrument Sans', system-ui, sans-serif",
  task: "400 14px 'Instrument Sans', system-ui, sans-serif",
  small: "600 12px 'Instrument Sans', system-ui, sans-serif",
};

/** Box metrics, mirroring lb.css: padding, min/max width, line height. */
const SPEC = {
  goal: { font: FONTS.goal, padX: 16, padY: 12, minW: 150, maxW: 220, lineH: 23, extra: 21 },
  step: { font: FONTS.step, padX: 12, padY: 10, minW: 100, maxW: 160, lineH: 19, extra: 19 },
  task: { font: FONTS.task, padX: 0, padY: 10, minW: 0, maxW: 175, lineH: 18, extra: 0 },
  list: { font: FONTS.step, padX: 12, padY: 10, minW: 140, maxW: 200, lineH: 19, extra: 0 },
};
const ROW_FONT = FONTS.task;
const ROW_LINE = 18;
const ROW_PAD = 8;
const ROW_LEFT = 26; // row checkbox + gap
const OR_TAG = 20; // the either/or tag line under the title
const TASK_LEFT = 42; // checkbox column + border
const TASK_RIGHT = 14;

export interface BoxLayout {
  item: Item;
  rect: Rect;
  lines: string[];
  /** List rows, word-wrapped. */
  rows?: { done: boolean; lines: string[] }[];
}

/** Word-wraps `text` to `maxW` px. Very long words are left on their own line. */
export function wrap(text: string, maxW: number, font: string, measure: Measure): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let cur = words[0] as string;
  for (const w of words.slice(1)) {
    const next = `${cur} ${w}`;
    if (measure(next, font) <= maxW) cur = next;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  lines.push(cur);
  return lines;
}

/** Works out each item's box (size like the app's CSS) from its text. */
export function layoutBoxes(items: readonly Item[], stats: (id: string) => ItemStatsLike, measure: Measure): BoxLayout[] {
  return items.map((item) => {
    const s = SPEC[item.kind];
    if (item.kind === 'task') {
      const inner = s.maxW - TASK_LEFT - TASK_RIGHT;
      const lines = wrap(item.title, inner, s.font, measure);
      const textW = Math.max(...lines.map((l) => measure(l, s.font)));
      const w = Math.ceil(TASK_LEFT + textW + TASK_RIGHT);
      const h = Math.max(44, s.padY * 2 + lines.length * s.lineH + 4 + (stats(item.id).choice ? OR_TAG - 4 : 0));
      return { item, rect: { x: item.x, y: item.y, w, h }, lines };
    }
    const inner = s.maxW - s.padX * 2 - 4;
    const lines = wrap(item.title, inner, s.font, measure);
    const st = stats(item.id);
    const tag = st.choice ? OR_TAG : 0;
    if (item.kind === 'list') {
      const rows = item.list.map((r) => ({ done: r.done, lines: wrap(r.text, inner - ROW_LEFT, ROW_FONT, measure) }));
      const widths = [
        ...lines.map((l) => measure(l, s.font)),
        ...rows.flatMap((r) => r.lines.map((l) => ROW_LEFT + measure(l, ROW_FONT))),
      ];
      const w = Math.ceil(Math.min(s.maxW, Math.max(s.minW, Math.max(...widths) + s.padX * 2 + 4)));
      const rowsH = rows.length ? rows.reduce((n, r) => n + r.lines.length * ROW_LINE + ROW_PAD, 4) : ROW_LINE + ROW_PAD;
      const h = Math.ceil(s.padY * 2 + 4 + lines.length * s.lineH + tag + rowsH);
      return { item, rect: { x: item.x, y: item.y, w, h }, lines, rows };
    }
    const textW = Math.max(...lines.map((l) => measure(l, s.font)));
    const w = Math.ceil(Math.min(s.maxW, Math.max(s.minW, textW + s.padX * 2 + 4)));
    const hasProgress = st.total > 0;
    const h = Math.ceil(s.padY * 2 + lines.length * s.lineH + tag + (hasProgress ? s.extra : 0) + (item.kind === 'step' ? 4 : 0));
    return { item, rect: { x: item.x, y: item.y, w, h }, lines };
  });
}

const MARGIN = 24;

/** Draws one page of the board on a 2D canvas context, light theme. Returns nothing; size the canvas with `pictureSize`. */
export function pictureSize(boxes: readonly BoxLayout[], scale: number) {
  const b = boundsOf(boxes.map((x) => x.rect)) ?? { x: 0, y: 0, w: 100, h: 60 };
  return { w: Math.ceil((b.w + MARGIN * 2) * scale), h: Math.ceil((b.h + MARGIN * 2) * scale), origin: { x: b.x - MARGIN, y: b.y - MARGIN } };
}

function roundRect(ctx: CanvasRenderingContext2D, r: Rect, radius: number) {
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, radius);
}

/** Runs `draw` clipped to the bottom-right half of `r` (split corner to corner), for half colours. */
function inSecondHalf(ctx: CanvasRenderingContext2D, r: Rect, draw: () => void) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r.x + r.w, r.y);
  ctx.lineTo(r.x + r.w, r.y + r.h);
  ctx.lineTo(r.x, r.y + r.h);
  ctx.closePath();
  ctx.clip();
  draw();
  ctx.restore();
}

/** Outline in the item's colour (key `tl` or `gl`), split in two when it has a second colour. */
function outline(ctx: CanvasRenderingContext2D, item: Item, rect: Rect, radius: number, key: 'tl' | 'gl') {
  const inner = { x: rect.x + 1, y: rect.y + 1, w: rect.w - 2, h: rect.h - 2 };
  ctx.lineWidth = 2;
  ctx.strokeStyle = SWATCH[item.color][key];
  roundRect(ctx, inner, radius);
  ctx.stroke();
  const c2 = item.color2;
  if (c2) {
    inSecondHalf(ctx, rect, () => {
      ctx.strokeStyle = SWATCH[c2][key];
      roundRect(ctx, inner, radius);
      ctx.stroke();
    });
  }
}

function checkbox(ctx: CanvasRenderingContext2D, cb: Rect, done: boolean, colour: string) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  roundRect(ctx, cb, cb.w > 16 ? 5 : 4);
  if (!done) {
    ctx.stroke();
    return;
  }
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.strokeStyle = PAGE.bg;
  ctx.lineWidth = 2.5;
  const u = cb.w / 18;
  ctx.beginPath();
  ctx.moveTo(cb.x + 4 * u, cb.y + 9.5 * u);
  ctx.lineTo(cb.x + 7.5 * u, cb.y + 13 * u);
  ctx.lineTo(cb.x + 14 * u, cb.y + 5 * u);
  ctx.stroke();
}

function orTag(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, colour: string, maxW: number) {
  ctx.fillStyle = colour;
  ctx.font = FONTS.small;
  ctx.globalAlpha *= 0.85;
  let t = text;
  if (ctx.measureText(t).width > maxW) {
    while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1);
    t = `${t.trimEnd()}…`;
  }
  ctx.fillText(t, x, y);
  ctx.globalAlpha /= 0.85;
}

export function drawPicture(
  ctx: CanvasRenderingContext2D,
  boxes: readonly BoxLayout[],
  edges: readonly Edge[],
  stats: (id: string) => ItemStatsLike,
  scale: number,
  edgeKind: (e: Edge) => 'or' | 'off' | undefined = () => undefined,
) {
  const { w, h, origin } = pictureSize(boxes, scale);
  ctx.fillStyle = PAGE.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-origin.x, -origin.y);

  const byId = new Map(boxes.map((b) => [b.item.id, b]));
  ctx.strokeStyle = PAGE.line;
  ctx.lineWidth = 1.75;
  ctx.lineCap = 'round';
  for (const e of edges) {
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    if (!a || !b) continue;
    const c = edgeCurve(a.rect, b.rect);
    const k = edgeKind(e);
    ctx.setLineDash(k ? [6, 5] : []);
    ctx.globalAlpha = k === 'off' ? 0.35 : 1;
    ctx.beginPath();
    ctx.moveTo(c.x1, c.y1);
    ctx.bezierCurveTo(c.c1x, c.c1y, c.c2x, c.c2y, c.x2, c.y2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  ctx.textBaseline = 'top';
  for (const { item, rect, lines, rows } of boxes) {
    const sw = SWATCH[item.color];
    const st = stats(item.id);
    const spec = SPEC[item.kind];
    ctx.globalAlpha = st.aside ? 0.4 : 1;
    const base = ctx.globalAlpha;
    if (item.kind === 'goal') {
      ctx.fillStyle = sw.gf;
      roundRect(ctx, rect, 16);
      ctx.fill();
      const c2 = item.color2;
      if (c2) {
        inSecondHalf(ctx, rect, () => {
          ctx.fillStyle = SWATCH[c2].gf;
          roundRect(ctx, rect, 16);
          ctx.fill();
        });
      }
      ctx.fillStyle = sw.gt;
      ctx.font = spec.font;
      lines.forEach((l, i) => ctx.fillText(l, rect.x + spec.padX, rect.y + spec.padY + i * spec.lineH));
      const tagY = rect.y + spec.padY + lines.length * spec.lineH + 4;
      if (st.choice) orTag(ctx, st.choice, rect.x + spec.padX, tagY, sw.gt, rect.w - spec.padX * 2);
      if (st.total) {
        const y = rect.y + spec.padY + lines.length * spec.lineH + 10 + (st.choice ? OR_TAG : 0);
        const label = `${st.done}/${st.total}`;
        ctx.font = FONTS.small;
        const lw = ctx.measureText(label).width;
        const barW = rect.w - spec.padX * 2 - lw - 8;
        ctx.globalAlpha = base * 0.22;
        ctx.fillRect(rect.x + spec.padX, y, barW, 5);
        ctx.globalAlpha = base;
        ctx.fillStyle = sw.gl;
        ctx.fillRect(rect.x + spec.padX, y, (barW * st.done) / st.total, 5);
        ctx.fillStyle = sw.gt;
        ctx.fillText(label, rect.x + rect.w - spec.padX - lw, y - 4);
      }
    } else if (item.kind === 'step') {
      ctx.fillStyle = PAGE.boxFill;
      roundRect(ctx, rect, 14);
      ctx.fill();
      outline(ctx, item, rect, 13, 'gl');
      ctx.fillStyle = PAGE.boxText;
      ctx.font = spec.font;
      ctx.globalAlpha = base * (st.isDone ? 0.6 : 1);
      lines.forEach((l, i) => ctx.fillText(l, rect.x + spec.padX + 2, rect.y + spec.padY + 2 + i * spec.lineH));
      ctx.globalAlpha = base;
      const tagY = rect.y + spec.padY + 6 + lines.length * spec.lineH;
      if (st.choice) orTag(ctx, st.choice, rect.x + spec.padX + 2, tagY, PAGE.boxText, rect.w - spec.padX * 2 - 4);
      if (st.total) {
        ctx.font = FONTS.small;
        ctx.globalAlpha = base * 0.72;
        ctx.fillText(`${st.done} of ${st.total} done`, rect.x + spec.padX + 2, tagY + (st.choice ? OR_TAG : 0));
        ctx.globalAlpha = base;
      }
    } else if (item.kind === 'list') {
      ctx.fillStyle = PAGE.bg;
      roundRect(ctx, rect, 12);
      ctx.fill();
      outline(ctx, item, rect, 11, 'tl');
      ctx.fillStyle = PAGE.text;
      ctx.font = spec.font;
      const x0 = rect.x + spec.padX + 2;
      lines.forEach((l, i) => ctx.fillText(l, x0, rect.y + spec.padY + 2 + i * spec.lineH));
      let y = rect.y + spec.padY + 6 + lines.length * spec.lineH;
      if (st.choice) {
        orTag(ctx, st.choice, x0, y, PAGE.text, rect.w - spec.padX * 2 - 4);
        y += OR_TAG;
      }
      ctx.font = ROW_FONT;
      if (!rows?.length) {
        ctx.globalAlpha = base * 0.6;
        ctx.fillText('(empty list)', x0, y + 4);
        ctx.globalAlpha = base;
      }
      for (const r of rows ?? []) {
        checkbox(ctx, { x: x0, y: y + 3, w: 15, h: 15 }, r.done, sw.tl);
        ctx.fillStyle = PAGE.text;
        ctx.font = ROW_FONT;
        ctx.globalAlpha = base * (r.done ? 0.6 : 1);
        r.lines.forEach((l, i) => {
          const ty = y + 4 + i * ROW_LINE;
          ctx.fillText(l, x0 + ROW_LEFT, ty);
          if (r.done) ctx.fillRect(x0 + ROW_LEFT, ty + 8, ctx.measureText(l).width, 1.2);
        });
        ctx.globalAlpha = base;
        y += r.lines.length * ROW_LINE + ROW_PAD;
      }
    } else {
      ctx.fillStyle = PAGE.bg;
      roundRect(ctx, rect, 12);
      ctx.fill();
      outline(ctx, item, rect, 11, 'tl');
      checkbox(ctx, { x: rect.x + 12, y: rect.y + 12, w: 18, h: 18 }, item.done, sw.tl);
      if (st.choice) orTag(ctx, st.choice, rect.x + TASK_LEFT, rect.y + rect.h - OR_TAG - 2, PAGE.text, rect.w - TASK_LEFT - TASK_RIGHT);
      ctx.fillStyle = PAGE.text;
      ctx.font = spec.font;
      ctx.globalAlpha = base * (item.done ? 0.6 : 1);
      lines.forEach((l, i) => {
        const tx = rect.x + TASK_LEFT;
        const ty = rect.y + spec.padY + 3 + i * spec.lineH;
        ctx.fillText(l, tx, ty);
        if (item.done) {
          const lw = ctx.measureText(l).width;
          ctx.fillRect(tx, ty + 8, lw, 1.2);
        }
      });
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
