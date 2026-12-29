import type { Edge, Item } from '../types';
import { activeChildren, children, isActiveEdge, isDone, isOpenChoice, progress, type Graph } from './graph';
import type { ItemStatsLike } from './snapshotTypes';

/** What the board shows for one item: progress, done, its either/or tag and whether it was set aside. */
export function statsFor(g: Graph, items: Record<string, Item>, aside: Set<string>, id: string): ItemStatsLike {
  const st: ItemStatsLike = { ...progress(g, items, id), isDone: isDone(g, items, id) };
  const it = items[id];
  if (it?.choice && children(g, id).length) {
    const picked = activeChildren(g, items, id)[0];
    st.choice = isOpenChoice(g, items, id) || !picked ? 'Pick one' : `Picked: ${items[picked]?.title ?? ''}`;
  }
  if (aside.has(id)) st.aside = true;
  return st;
}

/** 'or' for a line from an either/or, 'off' for a line to an option it did not pick. */
export const edgeKindFor =
  (g: Graph, items: Record<string, Item>) =>
  (e: Edge): 'or' | 'off' | undefined =>
    items[e.from]?.choice ? (isActiveEdge(g, items, e.from, e.to) ? 'or' : 'off') : undefined;
