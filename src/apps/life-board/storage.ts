import { defineStorage } from '../../core/storage';
import { sampleData } from './sample';
import type { LifeBoardData } from './types';

/**
 * schemaVersion history:
 *  1 → { pages, currentPageId, items, edges, prefs: { theme } }
 *  2 → prefs.syncUrl and prefs.docUrl (Google Doc sync)
 * When LifeBoardData changes: bump schemaVersion and add a step to migrateLifeBoard().
 */
export const storage = defineStorage<LifeBoardData>({
  appId: 'life-board',
  schemaVersion: 2,
  initial: sampleData,
  migrate: migrateLifeBoard,
});

export function migrateLifeBoard(oldData: unknown, fromVersion: number): LifeBoardData {
  let data = oldData as Record<string, unknown>;
  if (fromVersion < 2) {
    const prefs = (data.prefs ?? {}) as Record<string, unknown>;
    data = { ...data, prefs: { theme: 'system', ...prefs, syncUrl: '', docUrl: '' } };
  }
  return data as unknown as LifeBoardData;
}
