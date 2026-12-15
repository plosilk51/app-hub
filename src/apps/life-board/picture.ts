import { buildGraph, setAside } from './logic/graph';
import { edgeKindFor, statsFor } from './logic/snapshotStats';
import { drawPicture, layoutBoxes, pictureSize } from './logic/snapshot';
import type { LifeBoardData } from './types';

const MAX_SIDE = 2400;

/** One PNG (base64, no prefix) per page, drawn like the board in light mode. Empty string for an empty page. */
export function renderPagePictures(d: LifeBoardData): string[] {
  if (typeof document === 'undefined') return [];
  const g = buildGraph(d.edges, d.items);
  const aside = setAside(g, d.items);
  const stats = (id: string) => statsFor(g, d.items, aside, id);
  const edgeKind = edgeKindFor(g, d.items);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ctx.roundRect !== 'function') return [];
  const measure = (text: string, font: string) => {
    ctx.font = font;
    return ctx.measureText(text).width;
  };
  return d.pages.map((page) => {
    const items = Object.values(d.items).filter((it) => it.pageId === page.id);
    if (!items.length) return '';
    const boxes = layoutBoxes(items, stats, measure);
    const base = pictureSize(boxes, 1);
    const scale = Math.max(0.5, Math.min(2, MAX_SIDE / Math.max(base.w, base.h)));
    const { w, h } = pictureSize(boxes, scale);
    canvas.width = w;
    canvas.height = h;
    const edges = d.edges.filter((e) => d.items[e.from]?.pageId === page.id && d.items[e.to]?.pageId === page.id);
    drawPicture(ctx, boxes, edges, stats, scale, edgeKind);
    return canvas.toDataURL('image/png').replace(/^data:image\/png;base64,/, '');
  });
}
