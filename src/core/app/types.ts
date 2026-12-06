import type { ComponentType } from 'react';

export type AppKind = 'game' | 'tool';

/**
 * The contract every app exports from `src/apps/<app-id>/manifest.ts` (as the default export).
 * Keep manifest.ts tiny: it is loaded eagerly for the hub grid. Put UI in App.tsx (lazy-loaded).
 */
export interface AppManifest {
  /** Must equal the folder name: src/apps/<id>/. kebab-case. Never change it after release (storage is keyed by it). */
  id: string;
  name: string;
  /** One sentence, shown in Settings. */
  description: string;
  kind: AppKind;
  /** Inline SVG markup (a full <svg> element, viewBox 0 0 24 24 recommended, use currentColor). */
  icon: string;
  /** Optional CSS color for the tile icon. Defaults to the theme accent. */
  accentColor?: string;
  /** Semver of the app, e.g. "1.0.0". Shown in Settings. */
  version: string;
  /** One short line for the hub tile, e.g. "Best combo ×14". Must be synchronous and cheap. */
  getTileStat?: () => string | undefined;
  /** Lazy import of the app's UI: () => import('./App'). */
  load: () => Promise<{ default: ComponentType }>;
}

/** Identity helper that gives type-checking and autocompletion for manifests. */
export function defineApp(manifest: AppManifest): AppManifest {
  return manifest;
}
