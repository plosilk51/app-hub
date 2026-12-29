import type { Edge, Item } from '../types';
import { sampleData } from '../sample';
import {
  addEdge,
  buildGraph,
  canAddEdge,
  children,
  isDone,
  leaves,
  pageSummary,
  parents,
  progress,
  removeEdge,
  summaryText,
  wouldCreateCycle,
} from './graph';

const item = (id: string, done = false, pageId = 'p'): Item => ({
  id,
  pageId,
  title: id,
  kind: 'task',
  color: 'none',
  x: 0,
  y: 0,
  done,
  notes: '',
  color2: null,
  list: [],
  choice: false,
  chosen: null,
  createdAt: '2026-01-01T00:00:00.000Z',
});
const items = (...list: Item[]) => Object.fromEntries(list.map((i) => [i.id, i]));
const e = (from: string, to: string): Edge => ({ from, to });

describe('graph', () => {
  it('lists children and parents', () => {
    const g = buildGraph([e('a', 'b'), e('a', 'c'), e('d', 'c')]);
    expect(children(g, 'a')).toEqual(['b', 'c']);
    expect(parents(g, 'c')).toEqual(['a', 'd']);
    expect(children(g, 'zzz')).toEqual([]);
  });

  it('ignores edges to missing items when items are given', () => {
    const g = buildGraph([e('a', 'b'), e('a', 'gone')], items(item('a'), item('b')));
    expect(children(g, 'a')).toEqual(['b']);
  });

  it('leaves are deduplicated descendants with no children (diamond)', () => {
    // a → b, a → c, b → d, c → d : d counted once
    const g = buildGraph([e('a', 'b'), e('a', 'c'), e('b', 'd'), e('c', 'd')]);
    expect(leaves(g, 'a')).toEqual(['d']);
  });

  it('progress rolls up done leaves; an item with no children uses its own flag', () => {
    const its = items(item('a'), item('b'), item('c', true), item('d'), item('e', true));
    const g = buildGraph([e('a', 'b'), e('b', 'c'), e('b', 'd'), e('a', 'e')]);
    expect(progress(g, its, 'a')).toEqual({ done: 2, total: 3 });
    expect(progress(g, its, 'b')).toEqual({ done: 1, total: 2 });
    expect(progress(g, its, 'c')).toEqual({ done: 0, total: 0 });
    expect(isDone(g, its, 'a')).toBe(false);
    expect(isDone(g, its, 'c')).toBe(true);
    expect(isDone(g, its, 'd')).toBe(false);
  });

  it('an item counts as done when all its leaves are done, whatever its own flag', () => {
    const its = items(item('a', false), item('b', true), item('c', true));
    const g = buildGraph([e('a', 'b'), e('a', 'c')]);
    expect(isDone(g, its, 'a')).toBe(true);
  });

  it('multi-parent: a shared step counts under both goals', () => {
    const d = sampleData();
    const g = buildGraph(d.edges, d.items);
    const id = (t: string) => Object.values(d.items).find((i) => i.title === t)!.id;
    expect([...parents(g, id('Prep meals'))].sort()).toEqual([id('Eat better'), id('Calm in the house')].sort());
    expect(progress(g, d.items, id('Get healthy'))).toEqual({ done: 3, total: 5 });
    expect(progress(g, d.items, id('Calm in the house'))).toEqual({ done: 1, total: 3 });
    expect(progress(g, d.items, id('Eat better'))).toEqual({ done: 1, total: 1 });
    expect(isDone(g, d.items, id('Eat better'))).toBe(true);
  });

  it('leaves survive a cycle in stored data without looping forever', () => {
    const g = buildGraph([e('a', 'b'), e('b', 'c'), e('c', 'a'), e('b', 'x')]);
    expect(leaves(g, 'a')).toEqual(['x']);
  });

  it('refuses self-edges, duplicates, cross-page edges and cycles', () => {
    const its = items(item('a'), item('b'), item('c'), item('z', false, 'other'));
    const edges = [e('a', 'b'), e('b', 'c')];
    expect(canAddEdge(its, edges, 'a', 'a')).toBe(false);
    expect(canAddEdge(its, edges, 'a', 'b')).toBe(false);
    expect(canAddEdge(its, edges, 'a', 'z')).toBe(false);
    expect(canAddEdge(its, edges, 'c', 'a')).toBe(false);
    expect(wouldCreateCycle(buildGraph(edges), 'c', 'a')).toBe(true);
    expect(canAddEdge(its, edges, 'a', 'c')).toBe(true);
    expect(canAddEdge(its, edges, 'a', 'missing')).toBe(false);
  });

  it('addEdge returns the same list when refused and a new one when accepted', () => {
    const its = items(item('a'), item('b'));
    const edges = [e('a', 'b')];
    expect(addEdge(its, edges, 'b', 'a')).toBe(edges);
    expect(addEdge(its, [], 'a', 'b')).toEqual([e('a', 'b')]);
    expect(removeEdge([e('a', 'b'), e('b', 'a')], 'a', 'b')).toEqual([e('b', 'a')]);
  });

  it('summarises a page', () => {
    const d = sampleData();
    const s = pageSummary(d.items, d.edges, 'p1');
    expect(s).toEqual({ goals: 2, done: 3, total: 7 });
    expect(summaryText(s)).toBe('2 goals · 3 of 7 things done');
    expect(summaryText({ goals: 1, done: 0, total: 1 })).toBe('1 goal · 0 of 1 thing done');
    expect(pageSummary({}, [], 'p1')).toEqual({ goals: 0, done: 0, total: 0 });
  });
});
