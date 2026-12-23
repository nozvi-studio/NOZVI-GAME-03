# Asset management step 3: PLAY and the run bundle - plan

> Executed inline (TDD) by the session that wrote it.

**Goal:** in-run assets leave the loading screen, load behind Home, and PLAY waits for that same load.
**Spec:** `docs/superpowers/specs/2026-12-22-asset-management-design.md` (ASSET-R2, R3, R6, R8, R9).

## Decisions
- One door: the bridge's `startRun` is the only way into a run, so the gate is `PhaserPort.prepareRun(done)`; it replaces `ensureSkins`. `beginRun` no longer loads anything.
- The wait has a limit, the veil's own (`ui.runVeil.maxMs`). After it the run starts with the drawn fallbacks. HUD icons have no fallback, but they are inline SVG and need no network; a head that has not arrived is not drawn.
- A rig counts as loaded only with its page images (fixes the half-loaded case of TI-43 / RIG-BOARD-R8), otherwise a run started at the limit would show nothing where a rock is.
- `GameScene.preload` keeps only the skin rig; the static `preload` helpers of the hazard, pickup and prop layers are deleted.
- The bundle starts in the unused part of the loading screen's 2.5 s, right after Home's files, and goes on behind Home. Changed during the work: a delay after Home was tried first and dropped (T16-T18).
- One file at a time while the player watches, all at once under the PLAY veil (T17).

## After the review
- The store has its own loader scene (`AssetLoaderScene`); `RigLoaderScene` is unchanged from v0.5, so a skin preview neither waits for a bundle nor loads one file at a time.
- The board heads are one bundle (`heads`) that follows the equipped skin, with their fallback files; `capyTextures.ts` is gone.
- An error while preparing a run is reported and the run still starts; Escape under the veil no longer goes Home.

## Tasks
- [x] 1. `runAssets.ts` (background, prepare with a limit), tests.
- [x] 2. `rigCache.isRigLoaded`, used by every rig layer, tests.
- [x] 3. Wire Boot, Home, port, bridge, `beginRun`, `GameScene`; delete the old preloads; LEGACY list shorter.
- [x] 4. Full suite, desktop cases (PLAY at once, slow network, missing rock), phone, log, review.
