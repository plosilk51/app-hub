import type { Edge, Item } from '../types';

/** Adjacency lists for one set of edges. Build once per render, then query cheaply. */
export interface Graph {
  down: Map<string, string[]>;
  up: Map<string, string[]>;
}

/** Index edges. Edges whose ends are missing from `items` (when given) are ignored. */
export function buildGraph(edges: readonly Edge[], items?: Record<string, Item>): Graph {
  const down = new Map<string, string[]>();
  const up = new Map<string, string[]>();
  for (const e of edges) {
    if (items && (!items[e.from] || !items[e.to])) continue;
    const d = down.get(e.from);
    if (d) d.push(e.to);
    else down.set(e.from, [e.to]);
    const u = up.get(e.to);
    if (u) u.push(e.from);
    else up.set(e.to, [e.from]);
  }
  return { down, up };
}

const EMPTY: readonly string[] = [];
export const children = (g: Graph, id: string): readonly string[] => g.down.get(id) ?? EMPTY;
export const parents = (g: Graph, id: string): readonly string[] => g.up.get(id) ?? EMPTY;

/** All descendants of `id` that have no children of their own, deduplicated. Safe on cycles. */
export function leaves(g: Graph, id: string): string[] {
  const seen = new Set<string>([id]);
  const out: string[] = [];
  const stack = [...children(g, id)];
  while (stack.length) {
    const x = stack.pop() as string;
    if (seen.has(x)) continue;
    seen.add(x);
    const kids = children(g, x);
    if (kids.length) stack.push(...kids);
    else out.push(x);
  }
  return out;
}

export interface Progress {
  done: number;
  /** 0 when the item counts on its own flag (no children, no checklist rows). */
  total: number;
}

/** True for an either/or item that has options under it but none picked yet. */
export function isOpenChoice(g: Graph, items: Record<string, Item>, id: string): boolean {
  const it = items[id];
  if (!it?.choice) return false;
  const kids = children(g, id);
  return kids.length > 0 && !(it.chosen !== null && kids.includes(it.chosen));
}

/** The children that count toward progress: an either/or with a pick counts only the picked option. */
export function activeChildren(g: Graph, items: Record<string, Item>, id: string): readonly string[] {
  const it = items[id];
  const kids = children(g, id);
  if (!it?.choice || !kids.length) return kids;
  return it.chosen !== null && kids.includes(it.chosen) ? [it.chosen] : EMPTY;
}

/** What one counted thing adds: checklist rows (lists), 0 of 1 (an open either/or), or its own done flag. */
function ownCount(g: Graph, items: Record<string, Item>, id: string): Progress {
  const it = items[id];
  if (!it) return { done: 0, total: 0 };
  if (isOpenChoice(g, items, id)) return { done: 0, total: 1 };
  if (it.kind === 'list' && it.list.length) return { done: it.list.filter((r) => r.done).length, total: it.list.length };
  return { done: it.done ? 1 : 0, total: 1 };
}

/**
 * Things under `id` that count, deduplicated: descendants with nothing under them, or open either/ors
 * (an undecided choice is one thing to do). Options that were not picked are skipped. Safe on cycles.
 */
export function countedLeaves(g: Graph, items: Record<string, Item>, id: string): string[] {
  const seen = new Set<string>([id]);
  const out: string[] = [];
  const stack = [...activeChildren(g, items, id)];
  while (stack.length) {
    const x = stack.pop() as string;
    if (seen.has(x)) continue;
    seen.add(x);
    const kids = children(g, x);
    if (kids.length && !isOpenChoice(g, items, x)) stack.push(...activeChildren(g, items, x));
    else out.push(x);
  }
  return out;
}

export function progress(g: Graph, items: Record<string, Item>, id: string): Progress {
  if (!children(g, id).length) {
    const own = ownCount(g, items, id);
    return items[id]?.kind === 'list' && items[id]?.list.length ? own : { done: 0, total: 0 };
  }
  if (isOpenChoice(g, items, id)) return { done: 0, total: 1 };
  let done = 0;
  let total = 0;
  for (const l of countedLeaves(g, items, id)) {
    const c = ownCount(g, items, l);
    done += c.done;
    total += c.total;
  }
  return { done, total };
}

/** Done = everything that counts under it is done; an item with no children uses its own flag (or its rows). */
export function isDone(g: Graph, items: Record<string, Item>, id: string): boolean {
  const p = progress(g, items, id);
  return p.total ? p.done === p.total : Boolean(items[id]?.done);
}

/**
 * Items set aside by an either/or: every line into them comes from a choice that picked something else,
 * or from an item that is itself set aside. They stay on the board, faded, and do not count.
 */
export function setAside(g: Graph, items: Record<string, Item>): Set<string> {
  const memo = new Map<string, boolean>();
  const visiting = new Set<string>();
  const aside = (id: string): boolean => {
    const known = memo.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) return false;
    visiting.add(id);
    const ups = parents(g, id);
    const r = ups.length > 0 && ups.every((p) => !isActiveEdge(g, items, p, id) || aside(p));
    visiting.delete(id);
    memo.set(id, r);
    return r;
  };
  const out = new Set<string>();
  for (const id of Object.keys(items)) if (aside(id)) out.add(id);
  return out;
}

/** False for the line from an either/or to an option it did not pick. */
export function isActiveEdge(g: Graph, items: Record<string, Item>, from: string, to: string): boolean {
  const p = items[from];
  if (!p?.choice || p.chosen === null || !children(g, from).includes(p.chosen)) return true;
  return p.chosen === to;
}

/** True if `target` can be reached from `start` by following edges downward (or is `start`). */
export function reaches(g: Graph, start: string, target: string): boolean {
  const seen = new Set<string>();
  const stack = [start];
  while (stack.length) {
    const x = stack.pop() as string;
    if (x === target) return true;
    if (seen.has(x)) continue;
    seen.add(x);
    stack.push(...children(g, x));
  }
  return false;
}

/** Adding from→to would create a cycle if `from` is already under `to` (or they are the same). */
export function wouldCreateCycle(g: Graph, from: string, to: string): boolean {
  return reaches(g, to, from);
}

export function canAddEdge(items: Record<string, Item>, edges: readonly Edge[], from: string, to: string): boolean {
  const a = items[from];
  const b = items[to];
  if (!a || !b || from === to || a.pageId !== b.pageId) return false;
  if (edges.some((e) => e.from === from && e.to === to)) return false;
  return !wouldCreateCycle(buildGraph(edges, items), from, to);
}

/** Returns a new edge list with from→to, or the same list if the edge is refused. */
export function addEdge(items: Record<string, Item>, edges: readonly Edge[], from: string, to: string): Edge[] {
  if (!canAddEdge(items, edges, from, to)) return edges as Edge[];
  return [...edges, { from, to }];
}

export function removeEdge(edges: readonly Edge[], from: string, to: string): Edge[] {
  return edges.filter((e) => !(e.from === from && e.to === to));
}

export interface PageSummary {
  goals: number;
  /** "Things" = items on the page with nothing under them, other than goals. */
  done: number;
  total: number;
}

export function pageSummary(items: Record<string, Item>, edges: readonly Edge[], pageId: string): PageSummary {
  const g = buildGraph(edges, items);
  const aside = setAside(g, items);
  let goals = 0;
  let done = 0;
  let total = 0;
  for (const it of Object.values(items)) {
    if (it.pageId !== pageId) continue;
    if (it.kind === 'goal') {
      goals++;
      continue;
    }
    if (aside.has(it.id)) continue;
    if (children(g, it.id).length && !isOpenChoice(g, items, it.id)) continue;
    const c = ownCount(g, items, it.id);
    total += c.total;
    done += c.done;
  }
  return { goals, done, total };
}

export function summaryText(s: PageSummary): string {
  return `${s.goals} goal${s.goals === 1 ? '' : 's'} · ${s.done} of ${s.total} thing${s.total === 1 ? '' : 's'} done`;
}
