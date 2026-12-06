# App API reference

Everything an app may use lives in `src/core/`. Import only from there and from your own folder.

- [Manifest](#manifest)
- [Host (`useHost`)](#host-usehost)
- [Storage](#storage)
- [Backup](#backup)
- [UI components](#ui-components)
- [Sound](#sound)
- [Theme](#theme)
- [Testing](#testing)

---

## Manifest

`src/apps/<app-id>/manifest.ts`, loaded eagerly by the hub for the grid. Keep it small.

```ts
import { defineApp } from '../../core/app';
import { storage } from './storage';

export default defineApp({
  id: 'word-ladder',            // = folder name, kebab-case, never change it
  name: 'Word Ladder',
  description: 'Change one letter at a time.',
  kind: 'game',                 // 'game' | 'tool'
  icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">…</svg>',
  accentColor: '#4D6B3F',       // optional, defaults to the theme accent
  version: '0.1.0',             // semver, shown in Settings
  getTileStat: () => {          // optional; synchronous; return undefined to show "Game"/"Tool"
    const { best } = storage.peek();
    return best ? `Best ${best} steps` : undefined;
  },
  load: () => import('./App'),  // lazy-loaded UI (separate chunk)
});
```

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | Must equal the folder name. Storage is keyed by it. |
| `name` | `string` | Tile + Settings title. |
| `description` | `string` | One sentence. |
| `kind` | `'game' \| 'tool'` | |
| `icon` | `string` | Inline `<svg>` markup; use `currentColor`. |
| `accentColor?` | `string` | CSS color for the icon. |
| `version` | `string` | `"x.y.z"`. |
| `getTileStat?` | `() => string \| undefined` | Cheap and sync. Throwing is caught, but don't. |
| `load` | `() => Promise<{ default: ComponentType }>` | Always `() => import('./App')`. |

Folders starting with `_` are ignored. A manifest that fails validation is skipped (and fails `registry.test.ts`).

## Host (`useHost`)

```ts
import { useHost } from '../../core/app';

const host = useHost();
host.exit();                                         // back to the hub
host.setResumePoint('Level 3 · Hard', { level: 3 }); // powers the hub's "Continue" card
host.resumeState;                                    // { level: 3 } when opened via Continue, else undefined
host.appId;
```

Call `setResumePoint` when the user starts something worth resuming. When opened from Continue, the app should
jump straight back into that thing using `resumeState` (validate its shape first).

## Storage

Per-app data in IndexedDB, namespaced by `appId`, with schema versions and migrations.

```ts
// storage.ts
import { defineStorage } from '../../core/storage';

export interface Data { best: number; history: { date: string; steps: number }[] }

export const storage = defineStorage<Data>({
  appId: 'word-ladder',
  schemaVersion: 2,
  initial: () => ({ best: 0, history: [] }),
  migrate: (old, from) => {
    let d = old as Record<string, unknown>;
    if (from < 2) d = { ...d, history: [] }; // v1 had no history
    return d as unknown as Data;
  },
});
```

`AppStorage<T>`:

| Member | Description |
| --- | --- |
| `load(): Promise<T>` | Reads (and migrates) once, then cached. |
| `peek(): T` | Sync cached value (the hub preloads every app at startup). `initial()` if not loaded. |
| `save(data): Promise<void>` | Persists immediately; writes are ordered. |
| `update(fn): Promise<T>` | Read-modify-write. |
| `reload(): Promise<T>` | Re-read ignoring cache (used after import). |
| `subscribe(fn): () => void` | Called on every load/save. |

React:

```tsx
import { useStorage } from '../../core/storage';
const { data, ready, update } = useStorage(storage);
<button onClick={() => update((d) => ({ ...d, best: d.best + 1 }))} />
```

`useStorage` re-renders on every save and throws loading errors to the app's error boundary (data is never wiped).

**Migration rules**

- Bump `schemaVersion` on every shape change; never decrease it.
- `migrate` receives raw data and the version it was saved with; chain the steps so any old version reaches the latest.
- Before migrating, the core saves the original as `backup:<appId>:v<old>`.
- If stored data is from a *newer* schema (e.g. an old cached app version), the core throws `NewerDataError` and
  refuses to save, so nothing is overwritten.
- Add a test: `expect(migrate(oldSample, 1)).toEqual(expected)`.

Other exports: `requestPersistentStorage()`, `registeredStorages()`, `preloadAll()`, `rawDb` (hub only).

## Backup

Used by the hub's Settings; apps don't need to do anything beyond using `defineStorage`.

- `createBackup()` → `{ format: 'app-hub-backup', formatVersion: 1, exportedAt, apps: { [appId]: { schemaVersion, data, updatedAt } } }`
- `parseBackup(text)` validates a file (throws readable errors).
- `restoreBackup(file)` replaces data for apps in the file, keeps a `snapshot:pre-import`, then reloads each
  app's storage so migrations run.
- `deliverBackupFile(file)` uses the share sheet on phones (Save to Files), download elsewhere.

## UI components

`import { … } from '../../core/ui';`

| Component | Props | Notes |
| --- | --- | --- |
| `Screen` | `onBack?, backLabel?, title?, right?, footer?, bleed?, children` | Full-height, safe-area aware page; `footer` is pinned (keypad, primary button). |
| `Button` | `variant?: 'primary'\|'secondary'\|'ghost'\|'dark', block?` + button props | ≥ 48px. |
| `IconButton` | `aria-label` (required) + button props | 48×48 round. |
| `Card` | `tone?: 'surface'\|'muted'\|'dark', padded?` | |
| `StatTile` | `label, value, hint?` | Serif tabular number. |
| `SegmentedControl` | `options: {value,label,disabled?}[], value, onChange, label` | Radio group. |
| `Switch` | `checked, onChange, label` | |
| `Meter` | `value (0..1), label?` | Thin progress bar. |
| `TimerBar` | `fraction (0..1), mode: 'countdown'\|'elapsed'` | Turns accent < 25% in countdown. Drive with rAF. |
| `ComboBadge` | `combo, hotAt? = 5` | Accent from `hotAt`. |
| `Keypad` | `onKey(key), decimal?, negative?, enterDisabled?` | Keys `'0'-'9' \| '.' \| '-' \| 'back' \| 'enter'`. Fires on pointerdown. |
| `useKeyboardKeys(onKey, enabled?)` | | Hardware keyboard → keypad keys. |
| Icons | `CheckIcon, CrossIcon, BackIcon, ChevronRightIcon, BackspaceIcon, ReturnIcon, GearIcon` | `size?` |

Example game screen:

```tsx
<Screen onBack={host.exit} title="Quiz" footer={<Keypad onKey={onKey} enterDisabled={!input} />}>
  <StatTile label="Score" value={score} />
</Screen>
```

## Sound

```ts
import { playSound } from '../../core/sound';
playSound('correct'); // 'correct' | 'wrong' | 'tap' | 'complete' — silent when the hub's Sounds toggle is off
```

## Theme

CSS variables (see `src/core/theme/tokens.css`): `--color-bg`, `--color-surface`, `--color-surface-muted`,
`--color-border`, `--color-text`, `--color-text-secondary`, `--color-accent`, `--color-success`, `--font-serif`,
`--font-sans`, `--radius-sm/md/lg` (14/16/20px), `--space-1..8`, `--touch` (48px), `--feedback-ms` (150ms),
`--safe-top/bottom/left/right`. JS mirror: `import { colors, radii, fonts } from '../../core/theme'`.

Global classes: `num` (serif + tabular numbers), `muted`, `serif`, `sr-only`.

## Testing

Vitest + jsdom + fake IndexedDB (set up globally). Put tests next to code as `*.test.ts(x)`.
Test pure logic directly; test storage migrations by calling `migrate` or by writing an old record with
`defineStorage` in a test. `npm run check` runs everything.
