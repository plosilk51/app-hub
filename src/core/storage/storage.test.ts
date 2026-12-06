import { defineStorage, NewerDataError } from './appStorage';
import { appKey, db } from './db';
import { createBackup, parseBackup, restoreBackup } from './backup';

beforeEach(async () => {
  await db.clear();
});

interface V3 {
  items: { name: string; score: number }[];
  theme: 'light';
}

let n = 0;
const uniqueId = () => `test-app-${++n}`;

function makeV3(appId: string) {
  return defineStorage<V3>({
    appId,
    schemaVersion: 3,
    initial: () => ({ items: [], theme: 'light' }),
    migrate: (old, from) => {
      let d = old as Record<string, unknown>;
      if (from < 2) d = { items: (d.names as string[]).map((name) => ({ name, score: 0 })) }; // v1 → v2
      if (from < 3) d = { ...d, theme: 'light' }; // v2 → v3
      return d as unknown as V3;
    },
  });
}

describe('defineStorage', () => {
  it('returns initial data for a new user', async () => {
    const s = makeV3(uniqueId());
    expect(await s.load()).toEqual({ items: [], theme: 'light' });
  });

  it('persists every save immediately', async () => {
    const id = uniqueId();
    const s = makeV3(id);
    await s.save({ items: [{ name: 'a', score: 1 }], theme: 'light' });
    const rec = await db.get<{ schemaVersion: number; data: V3 }>(appKey(id));
    expect(rec?.schemaVersion).toBe(3);
    expect(rec?.data.items).toHaveLength(1);
  });

  it('migrates v1 data through every step and keeps a pre-migration copy', async () => {
    const id = uniqueId();
    await db.set(appKey(id), { schemaVersion: 1, data: { names: ['x', 'y'] }, updatedAt: '' });
    const s = makeV3(id);
    expect(await s.load()).toEqual({ items: [{ name: 'x', score: 0 }, { name: 'y', score: 0 }], theme: 'light' });
    expect((await db.get<{ schemaVersion: number }>(appKey(id)))?.schemaVersion).toBe(3);
    expect(await db.get(`backup:${id}:v1`)).toMatchObject({ schemaVersion: 1, data: { names: ['x', 'y'] } });
  });

  it('migrates v2 data (skips the v1 step)', async () => {
    const id = uniqueId();
    await db.set(appKey(id), { schemaVersion: 2, data: { items: [{ name: 'z', score: 5 }] }, updatedAt: '' });
    expect(await makeV3(id).load()).toEqual({ items: [{ name: 'z', score: 5 }], theme: 'light' });
  });

  it('never overwrites data written by a newer schema', async () => {
    const id = uniqueId();
    const newer = { schemaVersion: 9, data: { future: true }, updatedAt: '' };
    await db.set(appKey(id), newer);
    const s = makeV3(id);
    await expect(s.load()).rejects.toBeInstanceOf(NewerDataError);
    await expect(s.save({ items: [], theme: 'light' })).rejects.toBeInstanceOf(NewerDataError);
    expect(await db.get(appKey(id))).toEqual(newer);
  });

  it('leaves stored data untouched when a migration throws', async () => {
    const id = uniqueId();
    const old = { schemaVersion: 1, data: { bad: true }, updatedAt: '' };
    await db.set(appKey(id), old);
    const s = defineStorage<{ ok: boolean }>({
      appId: id,
      schemaVersion: 2,
      initial: () => ({ ok: true }),
      migrate: () => {
        throw new Error('boom');
      },
    });
    await expect(s.load()).rejects.toThrow('boom');
    expect(await db.get(appKey(id))).toEqual(old);
  });

  it('keeps writes in order', async () => {
    const id = uniqueId();
    const s = makeV3(id);
    for (let i = 0; i < 20; i++) void s.save({ items: [{ name: 'n', score: i }], theme: 'light' });
    await s.save({ items: [{ name: 'n', score: 99 }], theme: 'light' });
    expect((await db.get<{ data: V3 }>(appKey(id)))?.data.items[0]?.score).toBe(99);
  });
});

describe('backup', () => {
  it('round-trips through export → JSON → import and runs migrations', async () => {
    const id = uniqueId();
    // Simulate an old backup made when the app was at schema v1.
    const oldBackup = JSON.stringify({
      format: 'app-hub-backup',
      formatVersion: 1,
      exportedAt: '2026-01-01T00:00:00.000Z',
      apps: { [id]: { schemaVersion: 1, data: { names: ['p'] }, updatedAt: '' } },
    });
    const s = makeV3(id);
    await s.save({ items: [{ name: 'current', score: 1 }], theme: 'light' });

    const result = await restoreBackup(parseBackup(oldBackup));
    expect(result.failed).toEqual([]);
    expect(s.peek()).toEqual({ items: [{ name: 'p', score: 0 }], theme: 'light' });
    expect((await db.get<{ schemaVersion: number }>(appKey(id)))?.schemaVersion).toBe(3);
    // previous data kept as a safety snapshot
    expect(await db.get('snapshot:pre-import')).toBeTruthy();

    const exported = await createBackup();
    expect(exported.apps[id]?.schemaVersion).toBe(3);
  });

  it('rejects files that are not backups', () => {
    expect(() => parseBackup('nope')).toThrow(/not valid JSON/);
    expect(() => parseBackup('{"format":"x"}')).toThrow(/not an app hub backup/);
    expect(() =>
      parseBackup(JSON.stringify({ format: 'app-hub-backup', formatVersion: 1, exportedAt: '', apps: { a: { data: 1 } } })),
    ).toThrow(/malformed/);
  });
});
