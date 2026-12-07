# App Hub — guide for Claude Code sessions

A personal, installable **PWA** ("My Games") that holds many small games and tools. Each app is a folder in
`src/apps/`. The owner keeps adding apps over time in separate Claude Code conversations, so **every change must
keep existing apps and saved data working**.

Stack: React 19 + TypeScript + Vite + vite-plugin-pwa. No backend, no accounts. Data lives in IndexedDB on the
phone. Deployed to GitHub Pages by GitHub Actions on every push to `main`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server (open the printed URL; use a phone-sized window, ~390×844) |
| `npm run check` | **typecheck + lint + all tests. Must pass before every commit.** |
| `npm run build` | Production build into `dist/` (includes service worker) |
| `npm test` / `npm run test:watch` | Vitest only |

Deploy = push to `main`. The workflow (`.github/workflows/deploy.yml`) runs `npm run check` and does not deploy if it fails.

## Folder structure

```
src/
  main.tsx            boots the hub: loads hub prefs + every app's data, registers the service worker
  hub/                hub shell (home, settings, registry, routing, AppHost, error boundary). Apps never import this.
  core/               STABLE shared API for all apps (see "Core API")
    app/              AppManifest type, defineApp(), useHost()
    storage/          defineStorage() (IndexedDB, per-app namespace, migrations), useStorage(), backup
    ui/               Keypad, Button, IconButton, Card, StatTile, SegmentedControl, Switch, Meter,
                      TimerBar, ComboBadge, Screen, icons, useKeyboardKeys
    theme/            design tokens (tokens.css + tokens.ts), fonts, global.css
    sound/            playSound() — respects the hub's Sounds toggle
  apps/
    _template/        copyable starter app (hidden: folders starting with "_" are not shown)
    mental-math/      Mental Math trainer
docs/APP_API.md       full reference for the manifest + core API, with examples
eslint-rules/         custom lint rule enforcing app isolation
.claude/commands/     /new-game command
```

## The app contract

Every app is `src/apps/<app-id>/` with at least:

- `manifest.ts` — `export default defineApp({ id, name, description, kind, icon, accentColor?, version, getTileStat?, load })`
  - `id` **must equal the folder name** (kebab-case) and must never change (storage is keyed by it).
  - `icon` is inline `<svg>` markup (use `currentColor`). `version` is semver.
  - `getTileStat()` returns one short line for the hub tile; must be synchronous and cheap (use `storage.peek()`).
  - `load: () => import('./App')` — the UI is lazy-loaded; keep manifest.ts tiny.
- `App.tsx` — `export default function MyApp()`; use `useHost()` for `exit()` / `setResumePoint()` / `resumeState`.
- `storage.ts` — `defineStorage({ appId, schemaVersion, initial, migrate })` (only if the app saves data).
- tests next to the code (`*.test.ts`).

The hub discovers apps with `import.meta.glob('../apps/*/manifest.ts', { eager: true })` in `src/hub/registry.ts`.
**Adding an app = adding a folder. There is no central list to edit.** Invalid manifests are skipped and fail
`src/hub/registry.test.ts`.

## Rules (do not break these)

1. **Isolation.** An app may import only from `src/core/` and its own folder (plus npm packages). Never from
   another app or from `src/hub/`. `src/core/` never imports from apps or hub. Enforced by the ESLint rule
   `hub/app-isolation` (`eslint-rules/app-isolation.js`). If two apps need the same code, move it into `src/core/`.
2. **Core is backward compatible.** Only add to the core API (new components, new optional props, new
   functions). Never rename/remove/change the meaning of something existing. If a breaking change is truly
   needed, update **every** app in the same commit and update `docs/APP_API.md`.
3. **Never lose user data.** When an app's saved shape changes: bump `schemaVersion` and add a step to
   `migrate(oldData, fromVersion)` (written as a chain: `if (from < 2) …; if (from < 3) …`). Add a test that
   migrates real-looking old data. Never reuse or rename a storage `appId`. Never clear storage.
   The core keeps a copy of pre-migration data (`backup:<appId>:v<n>`) and refuses to overwrite data from a newer schema.
4. **Save immediately** after every user action (e.g. after each answer), never only at the end of a session.
5. **One crash stays contained.** Each app runs inside an error boundary; still, guard `getTileStat` against
   empty data (the hub test calls it on empty storage).
6. **Every change passes `npm run check`.** Keep this file and `docs/APP_API.md` up to date when the architecture changes.
7. Style with design tokens (CSS variables) only. Prefix CSS classes with a short app prefix (e.g. `mm-`).

## Design tokens

Colors (CSS vars in `src/core/theme/tokens.css`):
`--color-bg #FAF9F5`, `--color-surface #FFFFFF`, `--color-surface-muted #F0EEE6`, `--color-border #E8E6DC`,
`--color-text #141413`, `--color-text-secondary #5E5D59`, `--color-accent #B9552F` (terracotta),
`--color-success #4D6B3F`.

Fonts (self-hosted via @fontsource, work offline): `--font-serif` "Source Serif 4" for headings and **all big
numbers**; `--font-sans` "Instrument Sans" for UI text. Every number uses tabular-nums (global; add class `num`
for serif numbers).

Feel: calm, lots of whitespace, radii 14–20px (`--radius-sm/md/lg`), touch targets ≥ 48px (`--touch`).
Always pair color with ✓/✗ icons (`CheckIcon`, `CrossIcon`). No emoji, no gradients. Feedback animations ≤ 150ms
(`--feedback-ms`). In games, speed first: no extra taps between problems. Mobile-first portrait, ~390×844,
safe-area aware (`--safe-top/bottom/left/right`; `Screen` handles it).

## Checklist: adding a new app

(Or run `/new-game <description>`, which follows these steps.)

1. `cp -r src/apps/_template src/apps/<app-id>` (kebab-case id, unique).
2. In `manifest.ts` set `id` (= folder name), `name`, `description`, `kind`, `icon`, `accentColor`, `version: '0.1.0'`, `getTileStat`.
3. In `storage.ts` set `appId` (= same id), `schemaVersion: 1`, `initial`, and a `migrate` stub; rename types.
4. Build the UI in `App.tsx` (and small components/screens next to it) using `src/core/ui` and tokens only.
5. Put game logic in plain TS modules and add unit tests (logic, plus a migration test once schemaVersion > 1).
6. `npm run check` — fix everything until it passes.
7. Try it with `npm run dev` at phone size.
8. Commit with a clear message (e.g. `Add <name> app`). Push to deploy.

## Mental Math notes

- Data: one log of attempts `{ mode, a, b, answer, correct, timeMs, timed, date, range, session }`; all stats
  are derived from it (`logic/`). `range` and `session` were added to the spec's fields so per-range medians and
  per-session combos can be derived.
- Ranges (`logic/ranges.ts`): 10×10 = 2–10 × 2–10, 12×12 = 2–12 × 2–12, 10×50 = 2–10 × 2–50,
  10×99 = 2–10 × 2–99, 99×99 = 11–99 × 11–99. Cells are unordered pairs (7×8 = 8×7).
- Selection (`logic/selection.ts`): 70% random / 20% weak spots / 10% never-seen per problem, falling back to random.
- Fast way (`logic/fastWay.ts`): rule order from the spec, plus a "×10" rule first; difference of squares only
  when ≤ 5 from a multiple of 10. Tests check every product 2..99 × 2..99.
- Stats (`screens/StatsScreen.tsx`, `logic/heatmap.ts`, `logic/trend.ts`): 2–99 heatmap. A cell's cap is the cap
  of the smallest range containing it; color = median correct time ÷ cap in 5 one-hue green buckets
  (darkest = fastest), grey = unseen. Zoomed out = tens blocks (square size = share seen); tap to zoom in.
  Trend = median per session for one mode + range.
- Phase status: Phase 1 (multiply) and Phase 2 (stats) done. Phase 3 (squares, percent, divide) in progress.
