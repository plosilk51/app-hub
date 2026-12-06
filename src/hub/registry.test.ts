import { registeredStorages } from '../core/storage';
import { apps, buildRegistry, registryProblems, validateManifest } from './registry';

const valid = (id: string) => ({
  default: {
    id,
    name: id,
    description: 'd',
    kind: 'game',
    icon: '<svg></svg>',
    version: '1.0.0',
    load: () => Promise.resolve({ default: () => null }),
  },
});

describe('registry', () => {
  it('discovers apps by folder and hides folders starting with "_"', () => {
    const r = buildRegistry({
      '../apps/b-game/manifest.ts': valid('b-game'),
      '../apps/a-game/manifest.ts': valid('a-game'),
      '../apps/_template/manifest.ts': valid('_template'),
    });
    expect(r.apps.map((a) => a.id)).toEqual(['a-game', 'b-game']);
    expect(r.problems).toEqual([]);
  });

  it('skips invalid manifests instead of crashing', () => {
    const r = buildRegistry({
      '../apps/ok/manifest.ts': valid('ok'),
      '../apps/wrong-folder/manifest.ts': valid('other'),
      '../apps/broken/manifest.ts': {},
    });
    expect(r.apps.map((a) => a.id)).toEqual(['ok']);
    expect(r.problems).toHaveLength(2);
  });

  it('validates fields', () => {
    expect(validateManifest({ ...valid('x').default, version: 'one' }, 'x')).toMatch(/version/);
    expect(validateManifest({ ...valid('x').default, kind: 'toy' }, 'x')).toMatch(/kind/);
    expect(validateManifest({ ...valid('x').default, icon: 'star' }, 'x')).toMatch(/icon/);
  });

  // Guards every real app in the repo: catches a bad manifest in a future app before deploy.
  it('every real app manifest is valid', () => {
    expect(registryProblems).toEqual([]);
    expect(apps.length).toBeGreaterThan(0);
  });

  it('every storage namespace belongs to an app folder', () => {
    const ids = new Set([...apps.map((a) => a.id), '_template']);
    for (const s of registeredStorages()) expect(ids.has(s.appId)).toBe(true);
  });

  it('getTileStat works on empty data', () => {
    for (const app of apps) expect(() => app.getTileStat?.()).not.toThrow();
  });
});
