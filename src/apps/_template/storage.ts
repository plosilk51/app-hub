import { defineStorage } from '../../core/storage';

/** Current shape of this app's saved data. */
export interface TemplateData {
  count: number;
  lastTapAt: string | null;
}

/**
 * schemaVersion history:
 *  1 → { count }
 *  2 → added lastTapAt
 * When you change TemplateData: bump schemaVersion and add a step to migrate().
 */
export const storage = defineStorage<TemplateData>({
  appId: '_template',
  schemaVersion: 2,
  initial: () => ({ count: 0, lastTapAt: null }),
  migrate: migrateTemplate,
});

export function migrateTemplate(oldData: unknown, fromVersion: number): TemplateData {
  let data = oldData as Record<string, unknown>;
  if (fromVersion < 2) {
    data = { ...data, lastTapAt: null };
  }
  return data as unknown as TemplateData;
}
