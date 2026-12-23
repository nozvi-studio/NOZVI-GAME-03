# Asset management step 4: marble and reveal art on demand - plan

> Executed inline (TDD) by the session that wrote it.

**Goal:** no marble art loads with Home; it comes in behind the menu after the run bundle, through the asset store.
**Spec:** `docs/superpowers/specs/2026-12-22-asset-management-design.md` (ASSET-R1, R2, R3, R6, R11).

## Decisions
- New entry kind `page`: a picture only the page (DOM) shows. The store downloads it into the browser cache, one at a time while the player watches (next to at most one file of the Phaser loader); it never becomes a GPU texture.
- Two bundles. `reveal` = the ray fans (canvas textures) and the effects a bought skin also shows; every player gets it once `run` is in. `marble` = machine, egg and coins; only when the machine is unlocked and the dock is visible, as before (MM-R3), and also after `run`.
- The screens keep their own `<img>` tags: a machine opened before the bundle is in loads its pictures itself, and the browser joins the two requests.
- A ray texture that arrives while a reveal is open is added to it, so a slow network only delays the rays.
- The three ray textures stay on the GPU once loaded, as today. The spec's "no GPU copy while closed" holds for all other marble art; freeing the rays would mean uploading them again during a reveal.

## Blast radius (GitNexus `impact`, 2026-12-23)
- `preloadMarbleAssets`: one direct caller, `createUiBridge` -> `applyNav`; rated CRITICAL only because every screen goes through the bridge. Its behaviour for the screens does not change.
- `bundles` / `installGameAssets`: `BootScene`; `REVEAL_RAY_TEXTURES`: `bundles` only; `MetaBgScene.syncBackdrop`: the reveal of Marble and Skins.

## Tasks
- [x] 1. `page` entries in `manifest.ts` and `phaserAssets.ts`, tests.
- [x] 2. `reveal` and `marble` bundles, rays out of `home`, tests.
- [x] 3. `menuArt.ts` (order: run, reveal, marble), port `warmMarble`, bridge; delete `preloadMarbleAssets`; LEGACY list shorter.
- [x] 4. Late rays in `MetaBgScene`, test.
- [x] 5. Full suite, typecheck, desktop check (Home without marble requests, order, machine and reveal pictures), log, docs. Desktop: T28. The reveal was not opened in a browser; it and the phone numbers wait for the cable.
