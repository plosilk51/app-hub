import type { ColorId, Item, ItemKind, LifeBoardData, ListEntry, Page, ThemePref } from '../types';
import { addEdge, buildGraph, children, reaches, removeEdge } from './graph';
import { childPosition, edgeMidpoint, type Rect, type Size } from './layout';
import { findByTitle, noteLinks } from './notes';

/** Pure state changes for the whole saved board. Each returns new data; the app saves it right away. */

let seq = 0;
export function newId(prefix: string): string {
  seq = (seq + 1) % 1296;
  return `${prefix}${Date.now().toString(36)}${seq.toString(36).padStart(2, '0')}${Math.random().toString(36).slice(2, 5)}`;
}

export function currentPage(d: LifeBoardData): Page | undefined {
  return d.pages.find((p) => p.id === d.currentPageId) ?? d.pages[0];
}

export function pageItems(d: LifeBoardData, pageId: string): Item[] {
  return Object.values(d.items).filter((it) => it.pageId === pageId);
}

export interface NewItem {
  pageId: string;
  title: string;
  kind: ItemKind;
  color: ColorId;
  color2?: ColorId | null;
  x: number;
  y: number;
}

export function addItem(d: LifeBoardData, n: NewItem, id = newId('i')): LifeBoardData {
  const item: Item = {
    id,
    done: false,
    notes: '',
    list: [],
    choice: false,
    chosen: null,
    createdAt: new Date().toISOString(),
    ...n,
    color2: n.color2 ?? null,
  };
  return { ...d, items: { ...d.items, [id]: item } };
}

export function updateItem(d: LifeBoardData, id: string, patch: Partial<Omit<Item, 'id' | 'pageId'>>): LifeBoardData {
  const it = d.items[id];
  if (!it) return d;
  return { ...d, items: { ...d.items, [id]: { ...it, ...patch } } };
}

/** Adds a child under `parentId`, placed under the parent and in its colour. */
export function addChild(
  d: LifeBoardData,
  parentId: string,
  kind: ItemKind,
  title: string,
  parentSize = { w: 120, h: 50 },
  id = newId('i'),
): LifeBoardData {
  const p = d.items[parentId];
  if (!p) return d;
  const n = children(buildGraph(d.edges, d.items), parentId).length;
  const rect: Rect = { x: p.x, y: p.y, ...parentSize };
  const pos = childPosition(rect, n);
  const next = addItem(d, { pageId: p.pageId, title, kind, color: p.color, color2: p.color2, ...pos }, id);
  return { ...next, edges: [...next.edges, { from: parentId, to: id }] };
}

/** Removes the item and its edges. Children stay on the board. */
export function deleteItem(d: LifeBoardData, id: string): LifeBoardData {
  if (!d.items[id]) return d;
  const items = { ...d.items };
  delete items[id];
  return { ...d, items, edges: d.edges.filter((e) => e.from !== id && e.to !== id) };
}

/** Sets the main colour; a second colour equal to it is dropped. */
export function setColor(d: LifeBoardData, id: string, color: ColorId): LifeBoardData {
  const it = d.items[id];
  if (!it) return d;
  return updateItem(d, id, { color, color2: it.color2 === color ? null : it.color2 });
}

/** Sets the second (half) colour; null, or the main colour, turns it off. */
export function setColor2(d: LifeBoardData, id: string, color2: ColorId | null): LifeBoardData {
  const it = d.items[id];
  if (!it) return d;
  return updateItem(d, id, { color2: color2 === it.color ? null : color2 });
}

/**
 * Puts item `id` in the middle of the line from → to: the line becomes from → id → to.
 * Refused (same data back) when the line is missing, the item is on another page, or it would make a loop.
 * If `from` is an either/or that had picked `to`, it now picks `id`.
 */
export function insertBetween(d: LifeBoardData, from: string, to: string, id: string): LifeBoardData {
  const a = d.items[from];
  const b = d.items[to];
  const m = d.items[id];
  if (!a || !b || !m || id === from || id === to) return d;
  if (m.pageId !== a.pageId || m.pageId !== b.pageId) return d;
  if (!d.edges.some((e) => e.from === from && e.to === to)) return d;
  const rest = removeEdge(d.edges, from, to);
  const g = buildGraph(rest, d.items);
  // from → id is a loop if id already reaches from; id → to is a loop if to already reaches id.
  if (reaches(g, id, from) || reaches(g, to, id)) return d;
  const edges = [...rest];
  if (!edges.some((e) => e.from === from && e.to === id)) edges.push({ from, to: id });
  if (!edges.some((e) => e.from === id && e.to === to)) edges.push({ from: id, to });
  let next: LifeBoardData = { ...d, edges };
  if (a.choice && a.chosen === to) next = updateItem(next, from, { chosen: id });
  return next;
}

/** A new item in the middle of the line from → to, placed on the line's midpoint, in the colour of `from`. */
export function insertNewBetween(
  d: LifeBoardData,
  from: string,
  to: string,
  kind: ItemKind,
  title: string,
  sizes: { from?: Size; to?: Size; item?: Size } = {},
  id = newId('i'),
): LifeBoardData {
  const a = d.items[from];
  const b = d.items[to];
  if (!a || !b || !d.edges.some((e) => e.from === from && e.to === to)) return d;
  const ra: Rect = { x: a.x, y: a.y, ...(sizes.from ?? { w: 120, h: 50 }) };
  const rb: Rect = { x: b.x, y: b.y, ...(sizes.to ?? { w: 120, h: 50 }) };
  const own = sizes.item ?? { w: 130, h: 50 };
  // Push `to` (and everything under it) away when there is not enough room between the two for the new item.
  const GAP = 36;
  const vertical = Math.abs(rb.y + rb.h / 2 - (ra.y + ra.h / 2)) >= Math.abs(rb.x + rb.w / 2 - (ra.x + ra.w / 2)) * 0.45;
  let dx = 0;
  let dy = 0;
  if (vertical) {
    const down = rb.y >= ra.y;
    const room = down ? rb.y - (ra.y + ra.h) : ra.y - (rb.y + rb.h);
    const need = own.h + GAP * 2;
    if (room < need) dy = (need - room) * (down ? 1 : -1);
  } else {
    const right = rb.x >= ra.x;
    const room = right ? rb.x - (ra.x + ra.w) : ra.x - (rb.x + rb.w);
    const need = own.w + GAP * 2;
    if (room < need) dx = (need - room) * (right ? 1 : -1);
  }
  let next = d;
  if (dx || dy) {
    const g = buildGraph(d.edges, d.items);
    const moved = new Set<string>();
    const stack = [to];
    while (stack.length) {
      const x = stack.pop() as string;
      if (moved.has(x) || x === from) continue;
      moved.add(x);
      stack.push(...children(g, x));
    }
    const items = { ...d.items };
    for (const x of moved) {
      const it = items[x];
      if (it) items[x] = { ...it, x: Math.round(it.x + dx), y: Math.round(it.y + dy) };
    }
    next = { ...d, items };
    rb.x += dx;
    rb.y += dy;
  }
  const mid = edgeMidpoint(ra, rb);
  const at = { x: Math.round(mid.x - own.w / 2), y: Math.round(mid.y - own.h / 2) };
  next = addItem(next, { pageId: a.pageId, title, kind, color: a.color, color2: a.color2, ...at }, id);
  return insertBetween(next, from, to, id);
}

/** Every line on the page that `id` could be put in the middle of, as [from, to] pairs. */
export function insertTargets(d: LifeBoardData, id: string): [string, string][] {
  const m = d.items[id];
  if (!m) return [];
  return d.edges
    .filter((e) => e.from !== id && e.to !== id && d.items[e.from]?.pageId === m.pageId && d.items[e.to]?.pageId === m.pageId)
    .filter((e) => insertBetween(d, e.from, e.to, id) !== d)
    .map((e) => [e.from, e.to]);
}

// ---- checklist rows (List items) ----

export function addListEntry(d: LifeBoardData, id: string, text: string, entryId = newId('r')): LifeBoardData {
  const it = d.items[id];
  const t = text.trim();
  if (!it || !t) return d;
  const entry: ListEntry = { id: entryId, text: t, done: false };
  return updateItem(d, id, { list: [...it.list, entry] });
}

export function updateListEntry(d: LifeBoardData, id: string, entryId: string, patch: Partial<Omit<ListEntry, 'id'>>): LifeBoardData {
  const it = d.items[id];
  if (!it || !it.list.some((r) => r.id === entryId)) return d;
  return updateItem(d, id, { list: it.list.map((r) => (r.id === entryId ? { ...r, ...patch } : r)) });
}

export function toggleListEntry(d: LifeBoardData, id: string, entryId: string): LifeBoardData {
  const r = d.items[id]?.list.find((x) => x.id === entryId);
  return r ? updateListEntry(d, id, entryId, { done: !r.done }) : d;
}

export function removeListEntry(d: LifeBoardData, id: string, entryId: string): LifeBoardData {
  const it = d.items[id];
  if (!it) return d;
  return updateItem(d, id, { list: it.list.filter((r) => r.id !== entryId) });
}

/** Moves a row one place up (-1) or down (+1). */
export function moveListEntry(d: LifeBoardData, id: string, entryId: string, by: -1 | 1): LifeBoardData {
  const it = d.items[id];
  if (!it) return d;
  const i = it.list.findIndex((r) => r.id === entryId);
  const j = i + by;
  if (i < 0 || j < 0 || j >= it.list.length) return d;
  const list = [...it.list];
  [list[i], list[j]] = [list[j] as ListEntry, list[i] as ListEntry];
  return updateItem(d, id, { list });
}

// ---- either/or ----

export function setChoice(d: LifeBoardData, id: string, on: boolean): LifeBoardData {
  const it = d.items[id];
  if (!it) return d;
  return updateItem(d, id, { choice: on, chosen: on ? it.chosen : null });
}

/** Picks option `optionId` (a child of `id`); picking the picked one again, or null, clears the pick. */
export function pickOption(d: LifeBoardData, id: string, optionId: string | null): LifeBoardData {
  const it = d.items[id];
  if (!it) return d;
  if (optionId === null || it.chosen === optionId) return updateItem(d, id, { chosen: null });
  if (!children(buildGraph(d.edges, d.items), id).includes(optionId)) return d;
  return updateItem(d, id, { choice: true, chosen: optionId });
}

export function connect(d: LifeBoardData, from: string, to: string): LifeBoardData {
  const edges = addEdge(d.items, d.edges, from, to);
  return edges === d.edges ? d : { ...d, edges };
}

export function disconnect(d: LifeBoardData, from: string, to: string): LifeBoardData {
  return { ...d, edges: removeEdge(d.edges, from, to) };
}

/** For every [[Title]] in the item's notes that matches an item on the same page, add item → match. */
export function applyNoteLinks(d: LifeBoardData, id: string): LifeBoardData {
  const it = d.items[id];
  if (!it) return d;
  let next = d;
  for (const title of noteLinks(it.notes)) {
    const target = findByTitle(next.items, it.pageId, title);
    if (target && target.id !== id) next = connect(next, id, target.id);
  }
  return next;
}

export function setCurrentPage(d: LifeBoardData, pageId: string): LifeBoardData {
  if (d.currentPageId === pageId || !d.pages.some((p) => p.id === pageId)) return d;
  return { ...d, currentPageId: pageId };
}

export function addPage(d: LifeBoardData, name: string, id = newId('p')): LifeBoardData {
  const page: Page = { id, name: name.trim() || 'Untitled page', legend: {} };
  return { ...d, pages: [...d.pages, page], currentPageId: id };
}

export function renamePage(d: LifeBoardData, pageId: string, name: string): LifeBoardData {
  return { ...d, pages: d.pages.map((p) => (p.id === pageId ? { ...p, name: name.trim() || 'Untitled page' } : p)) };
}

/** Deletes a page with its items and edges. Refused when it is the only page. */
export function deletePage(d: LifeBoardData, pageId: string): LifeBoardData {
  if (d.pages.length < 2 || !d.pages.some((p) => p.id === pageId)) return d;
  const pages = d.pages.filter((p) => p.id !== pageId);
  const items: Record<string, Item> = {};
  for (const it of Object.values(d.items)) if (it.pageId !== pageId) items[it.id] = it;
  const edges = d.edges.filter((e) => items[e.from] && items[e.to]);
  const currentPageId = d.currentPageId === pageId ? (pages[0] as Page).id : d.currentPageId;
  return { ...d, pages, items, edges, currentPageId };
}

export function setLegend(d: LifeBoardData, pageId: string, color: ColorId, meaning: string): LifeBoardData {
  return {
    ...d,
    pages: d.pages.map((p) => {
      if (p.id !== pageId) return p;
      const legend = { ...p.legend };
      if (meaning.trim()) legend[color] = meaning;
      else delete legend[color];
      return { ...p, legend };
    }),
  };
}

export function setTheme(d: LifeBoardData, theme: ThemePref): LifeBoardData {
  return { ...d, prefs: { ...d.prefs, theme } };
}

export function setSync(d: LifeBoardData, patch: Partial<Pick<LifeBoardData['prefs'], 'syncUrl' | 'docUrl'>>): LifeBoardData {
  return { ...d, prefs: { ...d.prefs, ...patch } };
}
