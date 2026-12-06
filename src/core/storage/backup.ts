import { APP_KEY_PREFIX, appKey, db, isStoredRecord, type StoredRecord } from './db';
import { registeredStorages } from './appStorage';

export const BACKUP_FORMAT = 'app-hub-backup';
export const BACKUP_FORMAT_VERSION = 1;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  exportedAt: string;
  /** appId → stored record (data + the schemaVersion it was written with). */
  apps: Record<string, StoredRecord>;
}

export async function createBackup(now = new Date()): Promise<BackupFile> {
  const apps: Record<string, StoredRecord> = {};
  for (const [key, value] of await db.entries()) {
    if (typeof key === 'string' && key.startsWith(APP_KEY_PREFIX) && isStoredRecord(value)) {
      apps[key.slice(APP_KEY_PREFIX.length)] = value;
    }
  }
  return { format: BACKUP_FORMAT, formatVersion: BACKUP_FORMAT_VERSION, exportedAt: now.toISOString(), apps };
}

/** Validate a backup file's text. Throws an Error with a human-readable message. */
export function parseBackup(text: string): BackupFile {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  const f = json as Partial<BackupFile>;
  if (typeof f !== 'object' || f === null || f.format !== BACKUP_FORMAT) {
    throw new Error('This is not an app hub backup file.');
  }
  if (typeof f.formatVersion !== 'number' || f.formatVersion > BACKUP_FORMAT_VERSION) {
    throw new Error('This backup was made by a newer version of the hub. Update the app first.');
  }
  if (typeof f.apps !== 'object' || f.apps === null) throw new Error('Backup has no app data.');
  for (const [id, rec] of Object.entries(f.apps)) {
    if (!isStoredRecord(rec)) throw new Error(`Backup data for "${id}" is malformed.`);
  }
  return f as BackupFile;
}

export interface ImportResult {
  restored: string[];
  failed: { appId: string; error: string }[];
}

/**
 * Replace the data of every app present in the backup (apps not in the file are untouched),
 * then run migrations for apps whose stored schema is older than the running code.
 * A snapshot of the previous data is kept under "snapshot:pre-import".
 */
export async function restoreBackup(file: BackupFile): Promise<ImportResult> {
  const before = await createBackup();
  await db.set('snapshot:pre-import', before);
  await db.setMany(Object.entries(file.apps).map(([id, rec]) => [appKey(id), rec]));

  const result: ImportResult = { restored: Object.keys(file.apps), failed: [] };
  for (const storage of registeredStorages()) {
    if (!(storage.appId in file.apps)) continue;
    try {
      await storage.reload(); // runs migrate() and saves when the backup is older
    } catch (e) {
      result.failed.push({ appId: storage.appId, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return result;
}

/** Hand the backup to the user: share sheet on phones (Save to Files), download elsewhere. */
export async function deliverBackupFile(file: BackupFile): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const name = `app-hub-backup-${file.exportedAt.slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
  const asFile = new File([blob], name, { type: 'application/json' });
  const isTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  if (isTouch && navigator.canShare?.({ files: [asFile] })) {
    try {
      await navigator.share({ files: [asFile], title: name });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // fall through to a plain download
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
