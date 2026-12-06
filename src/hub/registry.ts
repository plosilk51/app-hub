import type { AppManifest } from '../core/app';

/**
 * Build the list of apps from the eager glob of every src/apps/<id>/manifest.ts.
 * Pure function (takes the glob result) so it can be unit-tested.
 * - Folders starting with "_" are hidden (e.g. _template).
 * - Invalid manifests are skipped and reported, so one broken app never breaks the hub.
 */
export function buildRegistry(modules: Record<string, unknown>): { apps: AppManifest[]; problems: string[] } {
  const apps: AppManifest[] = [];
  const problems: string[] = [];
  const seen = new Set<string>();

  for (const [path, mod] of Object.entries(modules)) {
    const folder = folderOf(path);
    if (!folder || folder.startsWith('_')) continue;
    const manifest = (mod as { default?: unknown } | undefined)?.default;
    const issue = validateManifest(manifest, folder);
    if (issue) {
      problems.push(`${path}: ${issue}`);
      continue;
    }
    const m = manifest as AppManifest;
    if (seen.has(m.id)) {
      problems.push(`${path}: duplicate app id "${m.id}"`);
      continue;
    }
    seen.add(m.id);
    apps.push(m);
  }
  apps.sort((a, b) => a.name.localeCompare(b.name));
  return { apps, problems };
}

export function folderOf(path: string): string | undefined {
  const parts = path.split('/');
  return parts[parts.length - 2];
}

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SEMVER_RE = /^\d+\.\d+\.\d+$/;

/** Returns a problem description, or null if the manifest is valid. */
export function validateManifest(m: unknown, folder: string): string | null {
  if (typeof m !== 'object' || m === null) return 'manifest.ts must `export default defineApp({...})`';
  const x = m as Record<string, unknown>;
  if (typeof x.id !== 'string' || !ID_RE.test(x.id)) return 'id must be kebab-case';
  if (x.id !== folder) return `id "${x.id}" must equal the folder name "${folder}"`;
  if (typeof x.name !== 'string' || !x.name) return 'name is required';
  if (typeof x.description !== 'string') return 'description is required';
  if (x.kind !== 'game' && x.kind !== 'tool') return 'kind must be "game" or "tool"';
  if (typeof x.icon !== 'string' || !x.icon.trim().startsWith('<svg')) return 'icon must be inline <svg> markup';
  if (typeof x.version !== 'string' || !SEMVER_RE.test(x.version)) return 'version must be semver like "1.0.0"';
  if (typeof x.load !== 'function') return "load must be () => import('./App')";
  if (x.getTileStat !== undefined && typeof x.getTileStat !== 'function') return 'getTileStat must be a function';
  if (x.accentColor !== undefined && typeof x.accentColor !== 'string') return 'accentColor must be a string';
  return null;
}

const modules = import.meta.glob('../apps/*/manifest.ts', { eager: true });
const built = buildRegistry(modules);
if (built.problems.length) console.error('[hub] skipped invalid apps:\n' + built.problems.join('\n'));

export const apps: AppManifest[] = built.apps;
export const registryProblems = built.problems;
export const getApp = (id: string) => apps.find((a) => a.id === id);

/** Safe wrapper: a throwing getTileStat must not break the hub grid. */
export function tileStat(app: AppManifest): string | undefined {
  try {
    return app.getTileStat?.();
  } catch (e) {
    console.error(`[hub] getTileStat failed for ${app.id}`, e);
    return undefined;
  }
}
