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
  /** 0 when the item has no children (then its own `done` flag counts). */
  total: number;
}

export function progress(g: Graph, items: Record<string, Item>, id: string): Progress {
  const ls = leaves(g, id);
  let done = 0;
  for (const l of ls) if (items[l]?.done) done++;
  return { done, total: ls.length };
}

/** Done = all leaves done; an item with no children uses its own flag. */
export function isDone(g: Graph, items: Record<string, Item>, id: string): boolean {
  const p = progress(g, items, id);
  return p.total ? p.done === p.total : Boolean(items[id]?.done);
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
  let goals = 0;
  let done = 0;
  let total = 0;
  for (const it of Object.values(items)) {
    if (it.pageId !== pageId) continue;
    if (it.kind === 'goal') {
      goals++;
      continue;
    }
    if (children(g, it.id).length) continue;
    total++;
    if (it.done) done++;
  }
  return { goals, done, total };
}

export function summaryText(s: PageSummary): string {
  return `${s.goals} goal${s.goals === 1 ? '' : 's'} · ${s.done} of ${s.total} thing${s.total === 1 ? '' : 's'} done`;
}
