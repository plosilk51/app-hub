---
description: Scaffold a new game or tool in the app hub from src/apps/_template, build it, check it, commit it
argument-hint: <short description of the game or tool>
---

You are adding a new app to this app hub. The user's description: **$ARGUMENTS**

First read `CLAUDE.md` and `docs/APP_API.md`. Follow their rules exactly (isolation, backward-compatible core,
storage migrations, save after every action, design tokens).

## 1. Ask a few questions (one message, then wait for answers)

Ask only what the description leaves open, at most 5, each with a suggested default so the user can just say "defaults":
- Name and app id (kebab-case folder name), and whether it's a `game` or `tool`.
- The core loop / what one round looks like, and how it ends.
- What should be saved (high score, history, settings) and what the hub tile should show.
- Input style (keypad, taps, text) and whether there is a timer.
- Anything from an existing app it should feel like.

## 2. Scaffold

1. `ls src/apps` and pick an id that doesn't exist yet.
2. `cp -r src/apps/_template src/apps/<id>` and rename the CSS file and class prefix.
3. Update `manifest.ts` (id = folder name, name, description, kind, an inline SVG icon using currentColor,
   accentColor from the design tokens, version `0.1.0`, getTileStat using `storage.peek()`).
4. Update `storage.ts` (appId = id, schemaVersion 1, initial data, migrate stub that returns old data).
5. Delete the template's counter UI and its test.

## 3. Build it

- Small components; pure game logic in `logic/*.ts` with no React.
- Use `src/core/ui` components (`Screen`, `Keypad`, `Button`, `Card`, `StatTile`, …) and tokens only.
- Save to storage right after every action. Call `useHost().setResumePoint(...)` when a round starts and handle
  `resumeState`.
- Serif for big numbers, ✓/✗ icons with colors, touch targets ≥ 48px, animations ≤ 150ms, no emoji, no gradients.
- Do not import from other apps or from `src/hub`. If something shared is missing from core, add it to core in a
  backward-compatible way and document it in `docs/APP_API.md`.

## 4. Test and check

- Unit tests for the logic (scoring, generation, win/lose rules) next to the code.
- Run `npm run check` and fix until it passes. Run `npm run build` once.
- If you changed core, also confirm every other app's tests still pass (they run in `npm run check`).

## 5. Commit

- Update `CLAUDE.md` if you changed architecture or added core API.
- Commit with a clear message such as `Add <Name> app`. Then tell the user what you built, how to try it
  (`npm run dev`), and that pushing to `main` deploys it.
