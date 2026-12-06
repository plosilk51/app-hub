import { backupAgeText, needsBackupReminder, type HubState } from './hubState';

const base: HubState = { firstLaunchAt: '2026-01-01T10:00:00Z', lastExportAt: null, sounds: true, resume: null };

describe('backup reminder', () => {
  const now = new Date('2026-01-10T12:00:00Z');
  it('describes the backup age', () => {
    expect(backupAgeText(base, now)).toBe('no backup yet');
    expect(backupAgeText({ ...base, lastExportAt: '2026-01-10T08:00:00Z' }, now)).toBe('last backup today');
    expect(backupAgeText({ ...base, lastExportAt: '2026-01-09T08:00:00Z' }, now)).toBe('last backup 1 day ago');
    expect(backupAgeText({ ...base, lastExportAt: '2026-01-02T08:00:00Z' }, now)).toBe('last backup 8 days ago');
  });
  it('reminds only after more than 7 days', () => {
    expect(needsBackupReminder({ ...base, lastExportAt: '2026-01-03T13:00:00Z' }, now)).toBe(false);
    expect(needsBackupReminder({ ...base, lastExportAt: '2026-01-02T11:00:00Z' }, now)).toBe(true);
    expect(needsBackupReminder(base, now)).toBe(true); // never exported, first launch 9 days ago
  });
});
