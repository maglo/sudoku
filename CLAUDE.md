# Sudoku – coding instructions

Offline Sudoku PWA for iPhone, served by GitHub Pages from `main` at https://maglo.github.io/sudoku/.

## Shape of the project
- **Everything is in `index.html`**: CSS in `<style>`, all logic in one IIFE `<script>`. No build step, no frameworks, no runtime dependencies, no CDN. Keep it that way; the app must work in airplane mode.
- `sw.js`: cache-first service worker. `FILES` lists everything cached.
- `package.json`, `tests/`, `.github/`: dev tooling only, never loaded by the app.

## Rules
- **Bump `VERSION` in `sw.js` whenever any cached file changes**, otherwise installed phones keep the old copy. CI fails a PR that forgets.
- A new asset (icon, font) must be added to `FILES` in `sw.js`. `npm run check` verifies this.
- **UI text is Swedish.** Match the existing tone and terms: bräde, försök, löst, ge upp, kandidater, exklusiv.
- **Do not change `generate(seed, level)` or `rng`.** A board is identified only by level + seed. Shared links (`#medel-1234`), history and records all depend on the same seed giving the same puzzle forever. If puzzles must change, give the new generator new link and record keys and keep the old one for old boards.
- **Saved data lives in localStorage key `sudoku-v2`** as `{state, level, boards}`. Keep old data readable: add migration in `loadData` (see `migrateRecords`) rather than renaming keys or dropping fields.
- `history` inside the script is the **undo stack**. Use `window.history` for the browser History API.
- Phone first: check layouts at 390×844, and keep the header fitting there. Wide layouts (>760px) get the side panel.
- Support light and dark: use the CSS variables (`--ink`, `--muted`, `--accent`, ...), never hard-coded colours.
- Match the existing code style: compact, `$()` for getElementById, state in `S` (null = no game), `render()` redraws everything from state, then `save()`.

## Data model
- `S`: current game. `phase` is `active | paused | won | gaveup`.
- `boards["level-seed"]`: every board played or received via link: `best`, `n` (finished attempts), `wins`, `last`, `tries[]` (`r`: `won | gaveup | aborted`, newest first, max 30), `shared`.
- Finished attempts go through `recordTry(result)`. Game outcomes must not write `boards` any other way.

## Checks
```
npm install
npm run check   # static: script parses, sw.js FILES exist, manifest valid. BASE=origin/main also checks the VERSION bump
npm test        # headless Chromium smoke test of start, give up, retry, solve, share links
```
CI (`.github/workflows/ci.yml`) runs both on pushes to `main` and on every PR. Run them before pushing. When you add a user-facing flow, add a step for it to `tests/smoke.mjs`.
