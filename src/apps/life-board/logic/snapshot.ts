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
};
const TASK_LEFT = 42; // checkbox column + border
const TASK_RIGHT = 14;

export interface BoxLayout {
  item: Item;
  rect: Rect;
  lines: string[];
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
      const h = Math.max(44, s.padY * 2 + lines.length * s.lineH + 4);
      return { item, rect: { x: item.x, y: item.y, w, h }, lines };
    }
    const inner = s.maxW - s.padX * 2 - 4;
    const lines = wrap(item.title, inner, s.font, measure);
    const textW = Math.max(...lines.map((l) => measure(l, s.font)));
    const w = Math.ceil(Math.min(s.maxW, Math.max(s.minW, textW + s.padX * 2 + 4)));
    const hasProgress = stats(item.id).total > 0;
    const h = Math.ceil(s.padY * 2 + lines.length * s.lineH + (hasProgress ? s.extra : 0) + (item.kind === 'step' ? 4 : 0));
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

export function drawPicture(
  ctx: CanvasRenderingContext2D,
  boxes: readonly BoxLayout[],
  edges: readonly Edge[],
  stats: (id: string) => ItemStatsLike,
  scale: number,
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
    ctx.beginPath();
    ctx.moveTo(c.x1, c.y1);
    ctx.bezierCurveTo(c.c1x, c.c1y, c.c2x, c.c2y, c.x2, c.y2);
    ctx.stroke();
  }

  ctx.textBaseline = 'top';
  for (const { item, rect, lines } of boxes) {
    const sw = SWATCH[item.color];
    const st = stats(item.id);
    const spec = SPEC[item.kind];
    if (item.kind === 'goal') {
      ctx.fillStyle = sw.gf;
      roundRect(ctx, rect, 16);
      ctx.fill();
      ctx.fillStyle = sw.gt;
      ctx.font = spec.font;
      lines.forEach((l, i) => ctx.fillText(l, rect.x + spec.padX, rect.y + spec.padY + i * spec.lineH));
      if (st.total) {
        const y = rect.y + spec.padY + lines.length * spec.lineH + 10;
        const label = `${st.done}/${st.total}`;
        ctx.font = FONTS.small;
        const lw = ctx.measureText(label).width;
        const barW = rect.w - spec.padX * 2 - lw - 8;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(rect.x + spec.padX, y, barW, 5);
        ctx.globalAlpha = 1;
        ctx.fillStyle = sw.gl;
        ctx.fillRect(rect.x + spec.padX, y, (barW * st.done) / st.total, 5);
        ctx.fillStyle = sw.gt;
        ctx.fillText(label, rect.x + rect.w - spec.padX - lw, y - 4);
      }
    } else if (item.kind === 'step') {
      ctx.fillStyle = PAGE.boxFill;
      roundRect(ctx, rect, 14);
      ctx.fill();
      ctx.strokeStyle = sw.gl;
      ctx.lineWidth = 2;
      roundRect(ctx, { x: rect.x + 1, y: rect.y + 1, w: rect.w - 2, h: rect.h - 2 }, 13);
      ctx.stroke();
      ctx.fillStyle = PAGE.boxText;
      ctx.font = spec.font;
      ctx.globalAlpha = st.isDone ? 0.6 : 1;
      lines.forEach((l, i) => ctx.fillText(l, rect.x + spec.padX + 2, rect.y + spec.padY + 2 + i * spec.lineH));
      ctx.globalAlpha = 1;
      if (st.total) {
        ctx.font = FONTS.small;
        ctx.globalAlpha = 0.72;
        ctx.fillText(`${st.done} of ${st.total} done`, rect.x + spec.padX + 2, rect.y + spec.padY + 6 + lines.length * spec.lineH);
        ctx.globalAlpha = 1;
      }
    } else {
      ctx.fillStyle = PAGE.bg;
      roundRect(ctx, rect, 12);
      ctx.fill();
      ctx.strokeStyle = sw.tl;
      ctx.lineWidth = 2;
      roundRect(ctx, { x: rect.x + 1, y: rect.y + 1, w: rect.w - 2, h: rect.h - 2 }, 11);
      ctx.stroke();
      const cb = { x: rect.x + 12, y: rect.y + 12, w: 18, h: 18 };
      roundRect(ctx, cb, 5);
      if (item.done) {
        ctx.fillStyle = sw.tl;
        ctx.fill();
        ctx.strokeStyle = PAGE.bg;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(cb.x + 4, cb.y + 9.5);
        ctx.lineTo(cb.x + 7.5, cb.y + 13);
        ctx.lineTo(cb.x + 14, cb.y + 5);
        ctx.stroke();
      } else {
        ctx.stroke();
      }
      ctx.fillStyle = PAGE.text;
      ctx.font = spec.font;
      ctx.globalAlpha = item.done ? 0.6 : 1;
      lines.forEach((l, i) => {
        const tx = rect.x + TASK_LEFT;
        const ty = rect.y + spec.padY + 3 + i * spec.lineH;
        ctx.fillText(l, tx, ty);
        if (item.done) {
          const lw = ctx.measureText(l).width;
          ctx.fillRect(tx, ty + 8, lw, 1.2);
        }
      });
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}
