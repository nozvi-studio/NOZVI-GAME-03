# SKA S2 - Rig state machine, fallbacks, on-demand rig loader - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Also follow `AGENTS.md` in the game repo (it overrides any default in this plan).

**Goal:** One pure state machine drives every rigged head (priority, drop, sticky `dead`, restart, context, menu-only fidgets), one fallback matrix decides what each skin layer does under Reduce Motion / non-WebGL, and skin rigs load on demand through one shared LRU loader (equipped skin pinned + at most 2 others), so the 5 existing skins behave as today while GPU memory stays bounded.

**Repo:** `D:\Working\ASOL\NOZVI\NOZVI-GAME-03` (Mango Snake, Phaser 3 + Vite + TypeScript strict + Vitest).

**Branch:** `feat/ska-s2-rig-state`, created from `version/v0.4` (which contains S1, merge `2abb6fd`, and the rig fix `f3e254b`). The lead creates the branch and a worktree `D:\Working\ASOL\NOZVI\NOZVI-GAME-03-ska-s2` (as for S1: `node_modules` junction to the main checkout, never run `npm install`). The worker commits on the branch; only the lead merges.

**Spec:** `docs/superpowers/specs/2026-12-13-skin-anim-tiers-design.md` (SKA). S2 = section 10 row S2 = SKA-R1..R8 (6.1), R9..R10 (6.2), R11..R14 + R12b (6.3), plus the `balance.skinAnim` block of section 7 (deferred from S1). Read sections 0, 2, 3, 5, 6.1-6.3, 7, 9, 10 before starting. Model for format: `docs/superpowers/plans/2026-12-13-ska-s1-skin-data.md`.

**Architecture:**
- Pure (no Phaser) modules live next to `snakeRigModel.ts` in `src/game/art/` (the same pattern as `snakeRigModel.ts`, `hazardRigModel.ts`, `skinFxModel.ts`; `src/game` may import `src/core/index.ts` only, `docs/ARCHITECTURE.md`):
  - `snakeRigModel.ts` (extended): clip set gains `fidget_1` / `fidget_2`, fidget durations, idle-loop count in `stepSnakeRig` (R1, R6, R7).
  - `snakeRigMachine.ts` (new): contexts, priority, request rules, fidget cadence and the combined machine (R2-R5, R7, R8). Split from `snakeRigModel.ts` to keep files under ~300 lines (CODEMAP convention).
  - `skinAnimMode.ts` (new): the Reduce Motion x WebGL fallback matrix (R9, R10).
  - `skinRigLoaderModel.ts` (new): the pure LRU (R11-R14, stale callbacks).
- Thin Phaser adapters:
  - `skinRigLoader.ts` (new, R12b): `SkinRigLoader`, one instance per game in `game.registry` (`skinRigLoader`), shared by `MetaBgScene` and `GameScene`; emits `rigReady(id)` / `evict(id)`; frees the Rigby2D cache entry, the Phaser page textures and the Rigby2D renderer's own GL copy of each page.
  - `snakeRig.ts`: `SnakeRig` holds a machine instead of a bare clip state; gets a context and (MetaBgScene hero only) fidgets.
  - `MetaBgScene` creates overlay rigs on `rigReady` and destroys them on eviction; `uiHost` hides only the portrait the live rig replaces; Characters debounces preview loads; Marble starts the won skin's load at shot commit and runs the reveal under context `reveal`.

**Tech stack:** TypeScript strict, Vitest (+ happy-dom for `tests/game/dom/`), Phaser 3 + vendored Rigby2D 0.5.1 (`src/game/vendor/rigby2d/`, do not edit), JSON config.

## Lead decisions (2026-12-14) - binding; they override the tasks below where they differ

- **D1** any started clip restarts the idle-loop count: confirmed. **D2** a second `dead` restarts `dead` (today's
  behaviour): confirmed. **D5** uiHost hides only the portrait the live rig replaces: confirmed (the halo showing
  while a static head waits is acceptable). **D6** R14 reading: confirmed. **D7** non-WebGL: Epic marking animates
  (it is Graphics) and the unlock burst plays (FX counts scaled by `nonWebglCountScale`): confirmed.
- **D3** keep the existing pattern: `fidget1Ms` / `fidget2Ms` in `ui.snakeRig.skins.<id>`; ADD a test that reads each
  rigged skin's JSON and asserts every configured clip duration (base clips and fidgets) matches the JSON animation
  duration within 1 ms (ART-004 ANIM-PUP-R2). A fidget clip without a duration key never plays.
- **D4** free the Phaser texture, the cache entry AND the vendored Rigby2D GL copy on eviction: confirmed. The Task 13
  memory gate must count both: Phaser texture keys AND the Rigby2D renderer's texture map (via the vendor internals
  you found), <= 3 rig atlas pages each after browsing every skin in Characters.
- **Q9 boot:** the equipped rig loads in `MetaBgScene.preload`; Task 13 must capture Home at its first frames
  (shot.mjs at 300/600/1000 ms) and show NO static-head flash for the equipped rigged skin. If it flashes, keep the
  equipped rig in Boot (read the equipped id from the save there) - say which.
- **Q10:** yes, add "superseded by SKA-R12" to ANIM-CAT-R4 in its spec in Task 14.
- **Q11:** the lead rebuilt the GitNexus index with `--force` on 2026-12-14; module functions resolve correctly now
  (`context playSnakeRig` -> src/game/art/snakeRigModel.ts:123). Use `impact` for them.
- **Q12:** confirmed (`snakeRigMachine.ts` + its own test file; spec §9 table location is guidance).
- **Worktree:** edit only in `D:\Working\ASOL\NOZVI\NOZVI-GAME-03-ska-s2` (branch `feat/ska-s2-rig-state`, created by
  the lead; `node_modules` is a junction - never `npm install`). Commit on that branch; the lead merges.
- **Behaves as today** is the S2 bar (spec §10): any visible change on Home, Characters, a run, the death card or the
  Marble reveal for the existing 5 skins is a defect, except the intended static-head fallback while a non-equipped
  rig loads in Characters.

## Decisions taken in this plan (lead to confirm; each is also an open question at the end)

- D1 The fidget idle-loop counter restarts whenever any other clip starts (poke, celebrate, ...), not only after a fidget (open question 1).
- D2 A second `dead` request while `dead` plays restarts `dead` (R3 "priority >= interrupts" + R5 "restart"); every other request is dropped while `dead` (R4) (open question 2).
- D3 Fidget durations are per-skin keys `ui.snakeRig.skins.<id>.fidget1Ms` / `fidget2Ms` (section 7: "clip durations go in `ui.snakeRig.skins.<id>`"). A fidget plays only if the profile count allows it, the clip is in the skeleton JSON and its duration is configured; otherwise it is inert (R16 fallback). Capy has `fidgets: 1` but no clip and no duration in S2, so it never fidgets (S3 adds both).
- D4 Eviction also deletes the Rigby2D renderer's GL copy of each atlas page (the vendored renderer uploads its own texture per page, see Blast radius note), not only the Phaser texture and cache entry named in R11 (open question 4).
- D5 `uiHost` stops hiding every rigged portrait while any rig is ready; it hides only the portrait of the skin whose rig is shown now (`MetaBgScene.liveHeroSkins()`), else a preview of a not-yet-loaded skin would show no head at all (open question 6).
- D6 Reveal (R14): `MetaBgScene` snapshots the skins with a ready overlay rig when context becomes `reveal`; during the reveal a skin outside that snapshot (e.g. the won skin equipped from the reveal card) keeps the static head; back in `menu` it swaps in (open question 5).
- D7 R10 is silent on Epic marking motion and the unlock burst on non-WebGL: the matrix keeps both on (open question 7). They have no S2 consumer.

## Global constraints (from AGENTS.md and the spec)

- All files you write are English only. Conventional Commits. No `--no-verify`.
- No magic numbers in code: tuning lives in `config/balance.json` (AGENTS.md section 6). Spec rule ranks (clip priority) are named constants with the SKA id in a comment.
- Requirement ID in every new test name (`SKA-R3 ...`) and a one-line `// SKA-Rxx` comment at each main implementing function (AGENTS.md section 2b.8).
- One task branch: `feat/ska-s2-rig-state`; merged back to `version/v0.4` with `git merge --no-ff` by the lead after review.
- GitNexus before any other search tool (AGENTS.md section 2c): `context` before editing a symbol, `impact` if a signature changes, `detect_changes` before the final commit. Workers never run `gitnexus analyze`. Known index defect (2026-12-14, see Blast radius): exported module-level functions resolve to wrong nodes; class methods resolve correctly. For module functions use grep and say so in one line.
- Test scope (AGENTS.md section 6b): while working run only `npx vitest run <path>`; before EVERY commit run `npm test` then `npm run typecheck` (sequentially, both green).
- Windows: if Vitest does not start or times out, add `--configLoader native --pool threads --maxWorkers 2`. `tests/core/fairness/fullTable.test.ts` may time out under full-suite load: re-run it alone before treating it as a failure.
- Dev server: `npm run dev -- --port 5182 --strictPort`. Never port 5173.
- `git checkout` / `git commit` may need the sandbox bypass on Windows; if checkout fails to write `.git/HEAD`, run `git symbolic-ref HEAD refs/heads/<branch>`.
- Do not edit `src/game/vendor/rigby2d/*` (vendored). Read it only through the internals this plan names.
- S2 done-when (spec section 10): existing skins behave as today; fidget code covered by tests with a fake clip list; memory gate passes (headless proxy here, Redmi 12 gate by the lead).
- No rig has a `fidget_*` clip yet; fidget playback must be inert when the clip is missing (R16).
- Out of S2 (do not build): themed FX shapes (R19), Epic eat-pop / death burst / unlock burst (R20), tail tip (R21), Epic markings drawing (R22), Epic SFX (R23), new skins, capy `fidget_1` (S3).

---

## Blast radius (AGENTS.md section 2c, plan step)

GitNexus index: built at `f3e254b` = current `version/v0.4` HEAD, status "up-to-date". **Defect found:** `impact` / `context` on exported module-level functions (`playSnakeRig`, `stepSnakeRig`, `shouldUseSkinRig`, `parseBalance`, `createSkinFx`, `setActiveSkin`, `createUiHost`) returns the same 156-257 unrelated callers (`text.ts`, `touchFx.ts`, `tools/*`), and `context playSnakeRig` reports uid `File:src/core/hazards/collision.ts`. Class methods resolve correctly. Rows for module functions therefore come from grep (fallback allowed by AGENTS.md 2c 1b); method rows come from `impact`. **Lead: rebuild the index (`node .gitnexus/run.cjs analyze --index-only --workers 2`, add `--force` if the defect stays) before workers start.**

| Changed symbol | Change | Callers / flows hit (source) | Risk |
|---|---|---|---|
| `playSnakeRig`, `stepSnakeRig`, `animDurationMs`, `SnakeRigState` (`snakeRigModel.ts`) | clip type widens to `SnakeRigClip` (adds fidgets); `stepSnakeRig` result gains `idleLoops` | grep: only `SnakeRig.play/update/updateOverlay` + `tests/game/snakeRigModel.test.ts` (several `toEqual({ state, switched })` assertions must gain `idleLoops: 0`) | MEDIUM: every rig head (run eat/dead, death card, menus) steps through it |
| `SnakeRig.play` | becomes a request under priority/context rules; returns `boolean` | impact CRITICAL, d1: `SnakeRig.reset`, `GameScene.handleEvents` (eat, dead), `HudScene.showDeathHero` (dead), `MetaBgScene.playHeroAnim`; d2 `GameScene.startRun/update`, `HudScene.show`; 9 flows (Move -> Reset, OnKey -> IsWebGL, OnResume -> Reset, OnComplete -> Destroy, ...) | HIGH: a wrong rank would drop `eat` / `dead` in a run. In a run only `eat`, `dead`, `reset` occur: `eat` from idle/eat passes, `dead` passes from everything |
| `SnakeRig.reset` | forces idle (the only exit from `dead`, R4); was `play('idle')` | impact: d1 `GameScene.startRun`; flows Reset | MEDIUM: if it went through the request path, a new run would keep the dead head |
| `SnakeRig.create`, `SnakeRig.createOverlay` | optional `opts` (`context`, `fidgets`) | impact create: d1 `GameScene.syncHeadMode`, 8 flows; createOverlay HIGH: `HudScene.showDeathHero`, `MetaBgScene.initSnakeHeroOverlay` | LOW (optional arg, defaults = today) |
| `SnakeRig.preload` | removed; replaced by `SnakeRig.preloadProps` + loader | impact: `BootScene.preload`, `GameScene.preload`, `MetaBgScene.preload` (3 direct); tests `snakeRig.test.ts` "preload queues all 5 rigs", "BootScene.preload queues all 5 rigged skins" (rewritten under SKA-R12) | HIGH behaviour: Boot no longer loads 4 of 5 skin rigs; the equipped one now loads in MetaBgScene / GameScene preload |
| `SnakeRig.isLoaded` | unchanged code; now means "resident" | impact CRITICAL: `syncHeadMode`, `HudScene.show`, `MetaBgScene.canShowRig/initSnakeHeroOverlay`, `SnakeRig.preload` | MEDIUM: correct only if eviction really removes the cache entry (Task 8 test) |
| `SnakeRig` class | holds a machine + env | impact CRITICAL, 6 direct (create, createOverlay, imports in MetaBg/Hud/Game/Boot scenes) | MEDIUM |
| `shouldUseSkinRig` | unchanged | grep: `GameScene.syncHeadMode:339`, `HudScene` death card `show:215`, `MetaBgScene.canShowRig:163` | LOW; R12 relies on its `rigLoaded` input |
| `MetaBgScene.initSnakeHeroOverlay` | no longer creates every overlay; attaches the loader, creates overlays for ready rigs, subscribes to ready/evict | impact LOW: d1 `create` | HIGH behaviour (menus: Home, Characters, Loadout, Marble) |
| `MetaBgScene.setHeroSlot` | `reset()` on skin change (not `play('idle')`), `fresh` flag, reveal gate, LRU touch, live event | impact LOW (only `initSnakeHeroOverlay`): **misses the dynamic caller** `phaserPort.metaHero.setSlot` -> `homeScreen:140,157`, `charactersScreen:73,226`, `loadoutScreen:83,176`, `marbleScreen:236,458,573,642` (grep) | HIGH |
| `MetaBgScene.syncHeroTransform` | unchanged | impact LOW: `setHeroSlot`, `update`, `fitCamera` | LOW |
| `MetaBgScene.playHeroAnim` / `canShowRig` | request rules; reveal gate | impact canShowRig LOW (setHeroSlot, playHeroAnim, update); grep: `phaserPort.metaHero.play` <- `homeScreen:117`, `charactersScreen:77,152,171`, `marbleScreen:221` | MEDIUM |
| `HudScene.showDeathHero` / `syncDeathHero` | no code change; death rig = context `menu`, no fidgets, `dead` from idle passes | impact LOW: `HudScene.show` | LOW (covered by a test in Task 5) |
| `GameScene.syncHeadMode` | always drops a rig of another skin; run rig gets context `run`; listens to eviction | impact CRITICAL by flows: d1 `create`, `startRun`; d2 `apply`; flows `update`, `Move -> Pause`, `OnKey -> PlaceBoard`, `OnResume -> Pause`, `OnComplete -> Destroy` | MEDIUM |
| `GameScene` skin FX creation (3 sites, lines 130, 159, 186) + `createSkinFx`, `skinFxEat`, `skinFxTrail` | `countScale` from the fallback matrix (default 1) | grep: `GameScene.ts:130,159,186,272,444`; tests `skinFxModel.test.ts` | LOW on WebGL (scale 1 = today); visible change only on Canvas |
| `setActiveSkin` (`src/game/art/skins.ts`) | notifies listeners (the loader re-pins) | grep: `BootScene.create:71`, `charactersScreen:149,161`, `marbleScreen:456,571`, many tests | MEDIUM: an equip can now start a rig load |
| `uiHost` `applyScreenState` (+ `LoopHooks`, `main.ts` hooks) | per-skin live classes from `liveHeroSkins()`, re-applied on `onLiveHeroChange` | grep: `uiHost.ts:6,54,66`; tests `tests/game/dom/uiHost.test.ts`, `metaSnakeHero.test.ts` (ANIM-SNAKE-R12, ANIM-CAT-R6/R7 keep passing through the fallback "no hook = every rigged skin") | **HIGH** (visible: a wrong class means no head or two heads) |
| `MetaHeroPort` + `createPhaserPort` | optional `load(skin)`, `setContext(ctx)` | grep: `uiBridge.ts:24-28`, `phaserPort.ts:46-57`; test spies in `metaSnakeHero.test.ts`, `marbleScreen.test.ts`, `charactersScreen.test.ts` stay valid (optional) | LOW |
| `charactersScreen` tile click; `marbleScreen` `fire` / `openRevealFor` / `onClose` / cleanup | debounced `load`; `load` at commit; `setContext` | GitNexus cannot resolve these (closures in a module const; `impact marbleScreen` / `charactersScreen` return 0); grep lines above | MEDIUM |
| `parseBalance` + `Balance` | new required block `skinAnim`; optional `fidget1Ms` / `fidget2Ms` in `ui.snakeRig.skins.*` | grep: `BootScene.create`, `tests/support/balance.ts` (all tests), hand-built balance JSON fixtures if any (full suite catches them) | MEDIUM |

Vendored Rigby2D facts this plan relies on (grep of `src/game/vendor/rigby2d/rigby2d-phaser-0.5.1.mjs`, read-only): the Rigby2D cache is `game.cache.custom.rigby2d`, key = `rig/<id>`, value `{ skeleton, atlas, pages: Map<pageName, textureKey>, textures }`; page textures are Phaser images keyed `rigby2d:rig/<id>:page:<pageName>`; on first draw the renderer (`game.renderer.rigby2d`) builds `entry.textures`, a lookup `regionName -> { tex, ... }` whose `tex` is a GL texture it created itself from the page image (`createTexture`), freed only by `renderer.rigby2d.deleteTexture(tex)`. So each resident rig holds two GPU copies of its 1024x1024 page (Phaser's and Rigby2D's).

## File map

| File | Action | Responsibility |
|---|---|---|
| `config/balance.json` | modify | `skinAnim` block (section 7) |
| `src/core/balance.ts` | modify | `Balance['skinAnim']`, its SPEC + cross-check; optional `fidget1Ms` / `fidget2Ms` per skin |
| `src/game/art/snakeRigModel.ts` | modify | `FIDGET_CLIPS`, `SnakeRigClip`, fidget durations, `idleLoops` |
| `src/game/art/snakeRigMachine.ts` | create | Contexts, priority, `requestSnakeRig`, fidget cadence, machine |
| `src/game/art/snakeRig.ts` | modify | Machine, context, fidgets, `preloadProps`, `rigClipNames` |
| `src/game/art/skinAnimMode.ts` | create | Fallback matrix R9/R10 |
| `src/game/render/skinFxModel.ts` | modify | `countScale` |
| `src/game/art/skinRigLoaderModel.ts` | create | Pure LRU |
| `src/game/art/skinRigLoader.ts` | create | Phaser adapter, registry accessor, GL free |
| `src/game/art/skins.ts` | modify | `onActiveSkinChange` |
| `src/game/scenes/BootScene.ts`, `GameScene.ts`, `MetaBgScene.ts` | modify | Loader wiring, contexts, on-demand overlays |
| `src/game/dom/uiBridge.ts`, `uiHost.ts`, `src/game/scenes/phaserPort.ts`, `src/game/main.ts` | modify | Port + hooks + per-skin live classes |
| `src/game/dom/screens/charactersScreen.ts`, `marbleScreen.ts` | modify | R13 debounce, R14 commit load + reveal context |
| `tests/core/skinAnimBalance.test.ts` | create | Section 7 block |
| `tests/game/snakeRigModel.test.ts` | modify | R1-R8 pure tests (spec section 9 location) |
| `tests/game/snakeRigFidget.test.ts` | create | `SnakeRig` wrapper: fidgets with a fake clip list, contexts, reset |
| `tests/game/skinAnimFallback.test.ts` | create | R9/R10 matrix (spec section 9) |
| `tests/game/skinRigLoader.test.ts` | create | LRU model + adapter (spec section 9) |
| `tests/game/snakeRig.test.ts`, `tests/game/snakeRigMeta.test.ts`, `tests/game/dom/uiHost.test.ts`, `tests/game/dom/charactersScreen.test.ts`, `tests/game/dom/marbleScreen.test.ts` | modify | Superseded preload tests, MetaBg on-demand, uiHost, R13/R14 UI tests |
| `docs/specs/mechanics/MEC-011-skins.md`, `docs/CODEMAP.md`, `docs/DECISIONS.md`, `docs/README.md`, `CHANGELOG.md`, `docs/STATUS.md`, `docs/superpowers/plans/2026-12-14-ska-s2-rig-state.md` | modify / create | Task 14 |

---

### Task 0: Branch setup and baseline

**Files:** none changed.

- [ ] **Step 1: Branch (lead).** In the main checkout: `git status --short` clean, `git checkout version/v0.4`, `git checkout -b feat/ska-s2-rig-state`, then `git worktree add ../NOZVI-GAME-03-ska-s2 feat/ska-s2-rig-state` and the `node_modules` junction as for S1. Rebuild GitNexus (see Blast radius) before handing over.
- [ ] **Step 2: GitNexus status (worker).** `node .gitnexus/run.cjs status`. If stale or the module-function defect persists, tell the lead and continue with grep for module functions.
- [ ] **Step 3: Baseline green.** `npm test` then `npm run typecheck`. Both pass. Record the test count.
- [ ] **Step 4: Baseline frames** for the "behave as today" check in Task 13. `npm run dev -- --port 5182 --strictPort`, open `http://localhost:5182/?debug=1`, save to git-ignored `tmp/qa/ska-s2/before/`: Home (idle head, tap = poke); Characters with each of the 5 skins previewed (tap = poke) and a BUY (celebrate + confetti); a `capy` run with a few eats (gold sparks, leaf trail) and the death card (`dead`); Marble with a Mystery skin win (celebrate on the mascot; use the debug force). Note the console is clean. Stop the server.

---

### Task 1: `balance.skinAnim` block and per-skin fidget durations (spec section 7; SKA-R7, R10, R11, R13)

**Files:**
- Modify: `config/balance.json` (after the `"skins"` block, around line 222)
- Modify: `src/core/balance.ts` (type near line 157 `skins:`, `SkinRigOverride` line 54, `snakeRig` type line 183, `RIG_SKIN_OVERRIDE_SPEC` line 307, `SPEC` line 404, `parseBalance` cross-checks after the marble checks)
- Create: `tests/core/skinAnimBalance.test.ts`

**Interfaces:**
- Produces: `Balance['skinAnim'] = { fidget: { minIdleLoops: number; maxIdleLoops: number }; load: { lruExtra: number; previewDebounceMs: number }; fx: { maxBurst: number; nonWebglCountScale: number }; eatPop: { ms: number } }`; `SkinRigOverride.fidget1Ms?: number`, `fidget2Ms?: number`; same two optional keys on `Balance['ui']['snakeRig']` (so `SnakeRigConfig` carries them after `resolveSkinRigConfig`).

- [ ] **Step 1: Write the failing test** - `tests/core/skinAnimBalance.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { loadBalance } from '../support/balance';

describe('SKA section 7 balance.skinAnim', () => {
  it('SKA-R7 SKA-R10 SKA-R11 SKA-R13 ships the section 7 defaults', () => {
    expect(loadBalance().skinAnim).toEqual({
      fidget: { minIdleLoops: 2, maxIdleLoops: 4 },
      load: { lruExtra: 2, previewDebounceMs: 150 },
      fx: { maxBurst: 16, nonWebglCountScale: 0.5 },
      eatPop: { ms: 220 },
    });
  });
  it('SKA-R7 rejects a fidget range below one loop or with max under min', () => {
    expect(() => loadBalance(j => { j.skinAnim.fidget.minIdleLoops = 0; })).toThrow(/skinAnim\.fidget\.minIdleLoops must be a positive integer/);
    expect(() => loadBalance(j => { j.skinAnim.fidget.minIdleLoops = 5; })).toThrow(/skinAnim\.fidget\.maxIdleLoops must be >= minIdleLoops/);
  });
  it('SKA-R10 SKA-R11 SKA-R13 rejects bad load and fx values and a missing block', () => {
    expect(() => loadBalance(j => { j.skinAnim.load.lruExtra = -1; })).toThrow(/skinAnim\.load\.lruExtra/);
    expect(() => loadBalance(j => { j.skinAnim.load.previewDebounceMs = 1.5; })).toThrow(/skinAnim\.load\.previewDebounceMs/);
    expect(() => loadBalance(j => { j.skinAnim.fx.nonWebglCountScale = 1.5; })).toThrow(/skinAnim\.fx\.nonWebglCountScale/);
    expect(() => loadBalance(j => { delete j.skinAnim; })).toThrow(/skinAnim must be an object/);
  });
  it('SKA-R7 per-skin fidget clip durations are optional positive integers in ui.snakeRig.skins', () => {
    expect(loadBalance(j => { j.ui.snakeRig.skins.capy.fidget1Ms = 1800; }).ui.snakeRig.skins.capy?.fidget1Ms).toBe(1800);
    expect(loadBalance().ui.snakeRig.skins.capy?.fidget1Ms).toBeUndefined();
    expect(() => loadBalance(j => { j.ui.snakeRig.skins.capy.fidget2Ms = 0; })).toThrow(/ui\.snakeRig\.skins\.capy\.fidget2Ms must be a positive integer/);
  });
});
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run tests/core/skinAnimBalance.test.ts` - Expected: FAIL (`skinAnim` undefined; `fidget1Ms unknown field`).

- [ ] **Step 3: Implement.**

`config/balance.json`, directly after the closing `},` of `"skins"`:

```json
  "skinAnim": {
    "fidget": { "minIdleLoops": 2, "maxIdleLoops": 4 },
    "load": { "lruExtra": 2, "previewDebounceMs": 150 },
    "fx": { "maxBurst": 16, "nonWebglCountScale": 0.5 },
    "eatPop": { "ms": 220 }
  },
```

`src/core/balance.ts` - `SkinRigOverride` gets, after the `deniedMs` line:

```ts
  /** SKA-R7 menu fidget clip lengths (only skins whose rig has the clip); absent = the fidget never plays. */
  fidget1Ms?: number; fidget2Ms?: number;
```

The `snakeRig` type (line ~183) gets the same line after `idleMs: number; ... deniedMs: number;` (optional keys: the merged per-skin config carries them; the top-level snake config never sets them).

The `Balance` interface, after the `skins:` line:

```ts
  /** SKA section 7: menu fidget cadence (R7), rig residency and preview debounce (R11, R13), non-WebGL FX scale (R10); maxBurst / eatPop are read from S4 (R20). */
  skinAnim: {
    fidget: { minIdleLoops: number; maxIdleLoops: number };
    load: { lruExtra: number; previewDebounceMs: number };
    fx: { maxBurst: number; nonWebglCountScale: number };
    eatPop: { ms: number };
  };
```

`RIG_SKIN_OVERRIDE_SPEC` gets `fidget1Ms: 'int+', fidget2Ms: 'int+',` (`optionalFields` validates only keys that are present).

`SPEC`, after the `skins:` entry:

```ts
  skinAnim: {
    fidget: { minIdleLoops: 'int+', maxIdleLoops: 'int+' },
    load: { lruExtra: 'int0', previewDebounceMs: 'int0' },
    fx: { maxBurst: 'int+', nonWebglCountScale: 'prob' },
    eatPop: { ms: 'int+' },
  },
```

`parseBalance`, after the `marbleMachine.rarityWeights` check:

```ts
  // SKA-R7 the fidget cadence range [minIdleLoops, maxIdleLoops] must not be empty.
  if (b.skinAnim.fidget.maxIdleLoops < b.skinAnim.fidget.minIdleLoops) fail('skinAnim.fidget.maxIdleLoops', 'must be >= minIdleLoops');
```

- [ ] **Step 4: Run.** `npx vitest run tests/core/skinAnimBalance.test.ts tests/core/balance.test.ts tests/game/snakeRigModel.test.ts` - PASS. If a test builds a full balance by hand and now fails on `skinAnim`, add the block to that fixture.

- [ ] **Step 5: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add config/balance.json src/core/balance.ts tests/core/skinAnimBalance.test.ts
git commit -m "feat(skins): balance.skinAnim block and per-skin fidget durations (SKA section 7)"
```

---

### Task 2: Clip set, fidget durations and idle-loop count (SKA-R1, R6, R7)

**Files:**
- Modify: `src/game/art/snakeRigModel.ts:5-7, 54-63, 106-149`
- Modify: `tests/game/snakeRigModel.test.ts`

**Interfaces:**
- Consumes: Task 1 `fidget1Ms` / `fidget2Ms` on `SnakeRigConfig`.
- Produces: `FIDGET_CLIPS = ['fidget_1', 'fidget_2'] as const`, `FidgetClip`, `SnakeRigClip = SnakeRigAnim | FidgetClip`, `isFidgetClip(name: string): name is FidgetClip`; `animDurationMs(anim: SnakeRigClip, cfg)`; `SnakeRigState.anim: SnakeRigClip`; `playSnakeRig(anim: SnakeRigClip, opts?)`; `SnakeRigStepResult.idleLoops: number` (completed idle loops in this step, 0 for any other clip).

- [ ] **Step 1: GitNexus.** `node .gitnexus/run.cjs context SnakeRig --repo NOZVI-GAME-03 -f src/game/art/snakeRig.ts` (consumer of the model). Module functions: `grep -rn "stepSnakeRig\|playSnakeRig\|animDurationMs" src tests` (GitNexus defect).

- [ ] **Step 2: Write the failing tests** - append to `tests/game/snakeRigModel.test.ts` (add `FIDGET_CLIPS`, `isFidgetClip` to the import from `snakeRigModel`):

```ts
describe('SKA-R1 SKA-R6 SKA-R7 clip set and clock', () => {
  it('SKA-R1 fidget clips are fidget_1 and fidget_2; no clip is named hurt (SKA-R17)', () => {
    expect(FIDGET_CLIPS).toEqual(['fidget_1', 'fidget_2']);
    expect([...SNAKE_RIG_ANIMS, ...FIDGET_CLIPS]).not.toContain('hurt');
    expect(isFidgetClip('fidget_2')).toBe(true);
    expect(isFidgetClip('idle')).toBe(false);
  });
  it('SKA-R1 fidget durations come from ui.snakeRig.skins.<id>; none configured means 0', () => {
    const b = loadBalance(j => { j.ui.snakeRig.skins.capy.fidget1Ms = 1800; });
    const capy = resolveSkinRigConfig(b.ui.snakeRig, 'capy');
    expect(animDurationMs('fidget_1', capy)).toBe(1800);
    expect(animDurationMs('fidget_2', capy)).toBe(0);
    expect(animDurationMs('fidget_1', cfg)).toBe(0);
  });
  it('SKA-R6 a fidget is a one-shot that returns to idle at t = 0', () => {
    const c = { ...cfg, fidget1Ms: 1000 };
    const s = playSnakeRig('fidget_1');
    expect(s.loop).toBe(false);
    expect(stepSnakeRig(s, 999, c).state.anim).toBe('fidget_1');
    expect(stepSnakeRig(s, 1000, c)).toEqual({ state: createSnakeRigState(), switched: true, idleLoops: 0 });
  });
  it('SKA-R7 stepSnakeRig counts completed idle loops, and only idle loops', () => {
    const idle = createSnakeRigState();
    expect(stepSnakeRig(idle, cfg.idleMs - 1, cfg).idleLoops).toBe(0);
    expect(stepSnakeRig(idle, cfg.idleMs, cfg).idleLoops).toBe(1);
    expect(stepSnakeRig(idle, cfg.idleMs * 2 + 5, cfg)).toMatchObject({ idleLoops: 2, state: { anim: 'idle', timeMs: 5 } });
    expect(stepSnakeRig(playSnakeRig('celebrate', { loop: true }), cfg.celebrateMs * 3, cfg).idleLoops).toBe(0);
  });
});
```

- [ ] **Step 3: Run to see it fail.** `npx vitest run tests/game/snakeRigModel.test.ts` - FAIL (`FIDGET_CLIPS` not exported).

- [ ] **Step 4: Implement** in `src/game/art/snakeRigModel.ts`.

After `export type SnakeRigAnim ...`:

```ts
/** SKA-R1 menu-only fidget clips in the same skeleton JSON: fidget_1 (Rare, Epic), fidget_2 (Epic). */
export const FIDGET_CLIPS = ['fidget_1', 'fidget_2'] as const;
export type FidgetClip = (typeof FIDGET_CLIPS)[number];
/** SKA-R1 every clip the state machine can play: the 6 base clips plus the fidgets. */
export type SnakeRigClip = SnakeRigAnim | FidgetClip;
export const isFidgetClip = (name: string): name is FidgetClip => (FIDGET_CLIPS as readonly string[]).includes(name);
```

`SnakeRigState.anim` becomes `readonly anim: SnakeRigClip;`. `SnakeRigStepResult` gets `/** SKA-R7 idle loops completed during this step (0 for any other clip). */ readonly idleLoops: number;`.

`animDurationMs(anim: SnakeRigClip, cfg)` gets two cases:

```ts
    case 'fidget_1': return cfg.fidget1Ms ?? 0; // SKA-R7 absent = the fidget is unavailable
    case 'fidget_2': return cfg.fidget2Ms ?? 0;
```

`playSnakeRig(anim: SnakeRigClip, opts?)` body unchanged.

`stepSnakeRig` - replace the loop branch and add `idleLoops: 0` to the three other returns:

```ts
  if (state.loop) {
    if (dur <= 0) return { state: { ...state, timeMs: 0 }, switched: false, idleLoops: 0 };
    const total = state.timeMs + step;
    // SKA-R7 the fidget cadence counts full idle loops.
    const idleLoops = state.anim === 'idle' ? Math.floor(total / dur) : 0;
    return { state: { ...state, timeMs: total % dur }, switched: false, idleLoops };
  }
```

- [ ] **Step 5: Fix pinned assertions.** In `tests/game/snakeRigModel.test.ts`, every `toEqual({ state: ..., switched: ... })` on a `stepSnakeRig` result gets `idleLoops: <n>` (0 except a step that wraps idle). Run `npx vitest run tests/game/snakeRigModel.test.ts` - PASS. `npm run typecheck` (the widened type reaches `SnakeRig.currentAnim`; no other change expected).

- [ ] **Step 6: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/art/snakeRigModel.ts tests/game/snakeRigModel.test.ts
git commit -m "feat(rigs): fidget clips, fidget durations and idle-loop count in the rig clock (SKA-R1, R6, R7)"
```

---

### Task 3: Request rules - priority, drop, sticky dead, restart, context (SKA-R2..R5, R8)

**Files:**
- Create: `src/game/art/snakeRigMachine.ts`
- Modify: `tests/game/snakeRigModel.test.ts`

**Interfaces:**
- Consumes: Task 2 `SnakeRigClip`, `isFidgetClip`, `playSnakeRig`.
- Produces: `SNAKE_RIG_CONTEXTS`, `SnakeRigContext = 'menu' | 'run' | 'reveal'`, `DEFAULT_RIG_CONTEXT = 'menu'`, `CLIP_PRIORITY: Record<SnakeRigClip, number>`, `requestSnakeRig(state, anim: SnakeRigClip, context: SnakeRigContext, opts?: { loop?: boolean }): SnakeRigState` (returns the SAME object when dropped).

- [ ] **Step 1: Write the failing tests** - append to `tests/game/snakeRigModel.test.ts`:

```ts
import { CLIP_PRIORITY, requestSnakeRig } from '../../src/game/art/snakeRigMachine';
import type { SnakeRigClip } from '../../src/game/art/snakeRigModel';

describe('SKA-R2..R5 SKA-R8 request rules', () => {
  const at = (anim: SnakeRigClip, t = 100) => ({ ...playSnakeRig(anim), timeMs: t });

  it('SKA-R3 priority order dead > celebrate > eat > poke = denied > fidget > idle', () => {
    const order = ['dead', 'celebrate', 'eat', 'poke', 'fidget_1', 'idle'] as const;
    for (let i = 1; i < order.length; i++) expect(CLIP_PRIORITY[order[i - 1]!]).toBeGreaterThan(CLIP_PRIORITY[order[i]!]);
    expect(CLIP_PRIORITY.poke).toBe(CLIP_PRIORITY.denied);
    expect(CLIP_PRIORITY.fidget_1).toBe(CLIP_PRIORITY.fidget_2);
  });
  it('SKA-R3 an equal or higher request interrupts at t = 0; a lower one during a one-shot is dropped, never queued', () => {
    const eat = at('eat');
    expect(requestSnakeRig(eat, 'celebrate', 'menu')).toEqual(playSnakeRig('celebrate'));
    expect(requestSnakeRig(eat, 'poke', 'menu')).toBe(eat);
    expect(requestSnakeRig(at('poke'), 'denied', 'menu')).toEqual(playSnakeRig('denied'));
    expect(requestSnakeRig(at('fidget_1'), 'poke', 'menu')).toEqual(playSnakeRig('poke')); // SKA-R7 any other request cuts a fidget
    expect(requestSnakeRig(at('fidget_1'), 'idle', 'menu').anim).toBe('fidget_1');
    expect(stepSnakeRig(requestSnakeRig(eat, 'poke', 'menu'), cfg.eatMs, cfg).state.anim).toBe('idle'); // nothing queued
  });
  it('SKA-R3 SKA-R4 dead interrupts celebrate; nothing but reset leaves dead', () => {
    const dead = requestSnakeRig(at('celebrate'), 'dead', 'menu');
    expect(dead).toEqual(playSnakeRig('dead'));
    const held = { ...dead, timeMs: cfg.deadMs };
    for (const a of ['celebrate', 'eat', 'poke', 'denied', 'idle', 'fidget_1'] as const) expect(requestSnakeRig(held, a, 'menu')).toBe(held);
    expect(requestSnakeRig(held, 'dead', 'run')).toEqual(playSnakeRig('dead')); // decision D2: R5 restart applies to dead too
  });
  it('SKA-R5 the clip already playing restarts at t = 0 (eat keeps the mango prop in sync)', () => {
    expect(requestSnakeRig(at('eat', 500), 'eat', 'run')).toEqual(playSnakeRig('eat'));
    expect(requestSnakeRig(at('idle', 500), 'idle', 'menu')).toEqual(createSnakeRigState());
  });
  it('SKA-R2 run never starts a fidget; reveal ignores poke and denied; menu allows both', () => {
    const idle = createSnakeRigState();
    expect(requestSnakeRig(idle, 'fidget_1', 'run')).toBe(idle);
    expect(requestSnakeRig(idle, 'poke', 'reveal')).toBe(idle);
    expect(requestSnakeRig(idle, 'denied', 'reveal')).toBe(idle);
    expect(requestSnakeRig(idle, 'celebrate', 'reveal').anim).toBe('celebrate');
    expect(requestSnakeRig(idle, 'fidget_1', 'menu').anim).toBe('fidget_1');
    expect(requestSnakeRig(idle, 'poke', 'menu').anim).toBe('poke');
  });
  it('SKA-R8 the Rare double celebrate under reveal: the second call restarts the clip', () => {
    const first = requestSnakeRig(createSnakeRigState(), 'celebrate', 'reveal');
    const mid = stepSnakeRig(first, cfg.celebrateMs / 2, cfg).state;
    expect(mid.anim).toBe('celebrate');
    expect(requestSnakeRig(mid, 'celebrate', 'reveal')).toEqual(playSnakeRig('celebrate'));
  });
});
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run tests/game/snakeRigModel.test.ts` - FAIL (cannot resolve `snakeRigMachine`).

- [ ] **Step 3: Implement** - `src/game/art/snakeRigMachine.ts`:

```ts
// SKA-R1..R8 pure (Phaser-free) clip request rules, context gating and menu fidget cadence, shared by every rigged skin.
import { isFidgetClip, playSnakeRig, type SnakeRigClip, type SnakeRigState } from './snakeRigModel';

/** SKA-R2 where a rig instance is used; set by the code that owns the instance (MetaBgScene hero menu, GameScene head run, HudScene death rig menu, Marble reveal reveal). */
export const SNAKE_RIG_CONTEXTS = ['menu', 'run', 'reveal'] as const;
export type SnakeRigContext = (typeof SNAKE_RIG_CONTEXTS)[number];
export const DEFAULT_RIG_CONTEXT: SnakeRigContext = 'menu';

/** SKA-R3 priority, high to low: dead > celebrate > eat > poke / denied > fidget > idle (spec rule ranks, not tuning). */
export const CLIP_PRIORITY: Readonly<Record<SnakeRigClip, number>> = {
  dead: 5, celebrate: 4, eat: 3, poke: 2, denied: 2, fidget_1: 1, fidget_2: 1, idle: 0,
};

/** SKA-R2..R5 start `anim` at t = 0 (mix 0) or drop the request; a dropped request returns the same state object. */
export function requestSnakeRig(
  state: SnakeRigState,
  anim: SnakeRigClip,
  context: SnakeRigContext,
  opts?: { loop?: boolean },
): SnakeRigState {
  if (context === 'reveal' && (anim === 'poke' || anim === 'denied')) return state; // SKA-R2
  if (context === 'run' && isFidgetClip(anim)) return state;                       // SKA-R2
  if (state.anim === 'dead' && anim !== 'dead') return state;                     // SKA-R4 sticky until reset()
  if (CLIP_PRIORITY[anim] < CLIP_PRIORITY[state.anim]) return state;             // SKA-R3 dropped, never queued
  return playSnakeRig(anim, opts);                                                // SKA-R3 interrupt, SKA-R5 restart
}
```

- [ ] **Step 4: Run.** `npx vitest run tests/game/snakeRigModel.test.ts` - PASS.

- [ ] **Step 5: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/art/snakeRigMachine.ts tests/game/snakeRigModel.test.ts
git commit -m "feat(rigs): clip request rules - priority, drop, sticky dead, restart, context (SKA-R2..R5, R8)"
```

---

### Task 4: Fidget cadence and the rig machine (SKA-R1, R7, R16 fallback)

**Files:**
- Modify: `src/game/art/snakeRigMachine.ts`
- Modify: `tests/game/snakeRigModel.test.ts`

**Interfaces:**
- Consumes: Task 2 `FIDGET_CLIPS`, `animDurationMs`, `stepSnakeRig`, `createSnakeRigState`; Task 3 `requestSnakeRig`; `SkinFidgets` from `../../core`.
- Produces: `FidgetCadence { minIdleLoops; maxIdleLoops }` (= `Balance['skinAnim']['fidget']`), `FidgetState { loops; target; last: FidgetClip | null }`, `rollFidgetTarget(c, rand)`, `createFidgetState(c, rand, last?)`, `pickFidget(available, last, rand): FidgetClip | null`, `availableFidgets(count: SkinFidgets, clipNames: readonly string[], cfg: SnakeRigConfig): readonly FidgetClip[]`, `SnakeRigMachine { clip: SnakeRigState; fidget: FidgetState | null }`, `SnakeRigMachineEnv { context; fidgets: readonly FidgetClip[]; cadence: FidgetCadence | null; rand: () => number }`, `NO_RAND`, `createSnakeRigMachine(env)`, `requestRigClip(m, anim, env, opts?): { machine; started: boolean }`, `stepRigMachine(m, dtMs, cfg, env): { machine; switched: boolean }`, `resetRigMachine(m, env)`.

- [ ] **Step 1: Write the failing tests** - append to `tests/game/snakeRigModel.test.ts` (extend the `snakeRigMachine` import with `availableFidgets, createSnakeRigMachine, pickFidget, requestRigClip, resetRigMachine, rollFidgetTarget, stepRigMachine, type SnakeRigMachineEnv`):

```ts
describe('SKA-R7 SKA-R16 fidget cadence (fake clip list)', () => {
  const cadence = { minIdleLoops: 2, maxIdleLoops: 4 };
  const c = { ...cfg, fidget1Ms: 1000, fidget2Ms: 1000 };
  const menu = (fidgets: SnakeRigMachineEnv['fidgets'], loops = 2): SnakeRigMachineEnv =>
    ({ context: 'menu', fidgets, cadence: { minIdleLoops: loops, maxIdleLoops: loops }, rand: () => 0 });

  it('SKA-R7 the target is a random whole number of idle loops in [min, max]', () => {
    expect(rollFidgetTarget(cadence, () => 0)).toBe(2);
    expect(rollFidgetTarget(cadence, () => 0.5)).toBe(3);
    expect(rollFidgetTarget(cadence, () => 0.999999)).toBe(4);
    expect(rollFidgetTarget({ minIdleLoops: 3, maxIdleLoops: 3 }, () => 0.7)).toBe(3);
  });
  it('SKA-R7 with 2 fidgets never the same one twice in a row; with 1 always that one; with 0 none', () => {
    expect(pickFidget(['fidget_1', 'fidget_2'], 'fidget_1', () => 0)).toBe('fidget_2');
    expect(pickFidget(['fidget_1', 'fidget_2'], 'fidget_2', () => 0.99)).toBe('fidget_1');
    expect(pickFidget(['fidget_1'], 'fidget_1', () => 0.5)).toBe('fidget_1');
    expect(pickFidget([], null, () => 0)).toBeNull();
  });
  it('SKA-R1 SKA-R16 available fidgets = profile count, clip in the skeleton, duration configured; a missing clip is inert', () => {
    const clips = [...SNAKE_RIG_ANIMS, 'fidget_1', 'fidget_2'];
    expect(availableFidgets(2, clips, c)).toEqual(['fidget_1', 'fidget_2']);
    expect(availableFidgets(1, clips, c)).toEqual(['fidget_1']);
    expect(availableFidgets(0, clips, c)).toEqual([]);
    expect(availableFidgets(2, [...SNAKE_RIG_ANIMS, 'fidget_2'], c)).toEqual(['fidget_2']);
    expect(availableFidgets(1, [...SNAKE_RIG_ANIMS], c)).toEqual([]);   // capy today: profile 1, no fidget_1 clip until S3
    expect(availableFidgets(1, clips, cfg)).toEqual([]);                 // clip present but no duration configured
  });
  it('SKA-R7 after the target idle loops one fidget plays, returns to idle, and the count restarts; 2 fidgets alternate', () => {
    const env = menu(['fidget_1', 'fidget_2']);
    let m = createSnakeRigMachine(env);
    const played: string[] = [];
    const cycle = cfg.idleMs * 2 + c.fidget1Ms!;
    for (let t = 0; t < cycle * 3; t += 50) {
      const r = stepRigMachine(m, 50, c, env);
      m = r.machine;
      if (r.switched && m.clip.anim !== 'idle') played.push(m.clip.anim);
    }
    expect(played).toEqual(['fidget_1', 'fidget_2', 'fidget_1']);
  });
  it('SKA-R7 fidgets only in context menu, only while idle plays; any other clip restarts the count (decision D1)', () => {
    const env = menu(['fidget_1']);
    let m = createSnakeRigMachine(env);
    m = stepRigMachine(m, cfg.idleMs, c, env).machine;
    expect(m.fidget?.loops).toBe(1);
    m = requestRigClip(m, 'poke', env).machine;
    expect(m.fidget?.loops).toBe(0);
    m = stepRigMachine(m, cfg.pokeMs, c, env).machine;   // poke ends -> idle t = 0
    m = stepRigMachine(m, cfg.idleMs, c, env).machine;   // one loop since the poke: no fidget yet
    expect(m.clip.anim).toBe('idle');
    const run = { ...env, context: 'run' as const };
    let r = createSnakeRigMachine(run);
    for (let i = 0; i < 10; i++) r = stepRigMachine(r, cfg.idleMs, c, run).machine;
    expect(r.clip.anim).toBe('idle');
    const none: SnakeRigMachineEnv = { context: 'menu', fidgets: [], cadence: null, rand: () => 0 };
    let n = createSnakeRigMachine(none);
    for (let i = 0; i < 10; i++) n = stepRigMachine(n, cfg.idleMs, c, none).machine;
    expect(n.clip.anim).toBe('idle');
    expect(n.fidget).toBeNull();
  });
  it('SKA-R4 resetRigMachine leaves dead for idle t = 0 and keeps the last fidget for the no-repeat rule', () => {
    const env = menu(['fidget_1', 'fidget_2']);
    let m = createSnakeRigMachine(env);
    m = { ...m, fidget: { loops: 1, target: 2, last: 'fidget_2' } };
    m = requestRigClip(m, 'dead', env).machine;
    expect(requestRigClip(m, 'celebrate', env).started).toBe(false);
    const back = resetRigMachine(m, env);
    expect(back.clip).toEqual(createSnakeRigState());
    expect(back.fidget).toMatchObject({ loops: 0, last: 'fidget_2' });
  });
});
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run tests/game/snakeRigModel.test.ts` - FAIL (missing exports).

- [ ] **Step 3: Implement** - extend `src/game/art/snakeRigMachine.ts`. Change the import line to:

```ts
import type { SkinFidgets } from '../../core';
import {
  FIDGET_CLIPS, animDurationMs, createSnakeRigState, isFidgetClip, playSnakeRig, stepSnakeRig,
  type FidgetClip, type SnakeRigClip, type SnakeRigConfig, type SnakeRigState,
} from './snakeRigModel';
```

Append:

```ts
/** SKA-R7 balance.skinAnim.fidget. */
export interface FidgetCadence { readonly minIdleLoops: number; readonly maxIdleLoops: number }
/** SKA-R7 idle loops counted since the last started clip, the count that triggers the next fidget, and the last fidget played. */
export interface FidgetState { readonly loops: number; readonly target: number; readonly last: FidgetClip | null }

/** SKA-R7 a random whole number of idle loops in [minIdleLoops, maxIdleLoops]. */
export function rollFidgetTarget(c: FidgetCadence, rand: () => number): number {
  const span = c.maxIdleLoops - c.minIdleLoops + 1;
  return c.minIdleLoops + Math.min(span - 1, Math.floor(rand() * span));
}

export function createFidgetState(c: FidgetCadence, rand: () => number, last: FidgetClip | null = null): FidgetState {
  return { loops: 0, target: rollFidgetTarget(c, rand), last };
}

/** SKA-R7 with 2 fidgets never the same one twice in a row; with 1 always that one; with 0 none. */
export function pickFidget(available: readonly FidgetClip[], last: FidgetClip | null, rand: () => number): FidgetClip | null {
  const pool = available.length > 1 ? available.filter(c => c !== last) : available;
  if (pool.length === 0) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
}

/** SKA-R1 / SKA-R16 fidgets a rig can play: allowed by the profile count, present in the skeleton, with a configured duration (else inert). */
export function availableFidgets(count: SkinFidgets, clipNames: readonly string[], cfg: SnakeRigConfig): readonly FidgetClip[] {
  return FIDGET_CLIPS.slice(0, count).filter(c => clipNames.includes(c) && animDurationMs(c, cfg) > 0);
}

/** SKA-R1 the one state machine every rigged skin runs: the playing clip and the menu fidget cadence (null when the instance has no fidgets). */
export interface SnakeRigMachine { readonly clip: SnakeRigState; readonly fidget: FidgetState | null }
/** SKA-R2 / SKA-R7 per-instance inputs: context, the fidgets this instance may play (only the MetaBgScene hero has any), cadence, cosmetic RNG. */
export interface SnakeRigMachineEnv {
  readonly context: SnakeRigContext;
  readonly fidgets: readonly FidgetClip[];
  readonly cadence: FidgetCadence | null;
  readonly rand: () => number;
}
/** RNG placeholder for instances without fidgets (never called). */
export const NO_RAND = (): number => 0;

export function createSnakeRigMachine(env: SnakeRigMachineEnv): SnakeRigMachine {
  const fidget = env.cadence && env.fidgets.length > 0 ? createFidgetState(env.cadence, env.rand) : null;
  return { clip: createSnakeRigState(), fidget };
}

/** SKA-R2..R5 / SKA-R7 request a clip; a started non-idle clip restarts the fidget count (decision D1). */
export function requestRigClip(
  m: SnakeRigMachine, anim: SnakeRigClip, env: SnakeRigMachineEnv, opts?: { loop?: boolean },
): { machine: SnakeRigMachine; started: boolean } {
  const clip = requestSnakeRig(m.clip, anim, env.context, opts);
  if (clip === m.clip) return { machine: m, started: false };
  const fidget = anim === 'idle' || !m.fidget || !env.cadence ? m.fidget : createFidgetState(env.cadence, env.rand, m.fidget.last);
  return { machine: { clip, fidget }, started: true };
}

/** SKA-R6 / SKA-R7 advance the clock; one-shots return to idle; in context menu, after the target count of full idle loops, start one fidget. */
export function stepRigMachine(
  m: SnakeRigMachine, dtMs: number, cfg: SnakeRigConfig, env: SnakeRigMachineEnv,
): { machine: SnakeRigMachine; switched: boolean } {
  const r = stepSnakeRig(m.clip, dtMs, cfg);
  const idleOnly = { clip: r.state, fidget: m.fidget };
  if (!m.fidget || !env.cadence || env.context !== 'menu' || r.state.anim !== 'idle' || r.idleLoops === 0) {
    return { machine: idleOnly, switched: r.switched };
  }
  const loops = m.fidget.loops + r.idleLoops;
  if (loops < m.fidget.target) return { machine: { clip: r.state, fidget: { ...m.fidget, loops } }, switched: r.switched };
  const play = pickFidget(env.fidgets, m.fidget.last, env.rand);
  if (!play) return { machine: idleOnly, switched: r.switched };
  return { machine: { clip: playSnakeRig(play), fidget: createFidgetState(env.cadence, env.rand, play) }, switched: true };
}

/** SKA-R4 reset(): the only way out of dead (new run, skin swap, scene exit, death card closed); idle at t = 0, fresh count, last fidget kept. */
export function resetRigMachine(m: SnakeRigMachine, env: SnakeRigMachineEnv): SnakeRigMachine {
  const fidget = m.fidget && env.cadence ? createFidgetState(env.cadence, env.rand, m.fidget.last) : m.fidget;
  return { clip: createSnakeRigState(), fidget };
}
```

(`isFidgetClip` stays used by `requestSnakeRig`.)

- [ ] **Step 4: Run.** `npx vitest run tests/game/snakeRigModel.test.ts` - PASS.

- [ ] **Step 5: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/art/snakeRigMachine.ts tests/game/snakeRigModel.test.ts
git commit -m "feat(rigs): menu fidget cadence and the shared rig machine (SKA-R1, R7, R16)"
```

---

### Task 5: `SnakeRig` runs the machine; contexts for run head, death rig and menu hero (SKA-R2..R7)

**Files:**
- Modify: `src/game/art/snakeRig.ts` (imports; fields; `create`, `createOverlay`, constructor, `currentAnim`, `play`, `reset`, `update`, `updateOverlay`, `applyRigTime`)
- Modify: `src/game/scenes/GameScene.ts:351` (run context)
- Modify: `src/game/scenes/MetaBgScene.ts:97-105` (`setHeroSlot` uses `reset()`)
- Create: `tests/game/snakeRigFidget.test.ts`

**Interfaces:**
- Consumes: Task 4 machine API.
- Produces: `SnakeRigOptions { context?: SnakeRigContext; fidgets?: { count: SkinFidgets; cadence: FidgetCadence; rand: () => number } }`; `SnakeRig.create(scene, board, afterLayer, cfg, headCellScale, skin = 'snake', opts: SnakeRigOptions = {})`; `SnakeRig.createOverlay(scene, cfg, skin = 'snake', opts: SnakeRigOptions = {})`; `play(anim: SnakeRigClip, opts?): boolean`; `reset(): void` (forced idle); `setContext(c: SnakeRigContext): void`; getters `context`, `availableFidgets`, `currentAnim: SnakeRigClip`; exported `rigClipNames(rig: { skeleton: unknown }): readonly string[]`.

- [ ] **Step 1: GitNexus.** `node .gitnexus/run.cjs impact play --repo NOZVI-GAME-03 -f src/game/art/snakeRig.ts --kind Method` and the same for `reset`, `createOverlay` (results are in the Blast radius table; confirm nothing new).

- [ ] **Step 2: Write the failing tests** - `tests/game/snakeRigFidget.test.ts`:

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { SnakeRig } from '../../src/game/art/snakeRig';
import { loadBalance } from '../support/balance';

vi.mock('phaser', () => ({
  default: { WEBGL: 2, CANVAS: 1, Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } }, Core: { Events: { BLUR: 'blur', HIDDEN: 'hidden' } } },
}));

const BASE = ['idle', 'eat', 'dead', 'poke', 'celebrate', 'denied'];
class FakeRig {
  skeleton: unknown;
  pose = {};
  timeScale = 1;
  played: string[] = [];
  state = { tracks: [{ time: 0 }] as { time: number }[], apply: () => {} };
  constructor(clips: readonly string[]) { this.skeleton = { animations: clips.map(name => ({ name })) }; }
  play(name: string) { this.played.push(name); this.state.tracks[0] = { time: 0 }; return this.state.tracks[0]; }
  setName() { return this; }
  setVisible() { return this; }
  setAlpha() { return this; }
  setPosition() { return this; }
  setScale() { return this; }
  setRotation() { return this; }
  destroy() {}
}
const sceneWith = (rig: FakeRig) => ({ add: { rigby: () => rig } }) as unknown as Phaser.Scene;
const balance = loadBalance(j => { j.ui.snakeRig.skins.capy.fidget1Ms = 1500; });
const cfg = balance.ui.snakeRig;
const CAPY_IDLE = cfg.skins.capy!.idleMs!;
const step = (r: SnakeRig, ms: number) => { for (let left = ms; left > 0; left -= 50) r.updateOverlay(Math.min(50, left), 0, 0, 1); };
const fixed = (loops: number) => ({ minIdleLoops: loops, maxIdleLoops: loops });

afterEach(() => { vi.restoreAllMocks(); });

describe('SKA-R1..R7 SnakeRig applies the rig machine', () => {
  it('SKA-R7 the MetaBgScene hero plays fidget_1 after the idle-loop target, then returns to idle (fake clip list)', () => {
    const rig = new FakeRig([...BASE, 'fidget_1']);
    const r = SnakeRig.createOverlay(sceneWith(rig), cfg, 'capy', { fidgets: { count: 1, cadence: fixed(2), rand: () => 0 } });
    expect(r.availableFidgets).toEqual(['fidget_1']);
    step(r, CAPY_IDLE * 2 - 1);
    expect(r.currentAnim).toBe('idle');
    step(r, 1);
    expect(r.currentAnim).toBe('fidget_1');
    expect(rig.played.at(-1)).toBe('fidget_1');
    step(r, cfg.skins.capy!.fidget1Ms!);
    expect(r.currentAnim).toBe('idle');
  });
  it('SKA-R16 a rig without the fidget clip (capy today) stays on idle without errors', () => {
    const r = SnakeRig.createOverlay(sceneWith(new FakeRig(BASE)), cfg, 'capy', { fidgets: { count: 1, cadence: fixed(2), rand: () => 0 } });
    expect(r.availableFidgets).toEqual([]);
    step(r, CAPY_IDLE * 10);
    expect(r.currentAnim).toBe('idle');
  });
  it('SKA-R2 SKA-R7 the run head and the death rig never fidget', () => {
    const run = SnakeRig.createOverlay(sceneWith(new FakeRig([...BASE, 'fidget_1'])), cfg, 'capy', { context: 'run', fidgets: { count: 1, cadence: fixed(2), rand: () => 0 } });
    step(run, CAPY_IDLE * 6);
    expect(run.currentAnim).toBe('idle');
    const death = SnakeRig.createOverlay(sceneWith(new FakeRig([...BASE, 'fidget_1'])), cfg, 'capy');
    expect(death.context).toBe('menu');
    expect(death.availableFidgets).toEqual([]);
    expect(death.play('dead')).toBe(true);
  });
  it('SKA-R3 SKA-R4 play() drops lower requests; reset() is the only way out of dead', () => {
    const r = SnakeRig.createOverlay(sceneWith(new FakeRig(BASE)), cfg, 'snake');
    expect(r.play('celebrate')).toBe(true);
    expect(r.play('poke')).toBe(false);
    expect(r.play('eat')).toBe(false);
    expect(r.currentAnim).toBe('celebrate');
    expect(r.play('dead')).toBe(true);
    expect(r.play('celebrate')).toBe(false);
    expect(r.currentAnim).toBe('dead');
    r.reset();
    expect(r.currentAnim).toBe('idle');
  });
  it('SKA-R2 setContext(reveal) ignores poke and denied; celebrate still plays', () => {
    const r = SnakeRig.createOverlay(sceneWith(new FakeRig(BASE)), cfg, 'snake');
    r.setContext('reveal');
    expect(r.play('poke')).toBe(false);
    expect(r.play('denied')).toBe(false);
    expect(r.play('celebrate')).toBe(true);
  });
});
```

- [ ] **Step 3: Run to see it fail.** `npx vitest run tests/game/snakeRigFidget.test.ts` - FAIL (`availableFidgets` undefined / opts ignored).

- [ ] **Step 4: Implement** in `src/game/art/snakeRig.ts`.

Imports: drop `createSnakeRigState`, `playSnakeRig`, `stepSnakeRig`, `type SnakeRigAnim`, `type SnakeRigState` from the `snakeRigModel` import; add `type SnakeRigClip`. Add:

```ts
import type { SkinFidgets } from '../../core';
import {
  DEFAULT_RIG_CONTEXT, NO_RAND, availableFidgets as fidgetsFor, createSnakeRigMachine, requestRigClip, resetRigMachine, stepRigMachine,
  type FidgetCadence, type SnakeRigContext, type SnakeRigMachine, type SnakeRigMachineEnv,
} from './snakeRigMachine';
import type { FidgetClip } from './snakeRigModel';

/** SKA-R2 / SKA-R7 instance options: context (default menu) and, for the MetaBgScene hero only, the skin's fidgets. */
export interface SnakeRigOptions {
  readonly context?: SnakeRigContext;
  readonly fidgets?: { readonly count: SkinFidgets; readonly cadence: FidgetCadence; readonly rand: () => number };
}

/** SKA-R1 / SKA-R16 clip names in the loaded Rigby2D skeleton data (`animations: { name }[]`, or an object keyed by name); [] if unreadable. */
export function rigClipNames(rig: { readonly skeleton: unknown }): readonly string[] {
  const sk = rig.skeleton as { animations?: unknown; data?: { animations?: unknown } } | null | undefined;
  const raw = sk?.animations ?? sk?.data?.animations;
  if (Array.isArray(raw)) return raw.flatMap(a => (typeof (a as { name?: unknown })?.name === 'string' ? [(a as { name: string }).name] : []));
  return raw && typeof raw === 'object' ? Object.keys(raw) : [];
}
```

Fields: replace `private state: SnakeRigState;` with `private machine: SnakeRigMachine; private env: SnakeRigMachineEnv;`.

`create(..., skin: RiggedSkinId = 'snake', opts: SnakeRigOptions = {})` -> `new SnakeRig(scene, board, afterLayer, cfg, headCellScale, skin, opts)`; `createOverlay(scene, cfg, skin = 'snake', opts: SnakeRigOptions = {})` -> `new SnakeRig(scene, null, null, cfg, 1, skin, opts)`. The constructor gets a last parameter `opts: SnakeRigOptions`; replace `this.state = createSnakeRigState();` with:

```ts
    // SKA-R2 / SKA-R7 / SKA-R16 context and the fidgets this rig can really play (profile count, clip in the JSON, duration).
    const fidgets: readonly FidgetClip[] = opts.fidgets ? fidgetsFor(opts.fidgets.count, rigClipNames(this.rig), this.cfg) : [];
    this.env = {
      context: opts.context ?? DEFAULT_RIG_CONTEXT,
      fidgets,
      cadence: opts.fidgets && fidgets.length > 0 ? opts.fidgets.cadence : null,
      rand: opts.fidgets?.rand ?? NO_RAND,
    };
    this.machine = createSnakeRigMachine(this.env);
```

Methods:

```ts
  get currentAnim(): SnakeRigClip { return this.machine.clip.anim; }
  get context(): SnakeRigContext { return this.env.context; }
  get availableFidgets(): readonly FidgetClip[] { return this.env.fidgets; }

  /** SKA-R2 the owner sets the context (Marble reveal: reveal, back to menu after). */
  setContext(context: SnakeRigContext): void { this.env = { ...this.env, context }; }

  /** SKA-R2..R5 request a clip under this rig's context; false when dropped (lower priority, sticky dead, context). */
  play(anim: SnakeRigClip, opts?: { loop?: boolean }): boolean {
    const r = requestRigClip(this.machine, anim, this.env, opts);
    this.machine = r.machine;
    if (r.started) this.applyClip();
    return r.started;
  }

  /** SKA-R4 forced idle at t = 0: new run, skin swap, scene exit, death card closed. */
  reset(): void {
    this.machine = resetRigMachine(this.machine, this.env);
    this.applyClip();
    this.mango?.setVisible(false);
    this.burst?.setVisible(false);
  }

  private applyClip(): void {
    const s = this.machine.clip;
    this.rig.play(s.anim, s.loop, 0);
    this.rig.timeScale = 0;
    this.applyRigTime();
  }

  /** SKA-R6 / SKA-R7 advance the machine; switch the Rigby2D track when a one-shot ends or a fidget starts. */
  private stepClock(dtMs: number): void {
    const { machine, switched } = stepRigMachine(this.machine, dtMs, this.cfg, this.env);
    this.machine = machine;
    if (switched) {
      this.rig.play(machine.clip.anim, machine.clip.loop, 0);
      this.rig.timeScale = 0;
    }
  }
```

In `update` and `updateOverlay`, replace the `if (!paused) { const { state, switched } = stepSnakeRig(...) ... }` block with `if (!paused) this.stepClock(dtMs);`. In `update`, `evalEatProps(this.state, ...)` becomes `evalEatProps(this.machine.clip, ...)`. In `applyRigTime`, `this.state.timeMs` becomes `this.machine.clip.timeMs`.

`src/game/scenes/GameScene.ts:351`: `SnakeRig.create(this, this.board, this.layers.snake, this.balance.ui.snakeRig, this.balance.ui.capy.headCellScale, skin, { context: 'run' })` with comment `// SKA-R2 the run head never fidgets`.

`src/game/scenes/MetaBgScene.ts` `setHeroSlot`: replace `} else if (prevSkin !== slot.skin) { rig.play('idle'); }` with `} else if (prevSkin !== slot.skin) { rig.reset(); // SKA-R4 a skin swap leaves dead; idle at t = 0 }` (a plain `play('idle')` would now be dropped during a one-shot).

- [ ] **Step 5: Run.** `npx vitest run tests/game/snakeRigFidget.test.ts tests/game/snakeRig.test.ts tests/game/snakeRigMeta.test.ts tests/game/dom/deathHero.test.ts` - PASS. `npm run typecheck`.

- [ ] **Step 6: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/art/snakeRig.ts src/game/scenes/GameScene.ts src/game/scenes/MetaBgScene.ts tests/game/snakeRigFidget.test.ts
git commit -m "feat(rigs): SnakeRig runs the shared machine with context and menu fidgets (SKA-R2..R7)"
```

---

### Task 6: Fallback matrix and non-WebGL FX scale (SKA-R9, R10)

**Files:**
- Create: `src/game/art/skinAnimMode.ts`
- Modify: `src/game/render/skinFxModel.ts`
- Modify: `src/game/scenes/GameScene.ts:130, 159, 186` (one helper)
- Create: `tests/game/skinAnimFallback.test.ts`

**Interfaces:**
- Consumes: Task 1 `Balance['skinAnim']`.
- Produces: `SkinAnimModeInput { reduced; webgl }`, `SkinAnimMode { rigHead; fx; fxCountScale; tailTipShown; tailTipMotion; markingMotion; unlockBurst; ownSfx }`, `skinAnimMode(input, cfg: Balance['skinAnim']): SkinAnimMode`; `createSkinFx(cfg, fx, reduced, countScale = 1)`, `SkinFxState.countScale`, `scaledCount(n, scale)`.

- [ ] **Step 1: Write the failing tests** - `tests/game/skinAnimFallback.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { skinAnimMode } from '../../src/game/art/skinAnimMode';
import { shouldUseSkinRig } from '../../src/game/art/snakeRigModel';
import { createSkinFx, skinFxEat, skinFxTrail } from '../../src/game/render/skinFxModel';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const cfg = b.skinAnim;
const fx = b.juice.skinFx;

describe('SKA-R9 SKA-R10 fallback matrix (Reduce Motion x WebGL)', () => {
  it('SKA-R9 Reduce Motion wins on WebGL and non-WebGL: static head, no FX, static tail tip and marking, no unlock burst, SFX unchanged', () => {
    for (const webgl of [true, false]) {
      expect(skinAnimMode({ reduced: true, webgl }, cfg)).toEqual({
        rigHead: false, fx: false, fxCountScale: 0, tailTipShown: true, tailTipMotion: false, markingMotion: false, unlockBurst: false, ownSfx: true,
      });
    }
  });
  it('SKA-R10 non-WebGL with motion on: static head, tail-tip tweens on, FX counts scaled', () => {
    expect(skinAnimMode({ reduced: false, webgl: false }, cfg)).toEqual({
      rigHead: false, fx: true, fxCountScale: cfg.fx.nonWebglCountScale, tailTipShown: true, tailTipMotion: true, markingMotion: true, unlockBurst: true, ownSfx: true,
    });
  });
  it('SKA-R9 SKA-R10 WebGL with motion on keeps every layer at full counts', () => {
    expect(skinAnimMode({ reduced: false, webgl: true }, cfg)).toEqual({
      rigHead: true, fx: true, fxCountScale: 1, tailTipShown: true, tailTipMotion: true, markingMotion: true, unlockBurst: true, ownSfx: true,
    });
  });
  it('SKA-R9 SKA-R10 rigHead agrees with shouldUseSkinRig for a loaded rigged skin in all four cells', () => {
    for (const reduced of [true, false]) for (const webgl of [true, false]) {
      expect(skinAnimMode({ reduced, webgl }, cfg).rigHead).toBe(shouldUseSkinRig({ isWebGL: webgl, reduced, skin: 'capy', rigLoaded: true }));
    }
  });
  it('SKA-R10 capy eat sparks and the trail cap follow fxCountScale on non-WebGL', () => {
    const mode = skinAnimMode({ reduced: false, webgl: false }, cfg);
    const eat = createSkinFx(fx, { eat: true, trail: false }, !mode.fx, mode.fxCountScale);
    skinFxEat(eat, 0, { x: 1, y: 1 }, () => 0.5);
    expect(eat.live).toHaveLength(Math.max(1, Math.round(fx.eat.count * cfg.fx.nonWebglCountScale)));
    const trail = createSkinFx(fx, { eat: false, trail: true }, !mode.fx, mode.fxCountScale);
    for (let i = 0; i < fx.trail.max * 2; i++) skinFxTrail(trail, i * fx.trail.everyMs, { x: 0, y: 0 }, true, () => 0.5);
    expect(trail.live.filter(p => p.kind === 'leaf')).toHaveLength(Math.max(1, Math.round(fx.trail.max * cfg.fx.nonWebglCountScale)));
  });
  it('SKA-R9 Reduce Motion spawns no particles', () => {
    const mode = skinAnimMode({ reduced: true, webgl: true }, cfg);
    const s = createSkinFx(fx, { eat: true, trail: true }, !mode.fx, mode.fxCountScale);
    skinFxEat(s, 0, { x: 1, y: 1 }, () => 0.5);
    skinFxTrail(s, 0, { x: 0, y: 0 }, true, () => 0.5);
    expect(s.live).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run tests/game/skinAnimFallback.test.ts` - FAIL (missing module).

- [ ] **Step 3: Implement.**

`src/game/art/skinAnimMode.ts`:

```ts
// SKA-R9 / SKA-R10 the fallback matrix (Reduce Motion x WebGL) every skin-animation layer reads. Pure: no Phaser.
import type { Balance } from '../../core';

export interface SkinAnimModeInput { readonly reduced: boolean; readonly webgl: boolean }
export interface SkinAnimMode {
  /** Rigby2D head allowed (also needs a rigged, loaded skin: shouldUseSkinRig). */
  readonly rigHead: boolean;
  /** Themed skin FX (eat sparks, trail; S4 death burst). */
  readonly fx: boolean;
  /** Multiplier on FX particle counts (SKA-R10). */
  readonly fxCountScale: number;
  readonly tailTipShown: boolean;
  readonly tailTipMotion: boolean;
  readonly markingMotion: boolean;
  readonly unlockBurst: boolean;
  readonly ownSfx: boolean;
}

/** SKA-R10 WebGL keeps the configured particle counts. */
const FULL_COUNT_SCALE = 1;
/** SKA-R9 Reduce Motion draws no particles. */
const NO_PARTICLES = 0;

/** SKA-R9 Reduce Motion always wins (any renderer); SKA-R10 non-WebGL: static head, tail-tip tweens on, fewer particles. */
export function skinAnimMode(i: SkinAnimModeInput, cfg: Balance['skinAnim']): SkinAnimMode {
  if (i.reduced) {
    return { rigHead: false, fx: false, fxCountScale: NO_PARTICLES, tailTipShown: true, tailTipMotion: false, markingMotion: false, unlockBurst: false, ownSfx: true };
  }
  return {
    rigHead: i.webgl, fx: true, fxCountScale: i.webgl ? FULL_COUNT_SCALE : cfg.fx.nonWebglCountScale,
    tailTipShown: true, tailTipMotion: true, markingMotion: true, unlockBurst: true, ownSfx: true,
  };
}
```

`src/game/render/skinFxModel.ts`:

```ts
export interface SkinFxState { cfg: Cfg; eat: boolean; trail: boolean; reduced: boolean; countScale: number; live: Particle[]; lastLeaf: number }

/** SKA-R10 at least one particle while FX are on. */
const MIN_FX_PARTICLES = 1;
/** SKA-R10 particle count after the non-WebGL scale. */
export const scaledCount = (n: number, scale: number): number => Math.max(MIN_FX_PARTICLES, Math.round(n * scale));

// MEC-011-R22..R25 cosmetic particles of a Rare skin, in board cells; SKA-R10 countScale from the fallback matrix.
export function createSkinFx(cfg: Cfg, fx: { eat: boolean; trail: boolean }, reduced: boolean, countScale = 1): SkinFxState {
  return { cfg, eat: fx.eat, trail: fx.trail, reduced, countScale, live: [], lastLeaf: Number.NEGATIVE_INFINITY };
}
```

In `skinFxEat`: `const c = s.cfg.eat, n = scaledCount(c.count, s.countScale);` then loop `i < n` and angle `(i + rnd()) / n * Math.PI * 2`. In `skinFxTrail`: `if (leaves.length >= scaledCount(c.max, s.countScale)) ...`.

`src/game/scenes/GameScene.ts`: add imports `skinAnimMode` from `../art/skinAnimMode`; add the method below; replace the three `createSkinFx(...)` calls (lines 130, 159, 186) with `this.makeSkinFx()`:

```ts
  // MEC-011-R22..R25 / SKA-R9 / SKA-R10 skin FX follow the fallback matrix (Reduce Motion: none; non-WebGL: fewer particles).
  private makeSkinFx(): SkinFxState {
    const mode = skinAnimMode({ reduced: this.reduced, webgl: SnakeRig.isWebGL(this) }, this.balance.skinAnim);
    return createSkinFx(this.balance.juice.skinFx, skinEffects(activeSkin()), !mode.fx, mode.fxCountScale);
  }
```

(Line 130 uses a local `juice`; check it is `this.balance.juice` before replacing.)

- [ ] **Step 4: Run.** `npx vitest run tests/game/skinAnimFallback.test.ts tests/game/skinFxModel.test.ts tests/game/snakeRig.test.ts` - PASS.

- [ ] **Step 5: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/art/skinAnimMode.ts src/game/render/skinFxModel.ts src/game/scenes/GameScene.ts tests/game/skinAnimFallback.test.ts
git commit -m "feat(skins): fallback matrix for Reduce Motion x WebGL; non-WebGL skin FX counts scaled (SKA-R9, R10)"
```

---

### Task 7: Pure rig LRU (SKA-R11, R12, R13, R14 stale callbacks)

**Files:**
- Create: `src/game/art/skinRigLoaderModel.ts`
- Create: `tests/game/skinRigLoader.test.ts` (model part)

**Interfaces:**
- Produces: `RigStatus = 'loading' | 'ready'`; `RigLru { extra; pinned: string | null; order: readonly string[] (unpinned, LRU first); status: Record<string, RigStatus>; discard: readonly string[] }`; `RigLruStep { lru; load: readonly string[]; evict: readonly string[]; ready: readonly string[] }`; `createRigLru(extra)`, `residentRigs(l)`, `isRigReady(l, id)`, `requestRig(l, id)`, `pinRig(l, id)`, `touchRig(l, id)`, `rigLoaded(l, id)`, `rigFailed(l, id)`, `adoptRig(l, id)`.

- [ ] **Step 1: Write the failing tests** - `tests/game/skinRigLoader.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  adoptRig, createRigLru, isRigReady, pinRig, requestRig, residentRigs, rigFailed, rigLoaded, touchRig, type RigLru,
} from '../../src/game/art/skinRigLoaderModel';

/** Load a list of ids to ready, one after another. */
const ready = (l: RigLru, ...ids: string[]): RigLru => ids.reduce((acc, id) => rigLoaded(requestRig(acc, id).lru, id).lru, l);
const pinnedSnake = (extra = 2): RigLru => rigLoaded(pinRig(createRigLru(extra), 'snake').lru, 'snake').lru;

describe('SKA-R11..R14 rig LRU model', () => {
  it('SKA-R11 keeps the pinned skin plus at most lruExtra others, evicting the least recently used ready rig', () => {
    const first = pinRig(createRigLru(2), 'snake');
    expect(first.load).toEqual(['snake']);
    const l = ready(pinnedSnake(), 'ginger', 'pup');
    const s = requestRig(l, 'tuxedo');
    expect(s.load).toEqual(['tuxedo']);
    expect(s.evict).toEqual(['ginger']);
    expect(residentRigs(s.lru)).toEqual(['snake', 'pup', 'tuxedo']);
  });
  it('SKA-R11 a request or a touch marks the entry most recently used without a second load', () => {
    let l = ready(pinnedSnake(), 'ginger', 'pup');
    const again = requestRig(l, 'ginger');
    expect(again.load).toEqual([]);
    l = again.lru;
    expect(requestRig(l, 'tuxedo').evict).toEqual(['pup']);
    const touched = touchRig(ready(pinnedSnake(), 'ginger', 'pup'), 'ginger');
    expect(requestRig(touched, 'tuxedo').evict).toEqual(['pup']);
    expect(touchRig(touched, 'capy')).toBe(touched);   // not resident: a touch never loads
  });
  it('SKA-R12 the pinned skin is never evicted; re-pinning turns the old pin into a normal LRU entry', () => {
    let l = ready(pinnedSnake(), 'ginger', 'pup');
    const s = pinRig(l, 'capy');
    expect(s.load).toEqual(['capy']);
    expect(s.evict).toEqual(['ginger']);
    expect(residentRigs(s.lru)).toEqual(['capy', 'pup', 'snake']);
    l = rigLoaded(s.lru, 'capy').lru;
    expect(requestRig(l, 'tuxedo').evict).toEqual(['pup']);
    l = rigLoaded(requestRig(l, 'tuxedo').lru, 'tuxedo').lru;
    expect(requestRig(l, 'ginger').evict).toEqual(['snake']);  // the old pin is evictable now
    expect(isRigReady(l, 'capy')).toBe(true);
  });
  it('SKA-R14 stale callback: a rig pushed out while loading is freed on arrival and never reported ready', () => {
    let l = pinnedSnake();
    for (const id of ['ginger', 'pup', 'tuxedo']) l = requestRig(l, id).lru;
    expect(l.discard).toEqual(['ginger']);
    const g = rigLoaded(l, 'ginger');
    expect(g.ready).toEqual([]);
    expect(g.evict).toEqual(['ginger']);
    expect(rigLoaded(g.lru, 'pup').ready).toEqual(['pup']);
  });
  it('SKA-R13 re-requesting a skin whose stale load is still in flight keeps it, without a second load', () => {
    let l = pinnedSnake();
    for (const id of ['ginger', 'pup', 'tuxedo']) l = requestRig(l, id).lru;
    const back = requestRig(l, 'ginger');
    expect(back.load).toEqual([]);
    expect(back.lru.discard).toEqual(['pup']);
    expect(rigLoaded(back.lru, 'ginger').ready).toEqual(['ginger']);
  });
  it('SKA-R16 a failed load is forgotten and retried on the next request (pinned included)', () => {
    let l = requestRig(pinnedSnake(), 'ginger').lru;
    l = rigFailed(l, 'ginger').lru;
    expect(residentRigs(l)).toEqual(['snake']);
    expect(requestRig(l, 'ginger').load).toEqual(['ginger']);
    const p = rigFailed(pinRig(createRigLru(2), 'snake').lru, 'snake').lru;
    expect(requestRig(p, 'snake').load).toEqual(['snake']);
  });
  it('SKA-R11 lruExtra 0 keeps only the pinned rig; a preview request is never loaded', () => {
    const s = requestRig(pinnedSnake(0), 'ginger');
    expect(s.load).toEqual([]);
    expect(residentRigs(s.lru)).toEqual(['snake']);
    expect(s.lru.discard).toEqual([]);
  });
  it('SKA-R11 adoptRig takes a rig already in the cache as ready, within the same limit', () => {
    let l = pinRig(createRigLru(1), 'snake').lru;
    l = adoptRig(l, 'snake').lru;
    expect(isRigReady(l, 'snake')).toBe(true);
    l = adoptRig(l, 'ginger').lru;
    const s = adoptRig(l, 'pup');
    expect(s.evict).toEqual(['ginger']);
    expect(s.load).toEqual([]);
    expect(residentRigs(s.lru)).toEqual(['snake', 'pup']);
  });
});
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run tests/game/skinRigLoader.test.ts` - FAIL (missing module).

- [ ] **Step 3: Implement** - `src/game/art/skinRigLoaderModel.ts`:

```ts
// SKA-R11..R14 pure LRU of resident skin rigs: the equipped skin is pinned, at most `extra` others stay resident. No Phaser.
export type RigStatus = 'loading' | 'ready';
export interface RigLru {
  readonly extra: number;
  readonly pinned: string | null;
  /** Unpinned resident ids, least recently used first. */
  readonly order: readonly string[];
  readonly status: Readonly<Record<string, RigStatus>>;
  /** Ids pushed out while their load was in flight: freed when the load lands (stale callback). */
  readonly discard: readonly string[];
}
export interface RigLruStep {
  readonly lru: RigLru;
  /** Start loading these ids. */
  readonly load: readonly string[];
  /** Free these ids now (overlay rigs, Rigby2D cache entry, textures). */
  readonly evict: readonly string[];
  /** Emit rigReady for these ids. */
  readonly ready: readonly string[];
}

const NONE: readonly string[] = [];
const same = (lru: RigLru): RigLruStep => ({ lru, load: NONE, evict: NONE, ready: NONE });
const without = (xs: readonly string[], x: string): string[] => xs.filter(v => v !== x);
function omit(rec: Readonly<Record<string, RigStatus>>, id: string): Record<string, RigStatus> {
  const out: Record<string, RigStatus> = {};
  for (const [k, v] of Object.entries(rec)) if (k !== id) out[k] = v;
  return out;
}

export function createRigLru(extra: number): RigLru {
  return { extra, pinned: null, order: [], status: {}, discard: [] };
}

/** SKA-R11 pinned first, then the unpinned entries least recently used first. */
export const residentRigs = (l: RigLru): readonly string[] => (l.pinned === null ? l.order : [l.pinned, ...l.order]);
export const isRigReady = (l: RigLru, id: string): boolean => l.status[id] === 'ready' && residentRigs(l).includes(id);

/** SKA-R11 trim the unpinned list to `extra`: a ready rig is evicted, an in-flight one is discarded on arrival, a not-started one is dropped. */
function trim(l: RigLru, fresh: readonly string[]): RigLruStep {
  let order = l.order, status = l.status, discard = l.discard;
  const evict: string[] = [];
  let load = [...fresh];
  while (order.length > l.extra) {
    const id = order[0]!;
    order = order.slice(1);
    if (load.includes(id)) load = without(load, id);
    else if (status[id] === 'loading') discard = [...discard, id];
    else evict.push(id);
    status = omit(status, id);
  }
  return { lru: { ...l, order, status, discard }, load, evict, ready: NONE };
}

/** SKA-R11 / SKA-R13 / SKA-R14 use a rig: most recently used, loaded if not resident (a pinned rig whose load failed is retried). */
export function requestRig(l: RigLru, id: string): RigLruStep {
  if (id === l.pinned) {
    if (l.status[id] !== undefined) return same(l);
    return { lru: { ...l, status: { ...l.status, [id]: 'loading' } }, load: [id], evict: NONE, ready: NONE };
  }
  const discard = without(l.discard, id);
  const inFlight = discard.length !== l.discard.length; // its stale load is still running: keep it, no second load
  const known = l.status[id] !== undefined;
  const status = known ? l.status : { ...l.status, [id]: 'loading' as const };
  return trim({ ...l, order: [...without(l.order, id), id], status, discard }, known || inFlight ? NONE : [id]);
}

/** SKA-R11 the hero slot shows a resident rig: most recently used, never a load. */
export function touchRig(l: RigLru, id: string): RigLru {
  if (!l.order.includes(id) || l.order[l.order.length - 1] === id) return l;
  return { ...l, order: [...without(l.order, id), id] };
}

/** SKA-R12 pin the equipped skin (never evicted); the old pin becomes the most recently used normal entry. */
export function pinRig(l: RigLru, id: string): RigLruStep {
  if (id === l.pinned) return requestRig(l, id);
  const discard = without(l.discard, id);
  const inFlight = discard.length !== l.discard.length;
  const known = l.status[id] !== undefined;
  const status = known ? l.status : { ...l.status, [id]: 'loading' as const };
  const order = without(l.order, id);
  const withOld = l.pinned === null ? order : [...order, l.pinned];
  return trim({ ...l, pinned: id, order: withOld, status, discard }, known || inFlight ? NONE : [id]);
}

/** SKA-R12b / SKA-R14 a load landed: rigReady if still wanted, else free it (stale callback). */
export function rigLoaded(l: RigLru, id: string): RigLruStep {
  if (l.discard.includes(id)) return { lru: { ...l, discard: without(l.discard, id) }, load: NONE, evict: [id], ready: NONE };
  if (l.status[id] !== 'loading') return { lru: l, load: NONE, evict: residentRigs(l).includes(id) ? NONE : [id], ready: NONE };
  return { lru: { ...l, status: { ...l.status, [id]: 'ready' } }, load: NONE, evict: NONE, ready: [id] };
}

/** SKA-R16 a load failed: forget it so a later request retries; the static head stays. */
export function rigFailed(l: RigLru, id: string): RigLruStep {
  const loading = l.status[id] === 'loading';
  return same({
    ...l,
    status: loading ? omit(l.status, id) : l.status,
    order: loading ? without(l.order, id) : l.order,
    discard: without(l.discard, id),
  });
}

/** SKA-R11 a rig already in the cache when the loader starts: resident and ready without a load, same limit. */
export function adoptRig(l: RigLru, id: string): RigLruStep {
  const r = requestRig(l, id);
  const m = rigLoaded(r.lru, id);
  return { lru: m.lru, load: NONE, evict: [...r.evict, ...m.evict], ready: m.ready };
}
```

- [ ] **Step 4: Run.** `npx vitest run tests/game/skinRigLoader.test.ts` - PASS.

- [ ] **Step 5: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/art/skinRigLoaderModel.ts tests/game/skinRigLoader.test.ts
git commit -m "feat(rigs): pure rig LRU - pinned equipped skin, lruExtra others, stale loads freed (SKA-R11..R14)"
```

---

### Task 8: `SkinRigLoader` Phaser adapter, equip re-pin, one loader per game (SKA-R11, R12, R12b)

**Files:**
- Create: `src/game/art/skinRigLoader.ts`
- Modify: `src/game/art/skins.ts:128-131` (`onActiveSkinChange`)
- Modify: `src/game/scenes/BootScene.ts:71` (create the loader after `setActiveSkin`)
- Modify: `tests/game/skinRigLoader.test.ts` (adapter part)

**Interfaces:**
- Consumes: Task 7 model; `RIGGED_SKINS`, `isRiggedSkin`, `skinRigEntry` (`snakeRigModel.ts`); `activeSkin` (`skins.ts`).
- Produces: `SKIN_RIG_LOADER_KEY = 'skinRigLoader'`; `RigLoaderScene` (structural subset of `Phaser.Scene`); `class SkinRigLoader { constructor(home, extra, pinned); attach(scene); detach(scene); preloadInto(scene); request(id): boolean; touch(id); pin(id); isReady(id): boolean; resident(): readonly string[]; onReady(fn): () => void; onEvict(fn): () => void; dispose() }`; `skinRigLoaderOf(scene: RigLoaderScene): SkinRigLoader | null`; `freeRigbyGlTextures(renderer: unknown, data: RigbyCacheEntry): number`; in `skins.ts`: `onActiveSkinChange(fn: (id: SkinId) => void): () => void`.

- [ ] **Step 1: Write the failing tests** - append to `tests/game/skinRigLoader.test.ts` (add `afterEach, vi` to the vitest import):

```ts
import { SKIN_RIG_LOADER_KEY, SkinRigLoader, freeRigbyGlTextures, skinRigLoaderOf, type RigLoaderScene } from '../../src/game/art/skinRigLoader';
import { setActiveSkin } from '../../src/game/art/skins';
import { loadBalance } from '../support/balance';

const pageKey = (id: string) => `rigby2d:rig/${id}:page:${id}.png`;
/** A fake game the size of what the adapter touches: Rigby2D cache, page textures, registry, one loader, the Rigby2D GL renderer. */
function fakeGame(cached: readonly string[] = []) {
  const entries = new Map<string, unknown>();
  const textures = new Set<string>();
  const deleted: unknown[] = [];
  const reg = new Map<string, unknown>();
  const queued: string[] = [];
  const onComplete: (() => void)[] = [];
  let loading = false;
  const put = (id: string): void => {
    textures.add(pageKey(id));
    const tex = { id };  // one GL texture per page, shared by its regions
    entries.set(`rig/${id}`, {
      pages: new Map([[`${id}.png`, pageKey(id)]]),
      atlas: { pages: [{ regions: [{ name: 'head', index: -1 }, { name: 'eye', index: 0 }] }] },
      textures: () => ({ tex }),
    });
  };
  cached.forEach(put);
  const scene: RigLoaderScene = {
    cache: { custom: { rigby2d: { get: (k: string) => entries.get(k) as never, remove: (k: string) => { entries.delete(k); } } } },
    textures: { remove: (k: string) => { textures.delete(k); } },
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v) },
    load: {
      rigby: (key: string) => { queued.push(key); },
      once: (ev: string, fn: () => void) => { if (ev === 'complete') onComplete.push(fn); },
      start: () => { loading = true; },
      isLoading: () => loading,
    },
    game: { renderer: { rigby2d: { deleteTexture: (t: unknown) => { deleted.push(t); } } } },
  };
  /** Finish the running batch: every queued rig lands in the cache unless listed in `fail`. */
  const finish = (fail: readonly string[] = []): void => {
    for (const key of queued.splice(0)) { const id = key.slice('rig/'.length); if (!fail.includes(id)) put(id); }
    loading = false;
    for (const fn of onComplete.splice(0)) fn();
  };
  return { scene, entries, textures, deleted, queued, reg, finish };
}

describe('SKA-R11 SKA-R12 SKA-R12b SkinRigLoader adapter', () => {
  const live: SkinRigLoader[] = [];
  const make = (g: ReturnType<typeof fakeGame>, extra: number, pinned: string) => {
    const l = new SkinRigLoader(g.scene, extra, pinned);
    live.push(l);
    return l;
  };
  afterEach(() => { for (const l of live.splice(0)) l.dispose(); setActiveSkin('snake'); });

  it('SKA-R12 boot pins the equipped skin and queues only it on a scene preload, without starting the loader', () => {
    const g = fakeGame();
    const loader = make(g, 2, 'ginger');
    loader.preloadInto(g.scene);
    expect(g.queued).toEqual(['rig/ginger']);
    expect(g.scene.load!.isLoading!()).toBe(false);
    g.finish();
    expect(loader.isReady('ginger')).toBe(true);
  });
  it('SKA-R12b request loads on demand through the attached scene and emits rigReady once', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    const ready = vi.fn();
    loader.onReady(ready);
    expect(loader.request('ginger')).toBe(false);   // no live scene yet
    loader.attach(g.scene);
    expect(loader.request('ginger')).toBe(true);
    expect(g.queued).toEqual(['rig/ginger']);
    expect(g.scene.load!.isLoading!()).toBe(true);
    g.finish();
    expect(ready.mock.calls).toEqual([['ginger']]);
    expect(loader.request('ginger')).toBe(true);
    expect(g.queued).toEqual([]);                   // resident: no second load
    expect(loader.request('dragon')).toBe(false);   // not a rigged skin
  });
  it('SKA-R11 eviction tells listeners first, then frees the Rigby2D cache entry, its GL textures and the Phaser page textures', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    const seen: string[] = [];
    loader.onEvict(id => seen.push(`${id}:${g.entries.has(`rig/${id}`)}`));
    for (const id of ['ginger', 'pup', 'tuxedo']) { loader.request(id); g.finish(); }
    expect(seen).toEqual(['ginger:true']);
    expect(g.entries.has('rig/ginger')).toBe(false);
    expect(g.deleted).toEqual([{ id: 'ginger' }]);
    expect([...g.textures].sort()).toEqual(['pup', 'snake', 'tuxedo'].map(pageKey).sort());
    expect(loader.resident()).toEqual(['snake', 'pup', 'tuxedo']);
  });
  it('SKA-R14 a stale load (pushed out while loading) never emits rigReady and is freed on arrival', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    const ready = vi.fn();
    loader.onReady(ready);
    for (const id of ['ginger', 'pup', 'tuxedo']) loader.request(id);
    g.finish();
    expect(ready.mock.calls.flat()).toEqual(['pup', 'tuxedo']);
    expect(g.entries.has('rig/ginger')).toBe(false);
    expect(g.textures.has(pageKey('ginger'))).toBe(false);
  });
  it('SKA-R12 equipping re-pins through setActiveSkin; the old pin becomes a normal LRU entry', () => {
    setActiveSkin('snake');
    const g = fakeGame(['snake']);
    const loader = make(g, 1, 'snake');
    loader.attach(g.scene);
    loader.request('ginger');
    g.finish();
    setActiveSkin('pup');
    expect(g.queued).toEqual(['rig/pup']);
    g.finish();
    expect(loader.resident()).toEqual(['pup', 'snake']);
    expect(g.entries.has('rig/ginger')).toBe(false);
  });
  it('SKA-R16 a failed load keeps the static head and is retried on the next request', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    const ready = vi.fn();
    loader.onReady(ready);
    loader.request('ginger');
    g.finish(['ginger']);
    expect(loader.isReady('ginger')).toBe(false);
    expect(ready).not.toHaveBeenCalled();
    loader.request('ginger');
    expect(g.queued).toEqual(['rig/ginger']);
    g.finish();
    expect(ready.mock.calls).toEqual([['ginger']]);
  });
  it('SKA-R11 detaching the live scene fails its in-flight loads so a later request retries', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    loader.request('ginger');
    loader.detach(g.scene);
    expect(loader.resident()).toEqual(['snake']);
    loader.attach(g.scene);
    g.queued.length = 0;
    loader.request('ginger');
    expect(g.queued).toEqual(['rig/ginger']);
  });
  it('SKA-R11 freeRigbyGlTextures deletes each page texture once and is a no-op before the first draw', () => {
    const gl: unknown[] = [];
    const renderer = { rigby2d: { deleteTexture: (t: unknown) => gl.push(t) } };
    const tex = { p: 1 };
    const data = { atlas: { pages: [{ regions: [{ name: 'a', index: -1 }, { name: 'b', index: 2 }] }] }, textures: () => ({ tex }) };
    expect(freeRigbyGlTextures(renderer, data)).toBe(1);
    expect(gl).toEqual([tex]);
    expect(freeRigbyGlTextures(renderer, { ...data, textures: null })).toBe(0);
    expect(freeRigbyGlTextures(undefined, data)).toBe(0);
  });
  it('SKA-R12b skinRigLoaderOf keeps one loader per game in the registry, pinned to the active skin', () => {
    setActiveSkin('capy');
    const g = fakeGame(['capy']);
    g.reg.set('balance', loadBalance());
    const a = skinRigLoaderOf(g.scene)!;
    live.push(a);
    expect(skinRigLoaderOf(g.scene)).toBe(a);
    expect(g.reg.get(SKIN_RIG_LOADER_KEY)).toBe(a);
    expect(a.resident()).toEqual(['capy']);
    expect(skinRigLoaderOf({ ...g.scene, registry: { get: () => undefined, set: () => undefined } })).toBeNull();
  });
});
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run tests/game/skinRigLoader.test.ts` - FAIL (missing module).

- [ ] **Step 3: Implement.**

`src/game/art/skins.ts` - replace `setActiveSkin`:

```ts
const activeListeners = new Set<(id: SkinId) => void>();
/** SKA-R12 the rig loader re-pins on every equip: listeners hear each setActiveSkin (boot load and equip). Returns unsubscribe. */
export function onActiveSkinChange(fn: (id: SkinId) => void): () => void {
  activeListeners.add(fn);
  return () => { activeListeners.delete(fn); };
}
export function setActiveSkin(id: string): void {
  current = isSkinId(id) ? id : FALLBACK_SKIN;
  for (const fn of [...activeListeners]) fn(current);
}
```

`src/game/art/skinRigLoader.ts`:

```ts
// SKA-R11..R14 / SKA-R12b thin Phaser adapter over the pure rig LRU: one loader per game (registry), shared by MetaBgScene and GameScene.
import type { Balance } from '../../core';
import { activeSkin, onActiveSkinChange } from './skins';
import {
  adoptRig, createRigLru, isRigReady, pinRig, requestRig, residentRigs, rigFailed, rigLoaded, touchRig, type RigLru, type RigLruStep,
} from './skinRigLoaderModel';
import { RIGGED_SKINS, isRiggedSkin, skinRigEntry } from './snakeRigModel';

export const SKIN_RIG_LOADER_KEY = 'skinRigLoader';
/** Vendored Rigby2D cache name (`game.cache.custom.rigby2d`). */
const RIGBY_CACHE = 'rigby2d';
/** Phaser.Loader.Events.COMPLETE (string kept here so the adapter needs no Phaser import). */
const LOADER_COMPLETE = 'complete';

/** One Rigby2D cache value (vendored loader): page name -> Phaser texture key, atlas regions, and the renderer's lazily built GL lookup. */
export interface RigbyCacheEntry {
  readonly pages?: ReadonlyMap<string, string>;
  readonly atlas?: { readonly pages?: readonly { readonly regions?: readonly { readonly name: string; readonly index: number }[] }[] };
  readonly textures?: ((region: string) => { readonly tex?: unknown } | null) | null;
}
interface RigbyCache { get(key: string): RigbyCacheEntry | undefined; remove?(key: string): unknown }
/** The parts of a Phaser scene the adapter uses (cache, textures and registry are the game-wide managers). */
export interface RigLoaderScene {
  readonly cache?: { readonly custom?: Record<string, RigbyCache | undefined> };
  readonly textures?: { remove(key: string): unknown };
  readonly registry: { get(key: string): unknown; set(key: string, value: unknown): unknown };
  readonly load?: {
    rigby?(key: string, skeleton: string, atlas: string): void;
    once?(event: string, fn: () => void): unknown;
    start?(): void;
    isLoading?(): boolean;
  };
  readonly game?: { readonly renderer?: unknown };
}
type Listener = (id: string) => void;

/** SKA-R11 the vendored Rigby2D renderer (`renderer.rigby2d`) uploads its own GL copy of each atlas page into `entry.textures`; delete it with the page. */
export function freeRigbyGlTextures(renderer: unknown, data: RigbyCacheEntry): number {
  const gl = (renderer as { rigby2d?: { deleteTexture?(t: unknown): void } } | null | undefined)?.rigby2d;
  const lookup = data.textures;
  if (!gl?.deleteTexture || typeof lookup !== 'function') return 0;
  const seen = new Set<unknown>();
  for (const page of data.atlas?.pages ?? []) {
    for (const r of page.regions ?? []) {
      const tex = lookup(r.index >= 0 ? `${r.name}${r.index}` : r.name)?.tex;
      if (tex !== undefined && !seen.has(tex)) { seen.add(tex); gl.deleteTexture(tex); }
    }
  }
  return seen.size;
}

export class SkinRigLoader {
  private lru: RigLru;
  private runtime: RigLoaderScene | null = null;
  /** Loads that wait for a scene (only the pinned rig before any scene preloads it). */
  private readonly waiting = new Set<string>();
  /** Loads queued on a Phaser loader, with the scene that owns it. */
  private readonly loading = new Map<string, RigLoaderScene>();
  private readonly readyFns = new Set<Listener>();
  private readonly evictFns = new Set<Listener>();
  private readonly offActive: () => void;

  constructor(private readonly home: RigLoaderScene, extra: number, pinned: string) {
    this.lru = createRigLru(extra);
    if (isRiggedSkin(pinned)) this.apply(pinRig(this.lru, pinned), null);
    for (const id of RIGGED_SKINS) if (this.cached(id)) this.apply(adoptRig(this.lru, id), null);
    this.offActive = onActiveSkinChange(id => this.pin(id));
  }

  /** SKA-R12b the scene whose loader serves runtime requests (MetaBgScene); waiting loads start now. */
  attach(scene: RigLoaderScene): void {
    this.runtime = scene;
    this.flush(scene, true);
  }

  /** SKA-R11 the scene shut down: its loader dropped in-flight files, so forget them (a later request retries). */
  detach(scene: RigLoaderScene): void {
    if (this.runtime === scene) this.runtime = null;
    for (const [id, s] of [...this.loading]) if (s === scene) this.settle(id, false);
  }

  /** SKA-R12 queue the pinned rig on a scene's preload (MetaBgScene / GameScene); Phaser starts that loader itself. */
  preloadInto(scene: RigLoaderScene): void {
    const pinned = this.lru.pinned;
    if (pinned === null || this.loading.has(pinned) || this.lru.status[pinned] === 'ready') return;
    if (this.lru.status[pinned] === undefined) this.lru = requestRig(this.lru, pinned).lru;
    this.waiting.delete(pinned);
    if (!this.queue(pinned, scene, false)) this.waiting.add(pinned);
  }

  /** SKA-R11 / SKA-R13 / SKA-R14 make a rig resident (load on demand); false without a live scene or for an unrigged skin. */
  request(id: string): boolean {
    if (!isRiggedSkin(id) || !this.runtime) return false;
    this.apply(requestRig(this.lru, id), this.runtime);
    return true;
  }

  /** SKA-R11 the hero slot shows this resident rig: keep it most recently used (never loads). */
  touch(id: string): void { this.lru = touchRig(this.lru, id); }

  /** SKA-R12 equip re-pins; the old pin becomes a normal LRU entry. */
  pin(id: string): void {
    if (!isRiggedSkin(id)) return;
    const old = this.lru.pinned;
    if (old !== null && old !== id && this.waiting.has(old)) {   // never started: forget it instead of leaving a stale entry
      this.waiting.delete(old);
      this.lru = rigFailed(this.lru, old).lru;
    }
    this.apply(pinRig(this.lru, id), this.runtime);
  }

  isReady(id: string): boolean { return isRigReady(this.lru, id) && this.cached(id) !== undefined; }
  /** SKA-R11 resident ids, pinned first (QA and the memory gate). */
  resident(): readonly string[] { return residentRigs(this.lru); }
  /** SKA-R12b rigReady(id). Returns unsubscribe. */
  onReady(fn: Listener): () => void { this.readyFns.add(fn); return () => { this.readyFns.delete(fn); }; }
  /** SKA-R11 called before a rig's assets are freed: destroy every game object that uses it. Returns unsubscribe. */
  onEvict(fn: Listener): () => void { this.evictFns.add(fn); return () => { this.evictFns.delete(fn); }; }
  dispose(): void { this.offActive(); this.readyFns.clear(); this.evictFns.clear(); }

  private cached(id: string): RigbyCacheEntry | undefined {
    const entry = skinRigEntry(id);
    return entry ? this.home.cache?.custom?.[RIGBY_CACHE]?.get(entry.key) : undefined;
  }

  private apply(step: RigLruStep, scene: RigLoaderScene | null): void {
    this.lru = step.lru;
    for (const id of step.evict) this.free(id);
    for (const id of step.load) this.waiting.add(id);
    this.flush(scene, true);
    for (const id of step.ready) {
      this.waiting.delete(id);
      for (const fn of [...this.readyFns]) fn(id);
    }
  }

  private flush(scene: RigLoaderScene | null, start: boolean): void {
    const target = scene ?? this.runtime;
    if (!target) return;
    for (const id of [...this.waiting]) {
      this.waiting.delete(id);
      if (!this.queue(id, target, start)) this.lru = rigFailed(this.lru, id).lru;
    }
  }

  private queue(id: string, scene: RigLoaderScene, start: boolean): boolean {
    const entry = skinRigEntry(id);
    const load = scene.load;
    if (!entry || typeof load?.rigby !== 'function' || typeof load.once !== 'function') return false;
    load.rigby(entry.key, entry.skeleton, entry.atlas);
    this.loading.set(id, scene);
    load.once(LOADER_COMPLETE, () => this.onComplete(scene));
    if (start && !(load.isLoading?.() ?? false)) load.start?.();
    return true;
  }

  private onComplete(scene: RigLoaderScene): void {
    for (const [id, s] of [...this.loading]) if (s === scene) this.settle(id, this.cached(id) !== undefined);
  }

  private settle(id: string, ok: boolean): void {
    this.loading.delete(id);
    this.apply(ok ? rigLoaded(this.lru, id) : rigFailed(this.lru, id), null);
  }

  /** SKA-R11 evict: listeners destroy their rig objects first, then the Rigby2D GL textures, the Phaser page textures and the cache entry go. */
  private free(id: string): void {
    for (const fn of [...this.evictFns]) fn(id);
    const entry = skinRigEntry(id);
    const cache = this.home.cache?.custom?.[RIGBY_CACHE];
    const data = entry ? cache?.get(entry.key) : undefined;
    if (!entry || !data) return;
    freeRigbyGlTextures(this.home.game?.renderer, data);
    for (const key of data.pages?.values() ?? []) this.home.textures?.remove(key);
    cache?.remove?.(entry.key);
  }
}

/** SKA-R12b the one loader per game (registry key skinRigLoader), created on first use with the equipped skin pinned; null without balance. */
export function skinRigLoaderOf(scene: RigLoaderScene): SkinRigLoader | null {
  // Optional chaining: some scene test harnesses have no registry; production scenes always do.
  const existing = scene.registry?.get(SKIN_RIG_LOADER_KEY);
  if (existing instanceof SkinRigLoader) return existing;
  const balance = scene.registry?.get('balance') as Balance | undefined;
  if (!balance?.skinAnim) return null;
  const loader = new SkinRigLoader(scene, balance.skinAnim.load.lruExtra, activeSkin());
  scene.registry.set(SKIN_RIG_LOADER_KEY, loader);
  return loader;
}
```

`src/game/scenes/BootScene.ts` - right after `setActiveSkin(session.skinsModel().equipped); // MEC-011-R9`:

```ts
    skinRigLoaderOf(this as unknown as RigLoaderScene); // SKA-R12 one rig loader per game, the equipped skin pinned
```

(import `skinRigLoaderOf, type RigLoaderScene` from `../art/skinRigLoader`). Keep the cast only if `npm run typecheck` rejects passing `this` directly.

- [ ] **Step 4: Run.** `npx vitest run tests/game/skinRigLoader.test.ts tests/game/skins.test.ts tests/game/snakeRig.test.ts` - PASS. `npm run typecheck`.

- [ ] **Step 5: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/art/skinRigLoader.ts src/game/art/skins.ts src/game/scenes/BootScene.ts tests/game/skinRigLoader.test.ts
git commit -m "feat(rigs): shared SkinRigLoader - on-demand loads, equip re-pin, eviction frees cache and GPU textures (SKA-R11, R12, R12b)"
```

---

### Task 9: Preload only the pinned rig; GameScene never keeps another skin's rig (SKA-R11, R12)

**Files:**
- Modify: `src/game/art/snakeRig.ts:67-85` (`preload` -> `preloadProps`; drop the `RIGGED_SKINS` / `SKIN_RIG_REGISTRY` loop)
- Modify: `src/game/scenes/BootScene.ts:36`, `src/game/scenes/GameScene.ts:93-97, 165-175, 337-360`, `src/game/scenes/MetaBgScene.ts:44-55`
- Modify: `tests/game/snakeRig.test.ts:149-200` (two superseded tests rewritten) + one new test

**Interfaces:**
- Consumes: Task 8 `skinRigLoaderOf`, `preloadInto`, `onEvict`.
- Produces: `SnakeRig.preloadProps(scene: Phaser.Scene): boolean` (mango + eat_burst only); `SnakeRig.preload` no longer exists.

- [ ] **Step 1: Write the failing tests** - in `tests/game/snakeRig.test.ts` replace the tests "ANIM-SNAKE-R1 / ANIM-CAT-R4 preload queues all 5 rigs + mango + burst..." and "ANIM-CAT-R4 BootScene.preload queues all 5 rigged skins on WebGL" with:

```ts
  it('SKA-R12 preloadProps queues only the mango and eat_burst props on WebGL (skin rigs load through SkinRigLoader) and skips on Canvas', () => {
    const webgl = makeGameHarness({ webgl: true, rigLoaded: false });
    expect(SnakeRig.preloadProps(webgl.game)).toBe(true);
    expect(webgl.loadCalls).toEqual([{ kind: 'image', key: SNAKE_MANGO_KEY }, { kind: 'image', key: SNAKE_BURST_KEY }]);
    const canvas = makeGameHarness({ webgl: false, rigLoaded: false });
    expect(SnakeRig.preloadProps(canvas.game)).toBe(false);
    expect(canvas.loadCalls).toEqual([]);
  });

  it('SKA-R12 BootScene.preload queues no skin rig, only the board hazard and pickup rigs', () => {
    // (keep the existing BootScene harness set-up of the replaced test verbatim, then:)
    boot.preload();
    expect(rigbyCalls).toEqual([
      { key: 'rig/rock', skeleton: 'rigs/rock/rock.json', atlas: 'rigs/rock/rock.atlas' },
      { key: 'rig/fence', skeleton: 'rigs/fence/fence.json', atlas: 'rigs/fence/fence.atlas' },
      { key: 'rig/mango', skeleton: 'rigs/mango/mango.json', atlas: 'rigs/mango/mango.atlas' },
      { key: 'rig/golden', skeleton: 'rigs/golden/golden.json', atlas: 'rigs/golden/golden.atlas' },
      { key: 'rig/orb', skeleton: 'rigs/orb/orb.json', atlas: 'rigs/orb/orb.atlas' },
    ]);
  });

  it('SKA-R11 SKA-R12 GameScene drops the rig of a previous skin even when the new skin has no rig loaded (static head for that run)', () => {
    const { game, h, rigObjs } = makeGameHarness({ webgl: true, rigLoaded: ['rig/snake'], skin: 'snake' });
    game.create();
    expect(rigObjs).toHaveLength(1);
    const destroy = vi.spyOn(rigObjs[0]!, 'destroy');
    setActiveSkin('ginger');
    (game as unknown as { syncHeadMode(): void }).syncHeadMode();
    expect(destroy).toHaveBeenCalled();
    expect(h.find('capy-head').visible).toBe(true);
  });
```

(Copy the BootScene harness block - `const boot = new BootScene(); const rigbyCalls = ...; Object.assign(boot, ...)` - from the replaced test unchanged; only the expectation changes.)

- [ ] **Step 2: Run to see it fail.** `npx vitest run tests/game/snakeRig.test.ts` - FAIL (`preloadProps` missing; Boot still queues skin rigs; old rig kept).

- [ ] **Step 3: Implement.**

`src/game/art/snakeRig.ts` - replace `static preload` with:

```ts
  /** ANIM-SNAKE-R5 / SKA-R12 shared mango / eat_burst props; skin rigs load on demand through SkinRigLoader. */
  static preloadProps(scene: Phaser.Scene): boolean {
    if (!SnakeRig.isWebGL(scene)) return false;
    if (scene.textures && !scene.textures.exists(SNAKE_MANGO_KEY)) scene.load.image(SNAKE_MANGO_KEY, SNAKE_RIG_URLS.mango);
    if (scene.textures && !scene.textures.exists(SNAKE_BURST_KEY)) scene.load.image(SNAKE_BURST_KEY, SNAKE_RIG_URLS.burst);
    return true;
  }
```

Remove `RIGGED_SKINS` from the `snakeRigModel` import if unused, and the `RigbyLoader` interface if unused.

`BootScene.preload` (line 36): `SnakeRig.preload(this)` -> `SnakeRig.preloadProps(this)` (SKA-R12: boot loads no skin rig; the equipped one loads in MetaBgScene / GameScene preload).

`MetaBgScene.preload`: `SnakeRig.preload(this);` -> 

```ts
    SnakeRig.preloadProps(this);
    skinRigLoaderOf(this as unknown as RigLoaderScene)?.preloadInto(this as unknown as RigLoaderScene); // SKA-R12 the equipped rig only
```

`GameScene.preload`: same two lines in place of `SnakeRig.preload(this);`.

`GameScene.syncHeadMode` - replace `if (wantRig && this.snakeRig && this.snakeRig.skin !== skin) {` with `if (this.snakeRig && this.snakeRig.skin !== skin) { // SKA-R11 never keep another skin's rig: it may be evicted`.

`GameScene.create` - after the head-mode set-up, subscribe to eviction (field `private offRigEvict: (() => void) | null = null;`):

```ts
    // SKA-R11 defensive: if the rig of this head is evicted, drop it and show the static head.
    this.offRigEvict = skinRigLoaderOf(this as unknown as RigLoaderScene)?.onEvict(id => {
      if (this.snakeRig?.skin !== id) return;
      this.snakeRig.destroy(); this.snakeRig = null; this.useSnakeRig = false; this.capy.setVisible(true);
    }) ?? null;
```

and in the `SHUTDOWN` handler (line ~172): `this.offRigEvict?.(); this.offRigEvict = null;`.

- [ ] **Step 4: Run.** `npx vitest run tests/game/snakeRig.test.ts tests/game/snakeRigMeta.test.ts tests/game/transition.test.ts` - PASS. If a harness test had all 5 rigs "loaded" and now sees fewer overlay rigs (the loader adopts at most 1 + `lruExtra`), keep the assertion on the skins the test uses and note it in the commit body.

- [ ] **Step 5: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/art/snakeRig.ts src/game/scenes/BootScene.ts src/game/scenes/GameScene.ts src/game/scenes/MetaBgScene.ts tests/game/snakeRig.test.ts
git commit -m "feat(rigs): boot loads no skin rig; scenes preload only the equipped rig; GameScene drops stale rigs (SKA-R11, R12)"
```

---

### Task 10: `MetaBgScene` overlays on demand, hero context, reveal gate, live set (SKA-R2, R11, R12b, R13, R14)

**Files:**
- Modify: `src/game/scenes/MetaBgScene.ts` (fields, `setHeroSlot`, `canShowRig`, `initSnakeHeroOverlay`, `update`, `onShutdown`; new `addOverlayRig`, `onRigReady`, `dropOverlayRig`, `setHeroContext`, `liveHeroSkins`, `emitLive`, export `META_HERO_LIVE_EVENT`)
- Modify: `tests/game/snakeRigMeta.test.ts`

**Interfaces:**
- Consumes: Task 5 `SnakeRigOptions`, `setContext`, `reset`; Task 8 loader (`attach`, `detach`, `isReady`, `touch`, `onReady`, `onEvict`); `skinProfile` (`src/game/art/skins.ts`).
- Produces: `META_HERO_LIVE_EVENT = 'meta-hero-live'` (game event, emitted when `liveHeroSkins()` changes); `MetaBgScene.setHeroSlot(slot, fresh = false): boolean`; `setHeroContext(context: 'menu' | 'reveal'): void`; `liveHeroSkins(): readonly string[]`.

- [ ] **Step 1: GitNexus.** `node .gitnexus/run.cjs context MetaBgScene --repo NOZVI-GAME-03 -f src/game/scenes/MetaBgScene.ts`; `impact setHeroSlot` / `canShowRig` (Blast radius). Remember the dynamic callers through `phaserPort`.

- [ ] **Step 2: Write the failing tests** - in `tests/game/snakeRigMeta.test.ts`: make the harness return `loadedKeys`, remember each harness `registryMap`, and dispose loaders after each test:

```ts
const harnessRegistries: Map<string, unknown>[] = [];
afterEach(() => {
  for (const r of harnessRegistries.splice(0)) (r.get(SKIN_RIG_LOADER_KEY) as SkinRigLoader | undefined)?.dispose();
  setActiveSkin('snake');
});
```

(in `makeMetaBgHarness`: `harnessRegistries.push(registryMap);` and add `loadedKeys` to the returned object; imports: `SKIN_RIG_LOADER_KEY, SkinRigLoader, skinRigLoaderOf` from `../../src/game/art/skinRigLoader`, `setActiveSkin` from `../../src/game/art/skins`, `META_HERO_LIVE_EVENT` from `MetaBgScene`.) Then add:

```ts
const SLOT = { left: 190, top: 220, width: 180, height: 180 };
/** Land the runtime loads: the keys enter the fake Rigby2D cache, then the loader's 'complete' callbacks run. */
function finishLoads(scene: MetaBgScene, loadedKeys: Set<string>, keys: readonly string[]): void {
  for (const k of keys) loadedKeys.add(k);
  const once = (scene as unknown as { load: { once: ReturnType<typeof vi.fn> } }).load.once;
  const calls = [...once.mock.calls];
  once.mockClear();
  for (const [ev, fn] of calls) if (ev === 'complete') (fn as () => void)();
}
const loaderOf = (scene: MetaBgScene) => skinRigLoaderOf(scene as never)!;
const metaRig = (rigObjs: FakeRigObject[], skin: string) => rigObjs.find(r => r.name === `${skin}-rig-meta`);

describe('SKA-R2 SKA-R11..R14 MetaBgScene on-demand hero rigs', () => {
  it('SKA-R12b SKA-R13 a rig that becomes ready for the shown skin swaps the static head at idle t = 0; another skin only fills the LRU', () => {
    const { scene, rigObjs, loadedKeys, gameEvents } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    scene.create();
    const live = vi.fn();
    gameEvents.on(META_HERO_LIVE_EVENT, live);
    expect(scene.setHeroSlot({ skin: 'ginger', readRect: () => SLOT })).toBe(false);   // static head while loading
    expect(scene.liveHeroSkins()).toEqual([]);
    loaderOf(scene).request('pup');
    loaderOf(scene).request('ginger');
    finishLoads(scene, loadedKeys, ['rig/pup', 'rig/ginger']);
    expect(metaRig(rigObjs, 'pup')!.visible).toBe(false);
    const ginger = metaRig(rigObjs, 'ginger')!;
    expect(ginger.visible).toBe(true);
    expect(ginger.played.at(-1)).toEqual({ name: 'idle', loop: true, mix: 0 });
    expect(scene.currentHeroAnim()).toBe('idle');
    expect(scene.liveHeroSkins()).toEqual(['ginger']);
    expect(live).toHaveBeenCalled();
  });
  it('SKA-R11 eviction destroys that skin overlay rig; the shown skin stays most recently used', () => {
    const { scene, rigObjs, loadedKeys } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    scene.create();
    for (const id of ['ginger', 'pup']) { loaderOf(scene).request(id); finishLoads(scene, loadedKeys, [`rig/${id}`]); }
    expect(scene.setHeroSlot({ skin: 'ginger', readRect: () => SLOT })).toBe(true);   // touch: ginger is now most recent
    const pupRig = metaRig(rigObjs, 'pup')!;
    const destroyPup = vi.spyOn(pupRig, 'destroy');
    loaderOf(scene).request('tuxedo');
    finishLoads(scene, loadedKeys, ['rig/tuxedo']);
    expect(destroyPup).toHaveBeenCalled();
    expect(scene.liveHeroSkins()).toEqual(['ginger']);
    expect(loaderOf(scene).resident()).toEqual(['snake', 'ginger', 'tuxedo']);
  });
  it('SKA-R14 a rig not ready when the reveal begins stays static for the whole reveal; back in menu it swaps in', () => {
    const { scene, loadedKeys } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    scene.create();
    scene.setHeroSlot({ skin: 'snake', readRect: () => SLOT });
    scene.setHeroContext('reveal');
    loaderOf(scene).request('ginger');
    finishLoads(scene, loadedKeys, ['rig/ginger']);
    expect(scene.setHeroSlot({ skin: 'ginger', readRect: () => SLOT })).toBe(false);   // Equip inside the reveal
    expect(scene.liveHeroSkins()).toEqual([]);
    scene.setHeroContext('menu');
    expect(scene.liveHeroSkins()).toEqual(['ginger']);
    expect(scene.currentHeroAnim()).toBe('idle');
  });
  it('SKA-R2 the reveal context ignores poke and denied on the hero; celebrate still plays', () => {
    const { scene } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    scene.create();
    scene.setHeroSlot({ skin: 'snake', readRect: () => SLOT });
    scene.setHeroContext('reveal');
    scene.playHeroAnim('poke');
    scene.playHeroAnim('denied');
    expect(scene.currentHeroAnim()).toBe('idle');
    scene.playHeroAnim('celebrate');
    expect(scene.currentHeroAnim()).toBe('celebrate');
  });
  it('SKA-R7 only the MetaBgScene hero gets fidgets: overlay rigs are built with the skin profile count', () => {
    const { scene } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    const spy = vi.spyOn(SnakeRig, 'createOverlay');
    scene.create();
    expect(spy.mock.calls[0]![3]).toMatchObject({ context: 'menu', fidgets: { count: 0 } });  // snake: fidgets 0
  });
});
```

(import `SnakeRig` from `../../src/game/art/snakeRig`.)

- [ ] **Step 3: Run to see it fail.** `npx vitest run tests/game/snakeRigMeta.test.ts` - FAIL (`liveHeroSkins` / `setHeroContext` missing; rigs not created on ready).

- [ ] **Step 4: Implement** in `src/game/scenes/MetaBgScene.ts`.

Imports: add `skinProfile` from `../art/skins`; `skinRigLoaderOf, type RigLoaderScene, type SkinRigLoader` from `../art/skinRigLoader`; `type FidgetCadence, type SnakeRigContext` from `../art/snakeRigMachine`. Drop `isRiggedSkin` if unused.

```ts
/** SKA-R13 game event: liveHeroSkins() changed (rig ready / evicted, slot or context change). */
export const META_HERO_LIVE_EVENT = 'meta-hero-live';
```

New fields:

```ts
  private loader: SkinRigLoader | null = null;
  private offLoader: (() => void)[] = [];
  private fidgetCadence: FidgetCadence | null = null;
  private heroContext: SnakeRigContext = 'menu';
  /** SKA-R14 skins with a ready overlay rig when the reveal began (null outside a reveal). */
  private revealReady: ReadonlySet<string> | null = null;
  private liveKey = '';
```

`setHeroSlot`:

```ts
  /** ANIM-SNAKE-R9 / ANIM-CAT-R5 / SKA-R12b bind or clear the DOM hero slot; `fresh` = the rig just became ready (start at idle t = 0). */
  setHeroSlot(slot: MetaHeroSlot | null, fresh = false): boolean {
    const prevSkin = this.heroSlot?.skin ?? null;
    const prevRig = this.activeRig;
    this.heroSlot = slot;
    const rig = slot && this.rigCfg && this.canShowRig(slot) ? this.skinRigs.get(slot.skin) ?? null : null;
    if (!slot || !rig) {
      this.hideAllRigs();
      this.emitLive();
      return false;
    }
    if (prevRig && prevRig !== rig) prevRig.setVisible(false);
    this.activeRig = rig;
    this.loader?.touch(slot.skin); // SKA-R11 the shown rig stays most recently used
    if (slot.initialAnim) rig.play(slot.initialAnim, { loop: slot.loop });
    else if (fresh || prevSkin !== slot.skin || prevRig !== rig) rig.reset(); // SKA-R4 / SKA-R12b idle at t = 0
    this.syncHeroTransform(0);
    this.emitLive();
    return true;
  }
```

`canShowRig`:

```ts
  private canShowRig(slot: MetaHeroSlot): boolean {
    // SKA-R14 a rig not ready when the reveal began stays static for the whole reveal (no swap mid-reveal).
    if (this.heroContext === 'reveal' && this.revealReady && !this.revealReady.has(slot.skin)) return false;
    return shouldUseSkinRig({ isWebGL: SnakeRig.isWebGL(this), reduced: reduceMotion(), skin: slot.skin, rigLoaded: SnakeRig.isLoaded(this, slot.skin) });
  }
```

`initSnakeHeroOverlay`:

```ts
  /** SKA-R12b overlay rigs come and go with the shared loader: create one per ready rig, then on rigReady; destroy on eviction. */
  private initSnakeHeroOverlay(): void {
    const balance = this.registry?.get('balance') as Balance | undefined;
    const cfg = balance?.ui?.snakeRig;
    if (!balance || !cfg || !SnakeRig.isWebGL(this)) return;
    const loader = skinRigLoaderOf(this as unknown as RigLoaderScene);
    if (!loader) return;
    this.loader = loader;
    this.rigCfg = cfg;
    this.fidgetCadence = balance.skinAnim.fidget;
    this.maxFrameDeltaMs = balance.flow.maxFrameDeltaMs;
    const cam = this.cameras.main;
    this.heroCam = this.cameras.add(0, 0, cam.width, cam.height);
    if (this.bgLoop) this.heroCam.ignore(this.bgLoop.objects as Phaser.GameObjects.GameObject[]);
    for (const skin of RIGGED_SKINS) if (loader.isReady(skin)) this.addOverlayRig(skin);
    this.offLoader = [loader.onReady(id => this.onRigReady(id)), loader.onEvict(id => this.dropOverlayRig(id))];
    loader.attach(this as unknown as RigLoaderScene);
    if (this.heroSlot) this.setHeroSlot(this.heroSlot);
  }

  /** SKA-R7 / SKA-R12b the hero overlay for one skin: context of the screen, the skin's fidgets (MetaBgScene hero only). */
  private addOverlayRig(skin: string): SnakeRig | null {
    const existing = this.skinRigs.get(skin);
    if (existing || !this.rigCfg) return existing ?? null;
    try {
      const rig = SnakeRig.createOverlay(this, this.rigCfg, skin, {
        context: this.heroContext,
        fidgets: this.fidgetCadence ? { count: skinProfile(skin).fidgets, cadence: this.fidgetCadence, rand: Math.random } : undefined,
      });
      rig.setVisible(false);
      this.cameras.main.ignore(rig.rig as unknown as Phaser.GameObjects.GameObject);
      this.skinRigs.set(skin, rig);
      this.registry.set('metaSnakeRigReady', true);
      return rig;
    } catch {
      return null;
    }
  }

  /** SKA-R12b swap the static head for the rig if the slot still shows this skin; SKA-R13 otherwise it only fills the LRU. */
  private onRigReady(skin: string): void {
    if (!this.addOverlayRig(skin)) return;
    if (this.heroSlot?.skin === skin) this.setHeroSlot(this.heroSlot, true);
    else this.emitLive();
  }

  /** SKA-R11 eviction destroys this skin's overlay rig (the loader frees cache and textures right after). */
  private dropOverlayRig(skin: string): void {
    const rig = this.skinRigs.get(skin);
    if (!rig) return;
    if (this.activeRig === rig) this.activeRig = null;
    rig.destroy();
    this.skinRigs.delete(skin);
    this.emitLive();
  }

  /** SKA-R2 / SKA-R14 marbleScreen sets reveal around the reveal, menu after (poke / denied ignored in reveal). */
  setHeroContext(context: 'menu' | 'reveal'): void {
    if (context === this.heroContext) return;
    this.heroContext = context;
    this.revealReady = context === 'reveal' ? new Set(this.skinRigs.keys()) : null;
    for (const rig of this.skinRigs.values()) rig.setContext(context);
    if (this.heroSlot) this.setHeroSlot(this.heroSlot);
    else this.emitLive();
  }

  /** SKA-R13 the skins whose DOM portrait the live rig replaces right now (uiHost hides only these). */
  liveHeroSkins(): readonly string[] {
    return this.activeRig && this.heroSlot && this.canShowRig(this.heroSlot) ? [this.heroSlot.skin] : [];
  }

  private emitLive(): void {
    const key = this.liveHeroSkins().join(',');
    if (key === this.liveKey) return;
    this.liveKey = key;
    this.game?.events?.emit(META_HERO_LIVE_EVENT);
  }
```

`update`: in the `!this.canShowRig(...)` branch add `this.emitLive();` after `setVisible(false)`.

`onShutdown`: before destroying rigs: `for (const off of this.offLoader.splice(0)) off(); this.loader?.detach(this as unknown as RigLoaderScene); this.loader = null; this.heroContext = 'menu'; this.revealReady = null; this.liveKey = '';`.

- [ ] **Step 5: Run.** `npx vitest run tests/game/snakeRigMeta.test.ts tests/game/dom/metaSnakeHero.test.ts tests/game/bg/phaserPortMetaBg.test.ts` - PASS. The older ANIM-SNAKE-R9 / ANIM-CAT-R5 tests must still pass (the loader adopts their pre-loaded keys); if one pre-loads more than 3 skin rigs, reduce its list to the skins it asserts on.

- [ ] **Step 6: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/scenes/MetaBgScene.ts tests/game/snakeRigMeta.test.ts
git commit -m "feat(rigs): MetaBgScene builds hero rigs on rigReady, drops them on eviction; reveal context gate (SKA-R2, R11..R14)"
```

---

### Task 11: Hide only the portrait the live rig replaces; port `load` / `setContext` (SKA-R13, R14)

**Files:**
- Modify: `src/game/dom/uiBridge.ts:24-40` (`MetaHeroPort`, `LoopHooks`)
- Modify: `src/game/dom/uiHost.ts:6, 46-71, 140-145`
- Modify: `src/game/scenes/phaserPort.ts:46-57`
- Modify: `src/game/main.ts:123`
- Modify: `tests/game/dom/uiHost.test.ts`, `tests/game/snakeRigMeta.test.ts`

**Interfaces:**
- Consumes: Task 10 `liveHeroSkins`, `setHeroContext`, `META_HERO_LIVE_EVENT`; Task 8 `SKIN_RIG_LOADER_KEY`, `SkinRigLoader.request`.
- Produces: `MetaHeroPort.load?(skin: SkinId): void`, `MetaHeroPort.setContext?(context: 'menu' | 'reveal'): void`; `LoopHooks.liveHeroSkins?(): readonly string[]`, `LoopHooks.onLiveHeroChange?(fn: () => void): () => void`.

- [ ] **Step 1: Write the failing tests.**

`tests/game/dom/uiHost.test.ts` (file runs under happy-dom; reuse its imports, add `vi` if missing):

```ts
  it('SKA-R13 uiHost hides only the portraits listed by liveHeroSkins and follows onLiveHeroChange', () => {
    let live: string[] = [];
    let notify = (): void => {};
    const root = document.createElement('div');
    const host = createUiHost(root, {
      sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn(),
      setMetaBg: () => true, isSnakeRigReady: () => true, liveHeroSkins: () => live,
      onLiveHeroChange: fn => { notify = fn; return () => { notify = () => {}; }; },
    }, { reduceMotion: () => false });
    host.mount({ id: 'chars', kind: 'screen', render: () => {} });
    expect(root.classList.contains('d4-live-bg')).toBe(true);
    expect(root.classList.contains('d4-live-snake-hero')).toBe(false);   // static portrait visible while nothing is live
    live = ['ginger']; notify();
    expect(root.classList.contains('d4-live-ginger-hero')).toBe(true);
    expect(root.classList.contains('d4-live-snake-hero')).toBe(false);
    live = []; notify();
    expect(root.classList.contains('d4-live-ginger-hero')).toBe(false);
    host.dispose();
  });
```

`tests/game/snakeRigMeta.test.ts`:

```ts
  it('SKA-R13 SKA-R14 metaHero.load wakes the loop and requests the shared loader; setContext reaches MetaBgScene', () => {
    const request = vi.fn();
    const setHeroContext = vi.fn();
    const meta = { setHeroSlot: vi.fn(() => true), playHeroAnim: vi.fn(), isSnakeRigReady: () => true, setHeroContext };
    const wake = vi.fn();
    const game = {
      scene: { getScene: (k: string) => (k === META_BG_KEY ? meta : null), getScenes: () => [] },
      events: new Signals(),
      registry: { get: (k: string) => (k === SKIN_RIG_LOADER_KEY ? { request } : undefined) },
      loop: { wake },
    };
    const port = createPhaserPort(game as never);
    port.metaHero!.load!('ginger');
    expect(wake).toHaveBeenCalled();
    expect(request).toHaveBeenCalledWith('ginger');
    port.metaHero!.setContext!('reveal');
    expect(setHeroContext).toHaveBeenCalledWith('reveal');
  });
```

- [ ] **Step 2: Run to see it fail.** `npx vitest run tests/game/dom/uiHost.test.ts tests/game/snakeRigMeta.test.ts` - FAIL.

- [ ] **Step 3: Implement.**

`src/game/dom/uiBridge.ts` - `MetaHeroPort` gets:

```ts
  /** SKA-R13 / SKA-R14 make a skin's rig resident (load on demand); no-op without a live meta scene. */
  load?(skin: SkinId): void;
  /** SKA-R2 / SKA-R14 hero context: reveal around the Marble reveal, menu otherwise. */
  setContext?(context: 'menu' | 'reveal'): void;
```

`LoopHooks` gets:

```ts
  /** SKA-R13 skins whose DOM portrait a live rig replaces now (absent: every rigged skin while isSnakeRigReady, the pre-S2 rule). */
  liveHeroSkins?(): readonly string[];
  /** SKA-R13 subscribe to liveHeroSkins changes; returns unsubscribe. */
  onLiveHeroChange?(fn: () => void): () => void;
```

`src/game/dom/uiHost.ts` - inside `createUiHost`, before `applyScreenState`:

```ts
  // ANIM-CAT-R6 / SKA-R13 hide only the DOM portraits a live rig replaces right now (a static head shows until its rig is ready).
  const applyLiveHeroClasses = (liveRig: boolean): void => {
    const live = new Set<string>(liveRig ? hooks.liveHeroSkins?.() ?? RIGGED_SKINS : []);
    for (const skin of RIGGED_SKINS) root.classList.toggle(`d4-live-${skin}-hero`, live.has(skin));
  };
  const offLiveHero = hooks.onLiveHeroChange?.(() => {
    if (disposed || active?.spec.kind !== 'screen' || !root.classList.contains('d4-live-bg')) return;
    applyLiveHeroClasses(hooks.isSnakeRigReady?.() ?? false);
  });
```

In `applyScreenState(true)` replace `for (const cls of LIVE_HERO_CLASSES) root.classList.toggle(cls, liveRig);` with `applyLiveHeroClasses(liveRig);`. Keep `LIVE_HERO_CLASSES` for the `remove(...)` on exit. In `dispose()` (line ~140) add `offLiveHero?.();`.

`src/game/scenes/phaserPort.ts` - `metaHero` gets (import `SKIN_RIG_LOADER_KEY, type SkinRigLoader` from `../art/skinRigLoader`):

```ts
    load(skin: SkinId): void {
      wake(); // the loader needs ticks (uiHost may sleep the loop)
      (game.registry.get(SKIN_RIG_LOADER_KEY) as SkinRigLoader | undefined)?.request(skin); // SKA-R13 / SKA-R14
    },
    setContext(context: 'menu' | 'reveal'): void {
      metaBgOf()?.setHeroContext(context); // SKA-R2 / SKA-R14
    },
```

`src/game/main.ts` hooks - after `isSnakeRigReady`:

```ts
        // SKA-R13 per-skin live portraits from MetaBgScene, re-applied on every change.
        liveHeroSkins: () => (game.scene.getScene(META_BG_KEY) as MetaBgScene | null)?.liveHeroSkins?.() ?? [],
        onLiveHeroChange: fn => {
          game.events.on(META_HERO_LIVE_EVENT, fn);
          return () => { game.events.off(META_HERO_LIVE_EVENT, fn); };
        },
```

(import `META_HERO_LIVE_EVENT, type MetaBgScene` from `./scenes/MetaBgScene`.)

- [ ] **Step 4: Run.** `npx vitest run tests/game/dom/uiHost.test.ts tests/game/snakeRigMeta.test.ts tests/game/dom/metaSnakeHero.test.ts tests/game/bg/phaserPortMetaBg.test.ts` - PASS (the ANIM-SNAKE-R12 / ANIM-CAT-R6 / R7 tests use hooks without `liveHeroSkins`, so they keep the old rule).

- [ ] **Step 5: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/dom/uiBridge.ts src/game/dom/uiHost.ts src/game/scenes/phaserPort.ts src/game/main.ts tests/game/dom/uiHost.test.ts tests/game/snakeRigMeta.test.ts
git commit -m "feat(ui): hide only the hero portrait a live rig replaces; metaHero load and setContext (SKA-R13, R14)"
```

---

### Task 12: Characters loads only the focused skin; Marble loads the won skin at commit and reveals under `reveal` (SKA-R8, R13, R14)

**Files:**
- Modify: `src/game/dom/screens/charactersScreen.ts:72-78, 105-120, 223-231`
- Modify: `src/game/dom/screens/marbleScreen.ts:420-470 (openRevealFor, onClose), 524-536 (fire), 622-645 (cleanup)`
- Modify: `tests/game/dom/charactersScreen.test.ts`, `tests/game/dom/marbleScreen.test.ts`

**Interfaces:**
- Consumes: Task 11 `MetaHeroPort.load`, `setContext`; `bridge.balance?.skinAnim.load.previewDebounceMs`.

- [ ] **Step 1: Write the failing tests.**

`tests/game/dom/charactersScreen.test.ts` - give `mountChars` a second parameter merged into the bridge: `function mountChars(debug = false, extra: Partial<UiBridge> = {})` and `const bridge: UiBridge = { ...<existing fields>, ...extra };`. Then:

```ts
  it('SKA-R13 rapid taps load only the last focused skin, after previewDebounceMs with no further taps', () => {
    const balance = loadBalance();
    const load = vi.fn();
    const setSlot = vi.fn(() => false);
    const { root, clock, cleanup } = mountChars(false, { balance, metaHero: { setSlot, play: vi.fn(), isLive: () => true, load } });
    const wait = balance.skinAnim.load.previewDebounceMs;
    for (const id of ['ginger', 'pup', 'capy']) {
      root.querySelector<HTMLButtonElement>(`[data-qa="chars-token-${id}"]`)!.click();
      clock.advance(wait - 1);
    }
    expect(load).not.toHaveBeenCalled();
    expect(setSlot.mock.calls.at(-1)![0]).toMatchObject({ skin: 'capy' });   // the slot follows at once (static head until rigReady)
    clock.advance(1);
    expect(load.mock.calls).toEqual([['capy']]);
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });
```

`tests/game/dom/marbleScreen.test.ts` - in `mount`, add `const load = vi.fn(); const setContext = vi.fn();`, use `metaHero: { setSlot, play, isLive: () => true, load, setContext }`, and return `load, setContext`. Then:

```ts
  it('SKA-R14 SKA-R2 the won skin starts loading at shot commit; the reveal runs under context reveal and returns to menu', () => {
    const { root, session, clock, balance, load, setContext } = mount({ marbles: 1 });
    const real = session.shoot.bind(session);
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => {
      const r = real();
      return r.ok ? { ...r, reward: { kind: 'skin', skinId: 'ginger', rarity: 'common' } } : r;
    });
    q(root, 'marble-push')?.click();
    expect(load.mock.calls).toEqual([['ginger']]);   // outcome-first: before the flight lands
    expect(setContext).not.toHaveBeenCalled();
    clock.advance(LAND_MS);
    expect(setContext.mock.calls).toEqual([['reveal']]);
    tapEggOpen(root, clock, balance);
    closeReveal(root, clock, balance);
    expect(setContext.mock.calls.at(-1)).toEqual(['menu']);
  });
  it('SKA-R14 a coin result loads no rig and never enters the reveal context', () => {
    const { root, session, clock, load, setContext } = mount({ marbles: 1 });
    const real = session.shoot.bind(session);
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => {
      const r = real();
      return r.ok ? { ...r, reward: { kind: 'coins', amount: 10 } } : r;
    });
    q(root, 'marble-push')?.click();
    clock.advance(LAND_MS);
    expect(load).not.toHaveBeenCalled();
    expect(setContext).not.toHaveBeenCalled();
  });
```

(Check the coins reward shape against `OkShot['reward']` in `src/meta/marbleMachine.ts`; adjust the literal if the field is named differently.)

- [ ] **Step 2: Run to see it fail.** `npx vitest run tests/game/dom/charactersScreen.test.ts tests/game/dom/marbleScreen.test.ts` - FAIL.

- [ ] **Step 3: Implement.**

`charactersScreen.ts`, after `syncMetaHero`:

```ts
  // SKA-R13 load only the focused skin's rig, after previewDebounceMs with no further taps; the static head shows until rigReady.
  const loadDebounceMs = bridge.balance?.skinAnim.load.previewDebounceMs ?? 0;
  let loadTimer: number | null = null;
  const scheduleRigLoad = (id: SkinId): void => {
    if (loadTimer !== null) clock.clearTimeout(loadTimer);
    loadTimer = clock.setTimeout(() => { loadTimer = null; bridge.metaHero?.load?.(id); }, loadDebounceMs);
  };
```

In the tile click handler, right after `syncMetaHero();` add `scheduleRigLoad(id);`. In the returned cleanup, first line: `if (loadTimer !== null) clock.clearTimeout(loadTimer);`. (Use the exact `clock.setTimeout` / `clearTimeout` signatures of `src/game/dom/clock.ts`, as `marbleScreen.ts` does.)

`marbleScreen.ts`:
- In `fire()`, right after `if (!shot.ok) { deny(); return; }`:

```ts
    // SKA-R14 outcome-first: the won skin is known at commit, so its rig starts loading now (the static head stays if it is late).
    if (shot.reward.kind === 'skin') bridge.metaHero?.load?.(shot.reward.skinId);
```

- In `openRevealFor`, right before `reveal = openReveal({`: `bridge.metaHero?.setContext?.('reveal'); // SKA-R2 / SKA-R14 poke and denied ignored; no rig swap mid-reveal`.
- In `onClose`, first line: `bridge.metaHero?.setContext?.('menu');`.
- In the screen cleanup (returned function, line ~622), before `bridge.metaHero?.setSlot(null);`: `bridge.metaHero?.setContext?.('menu');`.
- SKA-R8: leave `marbleReveal.ts` unchanged (two one-shot `celebrate` calls `celebrateGapMs` apart; the second restarts, R5).

- [ ] **Step 4: Run.** `npx vitest run tests/game/dom/charactersScreen.test.ts tests/game/dom/marbleScreen.test.ts tests/game/dom/marbleReveal.test.ts tests/game/dom/metaSnakeHero.test.ts` - PASS.

- [ ] **Step 5: Commit.** `npm test`, `npm run typecheck`, then:

```bash
git add src/game/dom/screens/charactersScreen.ts src/game/dom/screens/marbleScreen.ts tests/game/dom/charactersScreen.test.ts tests/game/dom/marbleScreen.test.ts
git commit -m "feat(skins): Characters loads only the focused rig after a debounce; Marble loads the won rig at commit and reveals under context reveal (SKA-R8, R13, R14)"
```

---

### Task 13: Behaves as today + memory gate (headless proxy) + scope check

**Files:** none (verification; captures in git-ignored `tmp/qa/ska-s2/after/`).

- [ ] **Step 1: Full suite.** `npm test` then `npm run typecheck`. Both green. Test count = baseline + new tests (record both).
- [ ] **Step 2: Production build.** `npm run build` - success, no new warnings.
- [ ] **Step 3: Runtime clip names.** `npm run dev -- --port 5182 --strictPort`; in DevTools on `http://localhost:5182/?debug=1` (after Home shows): `__game.cache.custom.rigby2d.get('rig/snake').skeleton.animations.map(a => a.name)` must list the 6 base clips. If the shape differs (object keyed by name, or under `.data`), fix `rigClipNames` (Task 5) and its test before going on - otherwise fidgets would be silently off in S3.
- [ ] **Step 4: Frames vs. Task 0.** Repeat every Task 0 frame into `tmp/qa/ska-s2/after/`. Check: console clean; Home shows the equipped rig idle and pokes; in Characters a never-previewed skin shows its static portrait first, then the rig swaps in at idle within about `previewDebounceMs` + load time (never a blank slot, never two heads); poke / BUY celebrate as before; capy run: sparks, leaf trail, eat and dead head clips; death card `dead`; Marble Mystery skin win: mascot celebrates (twice for Rare), Equip inside the reveal keeps the static head until the reveal closes, then the won rig shows. Settings > Reduce Motion: static heads everywhere, no skin FX.
- [ ] **Step 5: Memory gate (headless proxy for spec section 9, "skin rig textures resident <= 3 atlas pages after browsing all skins in Characters").** With the dev server up:

```bash
node tools/qa/shot.mjs size:540,960 "go:http://localhost:5182/?debug=1" wait:5000 'eval:(async()=>{const g=__game;const sleep=ms=>new Promise(r=>setTimeout(r,ms));const b=g.registry.get("uiBridge");if(b)b.goCharacters();await sleep(1500);const ids=g.registry.get("balance").skins.list.filter(p=>p.rig).map(p=>p.id);for(const id of ids){document.querySelector(`[data-qa="chars-token-${id}"]`)?.click();await sleep(1500);}for(const id of [...ids].reverse()){document.querySelector(`[data-qa="chars-token-${id}"]`)?.click();await sleep(1500);}const pages=Object.keys(g.textures.list).filter(k=>ids.some(id=>k.startsWith(`rigby2d:rig/${id}:page:`)));const cached=ids.filter(id=>g.cache.custom.rigby2d.get(`rig/${id}`));return {pages:pages.length,cached,resident:g.registry.get("skinRigLoader").resident()};})()' shot:tmp/qa/ska-s2/after/memory-gate.png
```

Expected JSON: `pages <= 3`, `cached.length <= 3`, `resident` = the equipped skin first + the last 2 previewed. If `uiBridge` is not in the registry, open Characters from Home by clicking its Characters button first (find its `data-qa` with `grep -n "data-qa" src/game/dom/screens/homeScreen.ts`). Record the JSON in the verify report. Then repeat once with Chrome CPU throttle 6x (DevTools Performance panel) by hand and note any long task > 100 ms on a preview switch (proxy only; the Redmi 12 gate is the lead's).
- [ ] **Step 6: GitNexus scope check.** `node .gitnexus/run.cjs detect_changes --repo NOZVI-GAME-03` (or `mcp__gitnexus__detect_changes`), compare against the Blast radius table; one line for the verify report: "detect_changes: N symbols, all in plan" or the extras with a reason.
- [ ] **Step 7: Independent visual review** (spec section 9 DoD): hand `before/` and `after/` to the lead for a reviewer that did not write the code. Do not merge before it passes.

---

### Task 14: Docs, memory, hand-off

**Files:**
- Create: `docs/superpowers/plans/2026-12-14-ska-s2-rig-state.md` (this plan, copied from `animation-lab/qa/ska/s2/plan.md` unless the lead already committed it)
- Modify: `docs/specs/mechanics/MEC-011-skins.md`, `docs/CODEMAP.md`, `docs/DECISIONS.md`, `docs/README.md`, `CHANGELOG.md`, `docs/STATUS.md`

- [ ] **Step 1: MEC-011** (spec section 0: MEC-011 receives the rules when a slice is implemented). Add after section 2b a section `## 2c. Skin animation state, fallbacks and loading (SKA S2)` with one table row per SKA-R1..R14 (+ R12b), copying the rule text from the SKA spec 6.1-6.3 and listing code + tests:
  - R1, R6: `src/game/art/snakeRigModel.ts` (`FIDGET_CLIPS`, `animDurationMs`, `stepSnakeRig`), `tests/game/snakeRigModel.test.ts`.
  - R2-R5, R8: `src/game/art/snakeRigMachine.ts` (`requestSnakeRig`, `CLIP_PRIORITY`), `src/game/art/snakeRig.ts` (`play`, `reset`, `setContext`), `MetaBgScene.setHeroContext`, `marbleScreen.ts`; tests `snakeRigModel.test.ts`, `snakeRigFidget.test.ts`, `snakeRigMeta.test.ts`, `dom/marbleScreen.test.ts`. Note decision D2 (dead re-request restarts).
  - R7: `snakeRigMachine.ts` (`stepRigMachine`, `pickFidget`, `availableFidgets`), MetaBgScene hero only; per-skin `fidget1Ms` / `fidget2Ms`; decision D1 (count restarts on any started clip); `snakeRigFidget.test.ts`.
  - R9, R10: `src/game/art/skinAnimMode.ts`, `skinFxModel.ts` (`countScale`), `tests/game/skinAnimFallback.test.ts`.
  - R11-R14, R12b: `skinRigLoaderModel.ts`, `skinRigLoader.ts` (GL copy freed too, decision D4), `MetaBgScene` (overlays on rigReady; reveal snapshot D6), `uiHost` per-skin live classes (D5), `charactersScreen` debounce, `marbleScreen` commit load; tests `skinRigLoader.test.ts`, `snakeRigMeta.test.ts`, `dom/uiHost.test.ts`, `dom/charactersScreen.test.ts`, `dom/marbleScreen.test.ts`.
  - Section 3 (balance keys): add `` `skinAnim`: `{ fidget: { minIdleLoops: 2, maxIdleLoops: 4 }, load: { lruExtra: 2, previewDebounceMs: 150 }, fx: { maxBurst: 16, nonWebglCountScale: 0.5 }, eatPop: { ms: 220 } }`; per skin `ui.snakeRig.skins.<id>.fidget1Ms / fidget2Ms` (optional) ``.
  - Status line: add "SKA S2 implemented (`feat/ska-s2-rig-state`)".
- [ ] **Step 2: CODEMAP.**
  - Add rows: `` `src/game/art/snakeRigMachine.ts` `` (SKA-R1..R8 pure contexts, priority, request rules, menu fidget cadence; used by `SnakeRig`; tests `snakeRigModel.test.ts`, `snakeRigFidget.test.ts`); `` `src/game/art/skinRigLoader*.ts` `` (SKA-R11..R14 pure LRU `skinRigLoaderModel.ts` + Phaser adapter `skinRigLoader.ts` `SkinRigLoader` / `skinRigLoaderOf`, registry key `skinRigLoader`, frees Rigby2D cache, page textures and Rigby2D GL copies; tests `skinRigLoader.test.ts`); `` `src/game/art/skinAnimMode.ts` `` (SKA-R9/R10 fallback matrix; tests `skinAnimFallback.test.ts`).
  - `src/game/art/snakeRig*.ts` row (line 35): append "rigs load on demand through `SkinRigLoader` (equipped pinned + `skinAnim.load.lruExtra`; SKA-R11/R12); `SnakeRig.preloadProps` loads only the shared props".
  - `src/game/bg/` + `MetaBgScene` row (line 34): append "hero overlays created on `rigReady`, destroyed on eviction; `setHeroContext`, `liveHeroSkins` / `META_HERO_LIVE_EVENT` (SKA-R12b..R14)".
- [ ] **Step 3: DECISIONS** - append one entry dated the implementation day, topic "SKA S2 rig state and loading": decisions D1-D7 of this plan with their reasons; eviction uses the vendored Rigby2D internals (`renderer.rigby2d.deleteTexture`, `entry.textures`) because the renderer keeps its own GL copy of each page; `snakeRigMachine.ts` split from `snakeRigModel.ts` for file size (tests stay where spec section 9 puts them).
- [ ] **Step 4: docs/README.md** - add a row after SKIN-ANIM-S1-PLAN:

```
| SKIN-ANIM-S2-PLAN | `docs/superpowers/plans/2026-12-14-ska-s2-rig-state.md` | SKA S2 implementation plan: `balance.skinAnim`, fidget clips + shared rig machine (priority, sticky dead, contexts, menu fidgets), Reduce Motion x WebGL fallback matrix, on-demand LRU rig loader shared by MetaBgScene and GameScene, Characters debounce, Marble commit load (SKA-R1..R14) | Approved; implemented on `feat/ska-s2-rig-state` |
```

- [ ] **Step 5: CHANGELOG** under `## [Unreleased]` (top):

```
- feat(skins): SKA S2 - one rig state machine for every skin (priority, sticky dead, restart, menu / run / reveal contexts, menu-only fidgets with idle-loop cadence; inert until a rig has `fidget_*`), Reduce Motion x WebGL fallback matrix (non-WebGL skin FX scaled), and on-demand skin rigs: the equipped rig pinned + at most 2 others, eviction frees cache and GPU textures, Characters loads the focused rig after 150 ms, Marble loads the won rig at commit; `balance.skinAnim` (SKA-R1..R14).
```

- [ ] **Step 6: STATUS** (keep <= 60 lines): Skins item in "Now" -> "SKA S2 done on `feat/ska-s2-rig-state` (rig machine, fallbacks, on-demand loader), waiting for review / visual check / Redmi memory gate; next S3 (themed FX + batch 1 + capy `fidget_1`)". Add one "Last session summary" line.
- [ ] **Step 7: Final gate and commit.** `npm test` then `npm run typecheck` (both green), then:

```bash
git add docs/superpowers/plans/2026-12-14-ska-s2-rig-state.md docs/specs/mechanics/MEC-011-skins.md docs/CODEMAP.md docs/DECISIONS.md docs/README.md CHANGELOG.md docs/STATUS.md
git commit -m "docs(skins): MEC-011 gets SKA-R1..R14; CODEMAP, DECISIONS, README, CHANGELOG, STATUS for SKA S2"
```

- [ ] **Step 8: Hand-off.** Report to the lead: branch, commit list, test counts before / after, the `detect_changes` line, the memory-gate JSON, frame folders. The lead merges (`git checkout version/v0.4 && git merge --no-ff feat/ska-s2-rig-state`) after review and the Redmi 12 gate, then refreshes GitNexus in the background (`node .gitnexus/run.cjs analyze --index-only --workers 2`). Workers do not push or merge.

---

## Self-review

- Spec coverage: R1 (Tasks 2, 4, 5), R2 (Tasks 3, 5, 10, 12), R3 (Tasks 3, 5), R4 (Tasks 3, 4, 5, 10 `reset` on swap), R5 (Task 3), R6 (Task 2), R7 (Tasks 2, 4, 5, 10), R8 (Tasks 3, 12; `marbleReveal.ts` unchanged), R9 / R10 (Task 6), R11 (Tasks 7, 8, 9, 10), R12 (Tasks 7, 8, 9), R12b (Tasks 8, 10), R13 (Tasks 7, 10, 11, 12), R14 (Tasks 7, 10, 12), R16 runtime fallback (Tasks 4, 5, 7, 8), R17 clip names (Task 2). Section 7 block (Task 1). Section 9 test files: `snakeRigModel.test.ts`, `skinAnimFallback.test.ts`, `skinRigLoader.test.ts`, `tests/game/dom/` (Tasks 2-12); device gate proxy (Task 13). DoD: tests, typecheck, console, MEC-011, CODEMAP, CHANGELOG, visual review (Tasks 13-14).
- Names used across tasks, each defined once under "Produces": `FIDGET_CLIPS`, `FidgetClip`, `SnakeRigClip`, `isFidgetClip`, `idleLoops`, `CLIP_PRIORITY`, `SnakeRigContext`, `DEFAULT_RIG_CONTEXT`, `requestSnakeRig`, `FidgetCadence`, `FidgetState`, `rollFidgetTarget`, `createFidgetState`, `pickFidget`, `availableFidgets`, `SnakeRigMachine`, `SnakeRigMachineEnv`, `NO_RAND`, `createSnakeRigMachine`, `requestRigClip`, `stepRigMachine`, `resetRigMachine`, `SnakeRigOptions`, `rigClipNames`, `preloadProps`, `skinAnimMode`, `scaledCount`, `RigLru`, `RigLruStep`, `requestRig`, `pinRig`, `touchRig`, `rigLoaded`, `rigFailed`, `adoptRig`, `residentRigs`, `isRigReady`, `SkinRigLoader`, `skinRigLoaderOf`, `RigLoaderScene`, `freeRigbyGlTextures`, `SKIN_RIG_LOADER_KEY`, `onActiveSkinChange`, `META_HERO_LIVE_EVENT`, `setHeroContext`, `liveHeroSkins`, `MetaHeroPort.load` / `setContext`, `LoopHooks.liveHeroSkins` / `onLiveHeroChange`.

## Open questions / spec ambiguities (not resolved by guessing; the plan's choice is marked D1-D7)

1. **R7 counter on interruption (D1).** "After a random number of full idle loops ... then reset the counter" does not say what a poke / celebrate does to a partial count. Plan: any started clip restarts the count. Alternative: pause it.
2. **R4 vs R5 for `dead` (D2).** R4 "dead is sticky, only `reset()` leaves it"; R3/R5 "priority >= interrupts" and "same clip restarts". Plan: a second `dead` restarts `dead` (today's behaviour), everything else is dropped. Alternative: hold the last frame.
3. **Fidget durations (D3).** Section 7 puts clip durations in `ui.snakeRig.skins.<id>` but R7 / section 8.2 give no key names. Plan: `fidget1Ms` / `fidget2Ms`; a fidget without a duration never plays. Alternative: read the clip length from the skeleton JSON (no balance key).
4. **R11 memory (D4).** The vendored Rigby2D renderer uploads its own GL texture per atlas page (`renderer.rigby2d.createTexture`), separate from Phaser's. R11 names only the Phaser texture and the cache entry; freeing those alone would leak the Rigby2D copy. Plan frees both through vendored internals. Consequence: each resident rig costs about 2 x 4 MB GPU, so the "<= 3 atlas pages (~12 MB)" gate is really ~24 MB; the `game.textures` key count cannot see the Rigby2D copies. The Redmi gate should measure GPU memory, not only keys.
5. **R14 meaning (D6).** In the Marble the mascot is the equipped skin; the won skin appears as a DOM portrait in the reveal card. The won rig matters only after "Equip" inside the reveal. Plan: snapshot at reveal start, static head for any skin not ready then, swap when the reveal closes. Confirm this is the intended reading.
6. **uiHost live classes (D5).** The spec does not mention `uiHost`, but today it hides every rigged portrait whenever any rig is ready; with on-demand loading a preview of an unloaded skin would show nothing. Plan: hide only the portrait of the skin whose rig is shown. Side effect: the Characters halo (ANIM-CAT-R7) shows while a static head waits for its rig. Confirm.
7. **R10 gaps (D7).** R10 does not say whether the Epic marking animates and whether the unlock burst plays on non-WebGL. Plan: both on. No S2 consumer.
8. **Section 7 keys without an S2 consumer.** `fx.maxBurst` and `eatPop.ms` are added now (brief: the whole block), validated, first read in S4.
9. **Boot timing.** Boot no longer loads skin rigs (R12 "boot loads the equipped rig only"); the equipped rig loads in `MetaBgScene.preload`, which runs before its `create`, so Home should show the rig on its first live frame. If MetaBg is slow, Home shows the static head briefly. Confirm this is acceptable versus loading the equipped rig in Boot (Boot preload runs before the save is read, so it does not know the equipped skin today).
10. **Superseded tests.** `snakeRig.test.ts` "preload queues all 5 rigs" / "BootScene.preload queues all 5 rigged skins" (ANIM-CAT-R4) encode the old load-everything rule; the plan rewrites them under SKA-R12. The spec says it wins over older docs; confirm ANIM-CAT-R4 in its spec gets a "superseded by SKA-R12" note in Task 14 (not listed above; add if the lead agrees).
11. **GitNexus index defect.** Module-level exported functions resolve to wrong nodes although `status` says up-to-date; the lead should rebuild (possibly `--force`) and confirm before workers rely on `impact` for module functions.
12. **Test location.** Spec section 9 puts R2-R8 tests in `tests/game/snakeRigModel.test.ts`; the code lives in the new `snakeRigMachine.ts` (file size). The `SnakeRig` wrapper tests are in a new `tests/game/snakeRigFidget.test.ts`. Confirm.
