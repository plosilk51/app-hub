# App Hub — guide for Claude Code sessions

A personal, installable **PWA** ("My Projects") that holds many small games and tools. Each app is a folder in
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
    life-board/       Life Board: goals, steps and tasks on a pannable board, joined by lines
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

- Data (`storage.ts`, schemaVersion 3): one chronological log of attempts
  `{ mode, a, b, variant?, answer, correct, timeMs, timed, date, range, session }` plus prefs
  `{ mode, rangeByMode, timed, caps }`. All stats are derived from the log. `range`, `session` and `variant` were
  added to the spec's fields. v1→v2 moved `prefs.rangeId` into `prefs.rangeByMode`; v2→v3 added `rangeByMode.mem` (both tested in `storage.test.ts`).
- Modes live in `logic/modes/`: one `ModeEngine` per mode (`index.ts`: prompt, expected answer, isCorrect,
  fastWay, keypad keys, ranges) and one `Pool` per range (`pool.ts`). Selection (70% random / 20% weak / 10%
  never-seen), weak spots and mastery are generic over pools. To add a mode: write a pool + engine, add it to
  `ENGINES`/`MODES`, add tests.
- Ranges: multiply/divide 10×10 = 2–10 × 2–10, 12×12 = 2–12², 10×50 = 2–10 × 2–50, 10×99 = 2–10 × 2–99,
  99×99 = 11–99 × 11–99 (cells are unordered pairs, 7×8 = 8×7). Divide = (a·b) ÷ a with the same cells and caps
  as multiply. Squares 11²–99². Percent: Mixed + one range per type (of / what / change / reverse).
- Correctness: exact for ×, ÷, x². Percent accepts ±0.5% of the exact value for values (of, reverse) and
  ±0.5 percentage points for answers that are percentages (what, change); the exact value is shown.
- Mastery: grid modes = share of cells whose latest attempt is right within the cap. Percent (no finite grid) =
  share of the last 20 answers of that type right within the cap.
- Fast way: multiply (`logic/fastWay.ts`) uses the spec's rule order plus a "×10" rule first; difference of
  squares only when ≤ 5 from a multiple of 10. Squares: ending in 5 / near 100 / up–down. Divide: chunk out tens.
  Percent: fractions (12.5% = 1/8…), swap x% of y = y% of x, build from 10%/5%/1%. Tests check every
  product/square/quotient up to 99 and thousands of random percent problems.
- One-minute sprint (`logic/sprint.ts`, `screens/SprintScreen.tsx`): as many 12×12 problems as possible in 60 s,
  started from its own card on the home screen. Not a `Mode`: attempts are normal `mul` / `12x12` ones with
  `sprint: true` (optional field, so no schema bump). Deck = all 66 cells shuffled, not weighted to weak spots, so
  scores are comparable. A right answer is accepted as soon as it is typed; Enter on a wrong one = miss, move on.
  Score = correct answers; record = `bestSprint()`. Sprint answers feed mastery, weak spots and the heatmap, but not
  best combo, session comparisons or the trend.
- Stats (`screens/StatsScreen.tsx`, `logic/heatmap.ts`, `logic/trend.ts`): 2–99 multiplication heatmap. A cell's
  cap is the cap of the smallest range containing it; color = median correct time ÷ cap in 5 one-hue green buckets
  (darkest = fastest), grey = unseen. Zoomed out = tens blocks (square size = share seen); tap to zoom in.
  Trend = median per session for one multiply range.
- Number memory (`logic/modes/memory.ts`, mode `mem`): show a number, hide it, then type it. Levels are the
  ranges: 4–12 digits, each with its own look/wait time (default `mem-5` = 5 s look, 5 s wait; harder levels add
  digits, cut look time per digit and lengthen the wait). `RangeDef.showMs/waitMs` drive the look → wait → answer
  phases in `GameScreen`; Enter while looking hides it early; keys are ignored until the wait ends. Attempt
  a = number, b = digits, timeMs = typing time; cap key `memory`. Open pool (mastery = last 20 of that level).
  Miss tip = chunking + digits in place. Stats screen lists played levels.
- Phase status: Phases 1–3 of the original spec are done.

## Life Board notes

- Data (`storage.ts`, schemaVersion 3): `{ pages, currentPageId, items: Record<id, Item>, edges: {from,to}[],
  prefs: { theme, syncUrl, docUrl } }`. v1→v2 added `prefs.syncUrl`/`docUrl`; v2→v3 added `color2`, `list`, `choice`,
  `chosen` to every item (both tested in `logic/board.test.ts`). Item = `{ id, pageId, title, kind: 'goal'|'step'|'task'|'list',
  color, color2: ColorId|null, x, y, done, notes, list: {id,text,done}[], choice: boolean, chosen: id|null, createdAt }`
  (UI names: Goal / Box / Task / List). An edge means "`to` sits under `from`"; it is a graph (multi-parent), same page
  only, no duplicates, self-edges or cycles. `initial()` is the sample board in `sample.ts`.
- Half colour: `color2` = a second meaning; CSS `.lb-half.lb-c2-*` splits the fill/outline corner to corner (`--lb-gf2/gl2/tl2`).
- Insert in the middle: `insertBetween` / `insertNewBetween` turn from→to into from→X→to (pushing `to` and what is under it
  away when there is no room). The board shows a + on each line of the open item; the sheet's "Put it in the middle of a line".
- List: `kind: 'list'` shows its checklist rows on the board (tap a row to tick it). A list with no children counts its rows.
- Either/or: `choice` makes the children options; `chosen` is the pick. Only the pick counts toward progress; an
  undecided choice counts as one undone thing; options not picked (and what is only under them) are "set aside"
  (`setAside`): faded, dashed line, not counted in the page summary.
- Pure logic: `logic/graph.ts` (children/parents, leaves, progress roll-up, cycle check, page summary),
  `logic/board.ts` (every state change: add/move/delete items, connect, pages, legend, theme), `logic/notes.ts`
  (Markdown subset `- `, `**bold**`, `[[Title]]` parsed to data, rendered as React, never as HTML),
  `logic/layout.ts` (edge Bézier paths, child placement, fit, zoom, focus). All tested.
- Progress (`countedLeaves`): deduplicated descendants with no children (or an open either/or), following only the
  picked option of an either/or; a leaf List adds its rows. No children = own flag.
  The header and tile count "things" = items on the page with no children, other than goals.
- Board (`Board.tsx`): pan/zoom is a CSS transform written straight to the DOM (no React render). Item sizes come
  from a ResizeObserver; dragging re-renders via rAF and saves on drag end only. Taps under 7px open an item.
- Theme is scoped: `.lb-root[data-theme]` defines every `--lb-*` colour and, in dark mode, re-points the core
  `--color-*` tokens inside the app only, so core components follow. The hub never changes.
- Google Doc sync (so Claude can read the board from any chat): the user deploys the Apps Script in
  `driveScript.ts` as a web app in their own Google account and pastes its `/exec` URL in the Pages sheet. The URL is
  user data (IndexedDB), never in the repo. `useDriveSync.ts` posts `{ markdown, images }` (text/plain, no preflight)
  2.5 s after the text export changes and once per app open; the script rewrites one Doc "Life Board".
  `logic/export.ts` = the text (tree, row-by-row layout with x/y, colours, directed lines; `{{picture N}}` marks
  where each page's PNG goes); `logic/snapshot.ts` + `picture.ts` draw each page on a canvas in light mode
  (colours in `logic/palette.ts`, mirrored from `lb.css`). "Copy board as text" copies the same text.
