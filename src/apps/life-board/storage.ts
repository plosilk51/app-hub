import { defineStorage } from '../../core/storage';
import { sampleData } from './sample';
import type { LifeBoardData } from './types';

/**
 * schemaVersion history:
 *  1 → { pages, currentPageId, items, edges, prefs: { theme } }
 * When LifeBoardData changes: bump schemaVersion and add a step to migrateLifeBoard().
 */
export const storage = defineStorage<LifeBoardData>({
  appId: 'life-board',
  schemaVersion: 1,
  initial: sampleData,
  migrate: migrateLifeBoard,
});

export function migrateLifeBoard(oldData: unknown, fromVersion: number): LifeBoardData {
  const data = oldData as Record<string, unknown>;
  // Future steps go here as a chain: if (fromVersion < 2) { … }
  void fromVersion;
  return data as unknown as LifeBoardData;
}
