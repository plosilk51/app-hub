import { defineStorage } from '../../core/storage';
import { sampleData } from './sample';
import type { LifeBoardData } from './types';

/**
 * schemaVersion history:
 *  1 → { pages, currentPageId, items, edges, prefs: { theme } }
 *  2 → prefs.syncUrl and prefs.docUrl (Google Doc sync)
 *  3 → every item gets color2 (half colour), list (checklist rows), choice + chosen (either/or)
 * When LifeBoardData changes: bump schemaVersion and add a step to migrateLifeBoard().
 */
export const storage = defineStorage<LifeBoardData>({
  appId: 'life-board',
  schemaVersion: 3,
  initial: sampleData,
  migrate: migrateLifeBoard,
});

export function migrateLifeBoard(oldData: unknown, fromVersion: number): LifeBoardData {
  let data = oldData as Record<string, unknown>;
  if (fromVersion < 2) {
    const prefs = (data.prefs ?? {}) as Record<string, unknown>;
    data = { ...data, prefs: { theme: 'system', ...prefs, syncUrl: '', docUrl: '' } };
  }
  if (fromVersion < 3) {
    const items = (data.items ?? {}) as Record<string, Record<string, unknown>>;
    const next: Record<string, unknown> = {};
    for (const [id, it] of Object.entries(items)) {
      next[id] = { color2: null, list: [], choice: false, chosen: null, ...it };
    }
    data = { ...data, items: next };
  }
  return data as unknown as LifeBoardData;
}
