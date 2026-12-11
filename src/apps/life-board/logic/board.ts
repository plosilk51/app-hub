import type { ColorId, Item, ItemKind, LifeBoardData, Page, ThemePref } from '../types';
import { addEdge, buildGraph, children, removeEdge } from './graph';
import { childPosition, type Rect } from './layout';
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
  x: number;
  y: number;
}

export function addItem(d: LifeBoardData, n: NewItem, id = newId('i')): LifeBoardData {
  const item: Item = { id, done: false, notes: '', createdAt: new Date().toISOString(), ...n };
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
  const next = addItem(d, { pageId: p.pageId, title, kind, color: p.color, ...pos }, id);
  return { ...next, edges: [...next.edges, { from: parentId, to: id }] };
}

/** Removes the item and its edges. Children stay on the board. */
export function deleteItem(d: LifeBoardData, id: string): LifeBoardData {
  if (!d.items[id]) return d;
  const items = { ...d.items };
  delete items[id];
  return { ...d, items, edges: d.edges.filter((e) => e.from !== id && e.to !== id) };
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
