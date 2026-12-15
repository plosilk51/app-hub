import type { Edge, Item, LifeBoardData, Page } from './types';

/** The sample board a brand-new user sees (initial data). */
export function sampleData(): LifeBoardData {
  const now = new Date().toISOString();
  const items: Record<string, Item> = {};
  const edges: Edge[] = [];
  let n = 0;
  let pageId = 'p1';
  const mk = (title: string, kind: Item['kind'], x: number, y: number, o: Partial<Item> = {}) => {
    const id = `s${++n}`;
    items[id] = { id, pageId, title, kind, color: 'none', color2: null, x, y, done: false, notes: '', list: [], choice: false, chosen: null, createdAt: now, ...o };
    return id;
  };
  const link = (from: string, ...to: string[]) => to.forEach((t) => edges.push({ from, to: t }));

  const health = mk('Get healthy', 'goal', 150, 20, { color: 'clay', notes: 'Why: more energy, and to enjoy hiking again.' });
  const sleep = mk('Sleep better', 'step', 0, 170, { color: 'sky' });
  const eat = mk('Eat better', 'step', 175, 170, {
    color: 'ochre',
    notes: 'Aim: about **140 g of protein** a day.\n- Eggs or yoghurt at breakfast\n- Fewer takeaways',
  });
  const work = mk('Workout', 'step', 345, 170, { color: 'clay' });
  const t1 = mk('Phone out of the bedroom', 'task', 0, 255);
  const t2 = mk('Same wake-up time daily', 'task', 0, 315, { done: true });
  const plan = mk('Plan: how many a week', 'task', 335, 255, { done: true, notes: '3 times: Mon, Wed, Fri.' });
  const gym = mk('Find a gym near work', 'task', 335, 315);
  const prep = mk('Prep meals', 'step', 175, 420, {
    color: 'ochre',
    color2: 'sage',
    notes: 'Sunday afternoon, cook for 4 days. Also keeps the kitchen calmer during the week.',
  });
  const list = mk('Make a shopping list', 'task', 335, 430, { done: true });
  const calm = mk('Calm in the house', 'goal', 90, 560, { color: 'sage' });
  const declutter = mk('Declutter the flat', 'task', 10, 690);
  const tidy = mk('Tidy 10 minutes each evening', 'task', 230, 690);
  link(health, sleep, eat, work);
  link(sleep, t1, t2);
  link(work, plan, gym);
  link(eat, prep);
  link(prep, list);
  link(calm, prep, declutter, tidy);

  pageId = 'p2';
  const guitar = mk('Play 5 songs on guitar', 'goal', 60, 20, { color: 'plum' });
  const chords = mk('Learn the basic chords', 'step', 0, 170, { color: 'plum' });
  const practise = mk('Practise 15 minutes a day', 'step', 200, 170, { color: 'sky' });
  const a1 = mk('G, C, D, E minor', 'task', 0, 255, { done: true });
  const a2 = mk('Clean chord changes', 'task', 0, 315);
  const a3 = mk('Put the guitar on a stand', 'task', 200, 255, { done: true });
  const a4 = mk('Pick the first song', 'task', 200, 315);
  link(guitar, chords, practise);
  link(chords, a1, a2);
  link(practise, a3, a4);

  const pages: Page[] = [
    { id: 'p1', name: 'Health and home', legend: { clay: 'Body', ochre: 'Food', sage: 'Home', sky: 'Rest' } },
    { id: 'p2', name: 'Learn guitar', legend: { plum: 'Skills', sky: 'Habits' } },
  ];
  return { pages, currentPageId: 'p1', items, edges, prefs: { theme: 'system', syncUrl: '', docUrl: '' } };
}
