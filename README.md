# My Projects — personal app hub

One installable app on your phone that holds many small games and tools. Works fully offline after the first
load. Data stays on the phone (IndexedDB), with Export/Import backups in Settings.

First app: **Mental Math** — multiplication drills up to 99×99 with fast-way hints and weak-spot practice.

Live site (after the first deploy): **https://plosilk51.github.io/app-hub/**

## Run locally

```bash
npm install
npm run dev        # open the printed URL; use a phone-sized window
npm run check      # typecheck + lint + tests (must pass before committing)
npm run build      # production build into dist/
```

Node 22 or newer.

## Deploy to GitHub Pages (one-time setup)

1. On GitHub open the repo → **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**. (Nothing else to configure.)
3. Push to `main` (or open **Actions → Check and deploy → Run workflow**).
4. The workflow runs `npm run check` first. If typecheck, lint or any test fails, nothing is deployed.
5. When it's green, the site is at `https://<your-user>.github.io/<repo-name>/`.

After that, every push to `main` deploys automatically. The app updates itself on the phone the next time it's
opened with a connection (it may take one extra launch).

Note: GitHub Pages on a free account requires the repository to be public.

## Install on your phone

**iPhone (Safari)**
1. Open the site URL in **Safari** (not Chrome; iOS only installs from Safari).
2. Tap the **Share** button → **Add to Home Screen** → **Add**.
3. Open it once from the Home Screen while online so everything is cached. After that it works offline.

**Android (Chrome)**
1. Open the site URL in Chrome.
2. Tap **Install app** in the banner, or **⋮ menu → Add to Home screen / Install app**.
3. Open it once while online; then it works offline.

## Back up your data

Data lives only on the phone. In the hub open **Settings → Backup → Export** and save the file (Files, iCloud,
Drive). The hub shows "last backup X days ago" and reminds you after 7 days. To restore, **Import** the file;
you'll be asked to confirm first, and older backups are upgraded automatically.

On iPhone, Safari can delete website data that hasn't been used for a few weeks; an installed Home Screen app is
much safer, and the hub asks the browser for persistent storage on first launch. Keep exporting anyway.

## Adding a new app

Open this repo in Claude Code and run:

```
/new-game a word game where you change one letter at a time
```

It asks a few questions, copies `src/apps/_template`, builds the app, runs `npm run check` and commits.
Push to deploy. Manual steps and all the rules are in [CLAUDE.md](CLAUDE.md); the API is in
[docs/APP_API.md](docs/APP_API.md).
