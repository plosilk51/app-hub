import { sampleData } from '../sample';
import { migrateLifeBoard } from '../storage';
import {
  addChild,
  addPage,
  applyNoteLinks,
  connect,
  deleteItem,
  deletePage,
  renamePage,
  insertBetween,
  insertNewBetween,
  insertTargets,
  addListEntry,
  moveListEntry,
  pickOption,
  removeListEntry,
  setChoice,
  setColor,
  setColor2,
  setLegend,
  toggleListEntry,
  updateItem,
  updateListEntry,
} from './board';
import { buildGraph, isDone, pageSummary, progress, setAside } from './graph';

const idOf = (d: ReturnType<typeof sampleData>, title: string) => Object.values(d.items).find((i) => i.title === title)!.id;

describe('board actions', () => {
  it('adds a child under the parent, in its colour, with an edge', () => {
    const d = sampleData();
    const p = idOf(d, 'Workout');
    const next = addChild(d, p, 'task', 'Buy shoes', { w: 120, h: 50 }, 'new1');
    expect(next.items.new1).toMatchObject({ title: 'Buy shoes', kind: 'task', color: 'clay', pageId: 'p1', done: false });
    expect(next.items.new1!.y).toBe(170 + 50 + 60);
    expect(next.edges).toContainEqual({ from: p, to: 'new1' });
  });

  it('deleting an item removes its edges but keeps its children', () => {
    const d = sampleData();
    const eat = idOf(d, 'Eat better');
    const prep = idOf(d, 'Prep meals');
    const next = deleteItem(d, eat);
    expect(next.items[eat]).toBeUndefined();
    expect(next.items[prep]).toBeDefined();
    expect(next.edges.some((e) => e.from === eat || e.to === eat)).toBe(false);
  });

  it('[[links]] in notes connect to matching items on the same page, refusing cycles', () => {
    let d = sampleData();
    const sleep = idOf(d, 'Sleep better');
    const health = idOf(d, 'Get healthy');
    d = updateItem(d, sleep, { notes: 'See [[prep MEALS]] and [[Get healthy]] and [[Nope]] and [[Learn guitar]]' });
    const next = applyNoteLinks(d, sleep);
    expect(next.edges).toContainEqual({ from: sleep, to: idOf(d, 'Prep meals') });
    expect(next.edges).not.toContainEqual({ from: sleep, to: health }); // would be a cycle
    expect(next.edges.length).toBe(d.edges.length + 1);
  });

  it('connect refuses edges that would make a cycle', () => {
    const d = sampleData();
    expect(connect(d, idOf(d, 'Prep meals'), idOf(d, 'Get healthy'))).toBe(d);
  });

  it('adds, renames and deletes pages with their items and edges', () => {
    let d = addPage(sampleData(), '  Work  ', 'p3');
    expect(d.currentPageId).toBe('p3');
    expect(d.pages.at(-1)).toEqual({ id: 'p3', name: 'Work', legend: {} });
    d = renamePage(d, 'p3', '');
    expect(d.pages.at(-1)!.name).toBe('Untitled page');
    d = deletePage(d, 'p1');
    expect(d.pages.map((p) => p.id)).toEqual(['p2', 'p3']);
    expect(Object.values(d.items).every((i) => i.pageId !== 'p1')).toBe(true);
    expect(d.edges.every((e) => d.items[e.from] && d.items[e.to])).toBe(true);
    expect(d.currentPageId).toBe('p3');
    d = deletePage(deletePage(d, 'p2'), 'p3');
    expect(d.pages.map((p) => p.id)).toEqual(['p3']); // the last page is never deleted
  });

  it('sets and clears colour meanings per page', () => {
    let d = setLegend(sampleData(), 'p2', 'clay', 'Gear');
    expect(d.pages[1]!.legend.clay).toBe('Gear');
    expect(d.pages[0]!.legend.clay).toBe('Body');
    d = setLegend(d, 'p2', 'clay', '  ');
    expect('clay' in d.pages[1]!.legend).toBe(false);
  });

  it('migrates v1 data to v2 without losing anything', () => {
    const v2 = sampleData();
    const v1 = { ...v2, prefs: { theme: 'dark' } };
    expect(migrateLifeBoard(structuredClone(v1), 1)).toEqual({ ...v2, prefs: { theme: 'dark', syncUrl: '', docUrl: '' } });
    expect(migrateLifeBoard({ ...v2, prefs: undefined }, 1).prefs).toEqual({ theme: 'system', syncUrl: '', docUrl: '' });
  });

  it('migrates v2 data to v3: items get a second colour, list, choice and pick, nothing else changes', () => {
    const v2 = {
      pages: [{ id: 'p1', name: 'Home', legend: { sage: 'Home' } }],
      currentPageId: 'p1',
      items: {
        a: { id: 'a', pageId: 'p1', title: 'Calm house', kind: 'goal', color: 'sage', x: 10, y: 20, done: false, notes: 'Why', createdAt: '2026-12-08T10:00:00.000Z' },
        b: { id: 'b', pageId: 'p1', title: 'Declutter', kind: 'task', color: 'none', x: 0, y: 150, done: true, notes: '', createdAt: '2026-12-08T10:01:00.000Z' },
      },
      edges: [{ from: 'a', to: 'b' }],
      prefs: { theme: 'dark', syncUrl: 'https://script.google.com/macros/s/x/exec', docUrl: '' },
    };
    const v3 = migrateLifeBoard(structuredClone(v2), 2);
    expect(v3.items.a).toEqual({ ...v2.items.a, color2: null, list: [], choice: false, chosen: null });
    expect(v3.items.b).toEqual({ ...v2.items.b, color2: null, list: [], choice: false, chosen: null });
    expect(v3.edges).toEqual(v2.edges);
    expect(v3.prefs).toEqual(v2.prefs);
    expect(v3.pages).toEqual(v2.pages);
  });

  it('half colours: a second colour, never the same as the main one', () => {
    let d = sampleData();
    const w = idOf(d, 'Workout');
    d = setColor2(d, w, 'sky');
    expect(d.items[w]).toMatchObject({ color: 'clay', color2: 'sky' });
    expect(setColor2(d, w, 'clay').items[w]!.color2).toBeNull();
    d = setColor(d, w, 'sky');
    expect(d.items[w]).toMatchObject({ color: 'sky', color2: null });
    d = setColor2(d, w, 'plum');
    const next = addChild(d, w, 'task', 'Shoes', undefined, 'n1');
    expect(next.items.n1).toMatchObject({ color: 'sky', color2: 'plum' });
  });

  it('puts a new item in the middle of a line', () => {
    const d = sampleData();
    const work = idOf(d, 'Workout');
    const gym = idOf(d, 'Find a gym near work');
    const next = insertNewBetween(d, work, gym, 'step', 'Look at prices', {}, 'mid');
    expect(next.edges).not.toContainEqual({ from: work, to: gym });
    expect(next.edges).toContainEqual({ from: work, to: 'mid' });
    expect(next.edges).toContainEqual({ from: 'mid', to: gym });
    const m = next.items.mid!;
    expect(m).toMatchObject({ kind: 'step', color: 'clay', pageId: 'p1' });
    expect(m.y).toBeGreaterThan(170);
    expect(m.y).toBeLessThan(315);
    expect(next.items[gym]!.y).toBeGreaterThan(d.items[gym]!.y); // pushed down to make room
    // the goal still counts the same tasks
    const g = buildGraph(next.edges, next.items);
    expect(progress(g, next.items, idOf(d, 'Get healthy'))).toEqual({ done: 3, total: 5 });
    expect(insertNewBetween(d, gym, work, 'step', 'x')).toBe(d); // no such line
  });

  it('puts an existing item in the middle of a line, refusing loops and other pages', () => {
    const d = sampleData();
    const health = idOf(d, 'Get healthy');
    const sleep = idOf(d, 'Sleep better');
    const t1 = idOf(d, 'Phone out of the bedroom');
    const gym = idOf(d, 'Find a gym near work');
    const next = insertBetween(d, sleep, t1, gym);
    expect(next.edges).toContainEqual({ from: sleep, to: gym });
    expect(next.edges).toContainEqual({ from: gym, to: t1 });
    expect(next.edges).not.toContainEqual({ from: sleep, to: t1 });
    expect(insertBetween(d, health, sleep, t1)).toBe(d); // t1 is under sleep: loop
    expect(insertBetween(d, sleep, t1, idOf(d, 'Pick the first song'))).toBe(d); // other page
    const targets = insertTargets(d, gym).map(([a, b]) => `${d.items[a]!.title} > ${d.items[b]!.title}`);
    expect(targets).toContain('Sleep better > Phone out of the bedroom');
    expect(targets).not.toContain('Workout > Find a gym near work');
  });

  it('keeps an either/or pick when an item goes in the middle of the picked line', () => {
    let d = sampleData();
    const work = idOf(d, 'Workout');
    const gym = idOf(d, 'Find a gym near work');
    d = pickOption(setChoice(d, work, true), work, gym);
    const next = insertNewBetween(d, work, gym, 'step', 'Mid', {}, 'mid');
    expect(next.items[work]!.chosen).toBe('mid');
  });

  it('list rows: add, edit, tick, move and remove; progress counts rows', () => {
    let d = sampleData();
    const w = idOf(d, 'Workout');
    d = addChild(d, w, 'list', 'Gym bag', undefined, 'bag');
    d = addListEntry(d, 'bag', '  Towel ', 'r1');
    d = addListEntry(d, 'bag', 'Shoes', 'r2');
    d = addListEntry(d, 'bag', '   ', 'r3');
    expect(d.items.bag!.list).toEqual([
      { id: 'r1', text: 'Towel', done: false },
      { id: 'r2', text: 'Shoes', done: false },
    ]);
    d = toggleListEntry(d, 'bag', 'r2');
    d = updateListEntry(d, 'bag', 'r1', { text: 'Big towel' });
    d = moveListEntry(d, 'bag', 'r2', -1);
    expect(d.items.bag!.list.map((r) => `${r.text}:${r.done}`)).toEqual(['Shoes:true', 'Big towel:false']);
    expect(moveListEntry(d, 'bag', 'r2', -1)).toBe(d);
    const g = buildGraph(d.edges, d.items);
    expect(progress(g, d.items, 'bag')).toEqual({ done: 1, total: 2 });
    expect(progress(g, d.items, w)).toEqual({ done: 2, total: 4 }); // plan ✓, gym, 2 rows
    expect(pageSummary(d.items, d.edges, 'p1')).toEqual({ goals: 2, done: 4, total: 9 });
    d = toggleListEntry(d, 'bag', 'r1');
    expect(isDone(buildGraph(d.edges, d.items), d.items, 'bag')).toBe(true);
    d = removeListEntry(d, 'bag', 'r1');
    expect(d.items.bag!.list).toHaveLength(1);
  });

  it('either/or: only the picked option counts; the rest are set aside', () => {
    let d = sampleData();
    const w = idOf(d, 'Workout');
    const plan = idOf(d, 'Plan: how many a week'); // done
    const gym = idOf(d, 'Find a gym near work'); // not done
    const health = idOf(d, 'Get healthy');
    d = setChoice(d, w, true);
    let g = buildGraph(d.edges, d.items);
    // Nothing picked yet: the choice itself is one thing to do.
    expect(progress(g, d.items, w)).toEqual({ done: 0, total: 1 });
    expect(progress(g, d.items, health)).toEqual({ done: 2, total: 4 });
    expect(setAside(g, d.items).size).toBe(0);
    d = pickOption(d, w, plan);
    g = buildGraph(d.edges, d.items);
    expect(progress(g, d.items, w)).toEqual({ done: 1, total: 1 });
    expect(isDone(g, d.items, w)).toBe(true);
    expect(progress(g, d.items, health)).toEqual({ done: 3, total: 4 });
    expect([...setAside(g, d.items)]).toEqual([gym]);
    expect(pageSummary(d.items, d.edges, 'p1')).toEqual({ goals: 2, done: 3, total: 6 });
    // Picking again clears; picking a non-child is refused; turning it off clears the pick.
    expect(pickOption(d, w, plan).items[w]!.chosen).toBeNull();
    expect(pickOption(d, w, health)).toBe(d);
    expect(setChoice(d, w, false).items[w]).toMatchObject({ choice: false, chosen: null });
  });

  it('an option under an either/or and another parent is not set aside', () => {
    let d = sampleData();
    const eat = idOf(d, 'Eat better');
    const prep = idOf(d, 'Prep meals');
    d = addChild(d, eat, 'task', 'Order in', undefined, 'o');
    d = pickOption(setChoice(d, eat, true), eat, 'o');
    const g = buildGraph(d.edges, d.items);
    const aside = setAside(g, d.items);
    expect(aside.has(prep)).toBe(false); // still under Calm in the house
    expect(aside.has(idOf(d, 'Make a shopping list'))).toBe(false);
  });
});
