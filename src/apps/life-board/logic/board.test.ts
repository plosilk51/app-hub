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
  setLegend,
  updateItem,
} from './board';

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
});
