# Debug isolation (DBG-R1..R10)

**Status:** Implemented 2026-12-24 (phases 1 and 2) on `refactor/debug-isolation`. **Milestone:** v0.5. **Branch:** done on `feat/ska-wave1` before it merges (owner chose "isolate debug first").

## Problem (audit 2026-12-21)
Debug code is woven into real modules:
- Session interface: `debugAddCoins`, `debugUnlockAllSkins`, `debugAddMarbles`, `debugForceNext`, `debugOdds`, `debugResetSkins`, `debugClearPity`, `debugSkipTo` (session) and `Sim.debugSkipTo` (core).
- Screens and scenes: Characters pills, Marble grant + debug sheet (`marbleDebug.ts` imported by `marbleScreen.ts`), Home export / start-level, HUD "+1" / "Key" buttons (and `d3HudLayout` reserves their height), GameScene FPS text, Shop unlocked by debug (`navModel`), `debug` flags passed through the bridge and scene params, debug runs in the run log.
- Globals: `window.__game`, `window.__audio`, `window.__summarize`; `?debug=1&motion=off` / `artPreview=1`.
- Balance keys `skins.debugGrant`, `marbleMachine.debugMarbles`.
- **`?debug=1` works in production builds**: a player can add coins, unlock every skin, force marble shots, and it is saved.

## Rules
- **DBG-R1 Separate folder.** All debug code lives in `src/debug/` (DOM, Phaser and pure parts). Real code (`src/core`, `src/meta`, `src/session`, `src/game` outside `src/debug`) never imports from `src/debug`.
- **DBG-R2 One entry point.** The only reference to debug is one guarded dynamic import in `src/game/main.ts`: `if (import.meta.env.DEV && isDebugQuery(location.search)) await import('../debug')` (or the `VITE_DEBUG=1` build flag for a test build). A production `npm run build` contains no debug code (Vite drops the branch).
- **DBG-R3 Generic seams only.** Real code exposes only neutral extension points, never debug-named APIs:
  - a screen lifecycle event (`ui:screen-mounted` / `ui:screen-unmounted` with the screen name and its root element) emitted by `uiHost` for every screen;
  - a session `reload()` that re-reads the save from the store (debug edits the save with the existing pure `src/meta` helpers, writes it, then reloads);
  - optional dependency injection at creation time where behaviour must be replaced (e.g. the marble shot source for "force next shot"), defaulting to the real implementation; production never passes them;
  - scene lifecycle events already emitted by Phaser (`create`, `shutdown`) for in-run overlays.
- **DBG-R4 No debug data in the real catalogue.** `debugGrant` / `debugMarbles` move out of `config/balance.json` into `src/debug/config.ts`.
- **DBG-R5 No debug layout in real screens.** Real layouts (HUD, Characters, Marble) never reserve space for debug controls; debug overlays float on top and may cover content.
- **DBG-R6 Debug never changes real rules.** No real code branches on a debug flag (`navModel` shop lock, run start level, debug runs, audio diagnostics, FPS text); debug achieves its effect through the seams (e.g. unlock the Shop by setting the save flag, not by a branch in `navModel`).
- **DBG-R7 Removal proof.** A test runs the main flows (boot to Home, open every dock screen, start and end a run, buy / equip a skin, a marble shot) with `src/debug` aliased to an empty module; a `npm run build:check` script builds production and fails if the bundle contains debug markers (`data-qa="*-debug-*"`, `__game`, `__summarize`, `debugGrant`).
- **DBG-R8 QA hooks are debug.** `__game`, `__audio`, `__summarize`, `motion=off`, `artPreview=1` are dev-only debug features in `src/debug`; QA tools (`tools/qa/*`) keep working against the dev server.
- **DBG-R9 Same features.** Every existing debug feature keeps working in the dev build with `?debug=1` (coins, unlock all, marbles, force / roll / reset / clear pity, Home export, start level, "+1" / "Key", FPS readout, motion off, art preview, QA handles).
- **DBG-R10 One door (owner 2026-12-25).** Every debug tool lives in the panel that the DBG bubble opens, on every screen; no debug control stands on a screen itself (only the FPS line, when it is switched on). The panel is English and holds:
  - marbles and coins (`DEBUG_MARBLES`, `DEBUG_COINS` per tap; the panel stays open);
  - marble machine odds: one slider per pocket, presets (real / no eggs / 50 % / only eggs), what an egg holds (by the odds / one colour / the last pack of a skin / "?" shards / coins), the next marble only (MM-R54), a trial of `DEBUG_ROLLS` rolls with these odds, clear pity. Changed odds hold for every shot until "Real odds" or a reload, and are never saved; with changed pocket weights nothing is guaranteed, so "no eggs" means none. The bubble turns orange while the odds or the next marble are not the real ones;
  - skins (unlock all, reset); the start level of a run from Home (starts with `&level=N`); level jumps in a run; the FPS line (off at first, remembered);
  - "Start as a new player": a fresh save but for the settings, and the game loads again (ONB-R27). A start level in the query (`&level=N`) skips intro and guide of a new player;
  - views that load the game again: sharpness (`res`), motion off, pseudo text, art preview; the log export.
  - A run stands still while the panel is open and goes on when it closes. A modal hides the bubble, never an open panel.

## Phases
1. **Phase 1 - menus and session** (DBG-R1..R4, R6..R7 for these parts): entry point + build gating, `ui:screen-*` events, `session.reload()`, move Characters / Marble / Home debug UI and every `session.debug*` method into `src/debug`, Shop unlock via the save, debug balance keys moved, removal test + build check.
2. **Phase 2 - in-run and QA hooks** (DBG-R5, R8, rest of R6): HUD skip buttons (core `Sim.debugSkipTo` becomes a debug-side helper or a neutral, documented `skipTo` with a removal-safe caller), FPS readout, start level, debug runs in the run log, `d3HudLayout` reserve removed, QA globals, motion off, art preview.

## Out of scope
New debug features; changing what any debug feature does (DBG-R10 did both later, on the owner's request).
