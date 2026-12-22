# Home logo rig + new Loading logo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Animated owner-approved logo on Home (intro / loop / tap) drawn by MetaBgScene in a 2:1 DOM slot with a static fallback, and the new logo (light WebP) on the Loading screen; old logo removed.

**Architecture:** pure playback + placement model in `src/game/art/logoRigModel.ts`; MetaBgScene owns the rig like the meta hero; a `metaLogo` bridge port; Home binds the slot; uiHost toggles the fallback image.

**Tech Stack:** TypeScript strict, Phaser 3 + vendored Rigby2D runtime (`src/game/vendor/rigby2d`), Vitest + happy-dom, Python Pillow for the one-off image script.

**Spec:** `docs/superpowers/specs/2026-12-21-home-logo-rig-design.md` (LOGO-R1..R10).

## Global Constraints
- Branch `feat/home-logo-rig` (checked out). Implementers do NOT commit; the lead commits after review.
- Never edit `public/rigs/logo/*` or `public/ui/logo/Logo.png` (byte-exact, `.gitattributes -text`).
- No dev server, screenshots or subagents in implementer tasks; the owner checks on the device, the lead measures in Chrome.
- GitNexus first for code lookups: `node D:/Working/ASOL/NOZVI/NOZVI-GAME-03/.gitnexus/run.cjs context <Symbol>`; never run analyze.
- Windows Vitest: `npx vitest run <path> --configLoader native --pool threads --maxWorkers 2`; focused tests while working; `npm run typecheck` + full `npm test` once at the end of each task (a `tests/core/fairness/fullTable.test.ts` timeout is a known load flake: re-run it alone).
- No magic numbers in TS (balance `ui.logoRig`, CSS tokens); requirement IDs in test names and at the main implementing code; English only in repo text; keep each file's line endings; use the Edit tool, never PowerShell Get-Content / Set-Content round trips.
- Lab sources to port from (read only): `D:/Working/ASOL/NOZVI/rigby-animal-kit/animation-lab/src/studies/logoRig/model.ts`, `study.ts`, `tests/logoRig.test.ts`, `qa/logo/spec.md`.

---

### Task 1: Derived WebP + Loading logo + Home slot fallback (LOGO-R1..R3)

**Files:** Create `tools/art/logoImage.py`, `public/ui/logo/logo.webp`; modify `src/game/scenes/BootScene.ts` (stage-1 load + layout if needed, see `src/game/ui/menuLayout.ts` `bootRects` / loading layout helpers), `src/game/dom/screens/homeScreen.ts` (`HOME_LOGO_URL`), the `.d4-home-logo` CSS (`src/game/dom/styles/mystic.css` ~338), delete `public/loading/logo.png`; docs `docs/CODEMAP.md` (Loading screen row, assets). Tests: `tests/game/dom/homeScreen.test.ts`, the Boot / loading tests (grep `loading-logo`, `LOADING_LOGO`, `bootRects` in tests/), a new asset test.

- [ ] Failing tests: `LOGO-R1 derived logo webp` (file exists, 720 px wide, 2:1 within 1 px, has alpha — read with a tiny WebP header parse or via `sharp`-free approach already used in tests for images: grep tests for `.webp` size checks; if none, check RIFF/VP8X header bytes for width/height); `LOGO-R2 Boot loads the new logo` (BootScene preload calls `load.image('loading-logo', 'ui/logo/logo.webp')`; grep proves no `loading/logo.png` reference remains in src / index.html / tests); `LOGO-R3 Home logo slot` (the img src is `/ui/logo/logo.webp`, alt unchanged, the slot element has the 2:1 class / CSS rule `aspect-ratio: 2 / 1`).
- [ ] Implement: script (`python tools/art/logoImage.py public/ui/logo/Logo.png public/ui/logo/logo.webp`, constant `LOGO_WEBP_W = 720`, LANCZOS, `quality=90, method=6`, header comment `# LOGO-R1 ...`), run it; Boot load path; if the logo block height in the boot layout was derived from the old 946x594 ratio, switch it to 2:1 and check the bar / labels below still fit at 360x640 and 540x1200 by reasoning on the layout numbers (report them); Home slot CSS `aspect-ratio: 2 / 1; width: <same as today>` with the img `width:100%; height:100%; object-fit: contain`; delete the old PNG; CODEMAP.
- [ ] Run focused tests, typecheck, full suite. Report to the path the lead gives.

### Task 2: Pure model + balance (LOGO-R6..R8 logic, LOGO-R4 placement maths)

**Files:** Create `src/game/art/logoRigModel.ts`, `tests/game/logoRigModel.test.ts`; modify `config/balance.json` (`ui.logoRig: { introS: 3.0, loopS: 4.0, tapS: 1.6, tapMixS: 0.2, unitsW: 887 }`), `src/core/balance.ts` (type + validation, positive numbers).

**Interfaces (produce):**
- `type LogoAnim = 'intro' | 'loop' | 'tap'`; `interface LogoTiming { introS; loopS; tapS; tapMixS }`; `interface LogoPlayback { anim: LogoAnim; time: number }`
- `startIntro(): LogoPlayback`; `startLoopStill(): LogoPlayback` (reduced motion: loop t = 0)
- `requestTap(s, reduced): LogoPlayback | null` (only from `loop`, never when reduced)
- `stepLogo(s, dt, timing, reduced): { state: LogoPlayback; switched: boolean }` (reduced: never advances)
- `logoPlacement(slot: {left,top,width,height} | null, canvas: {left,top,width,height} | null | undefined, camW: number, camH: number, unitsW: number): { visible: boolean; x: number; y: number; scale: number }` — slot centre mapped from CSS px to camera px (camW / canvas.width), scale = slot width in camera px / unitsW; invisible when slot or canvas missing / zero size.

- [ ] Port the lab tests that apply (intro handover at the exact end, loop wrap, tap ignored in intro / tap / reduced, tap -> loop t = 0 remainder) plus placement tests (offset canvas, scaled canvas, null slot) and balance validation tests — failing first.
- [ ] Implement; run focused tests, typecheck, full suite; report.

### Task 3: MetaBgScene logo overlay + bridge + Home binding (LOGO-R4, R5, R7..R10)

**Files:** modify `src/game/scenes/MetaBgScene.ts`, `src/game/dom/uiBridge.ts` (port type), the place that builds `metaHero` for the bridge (find with `node .gitnexus/run.cjs context MetaHeroPort` / grep `metaHero:` in src), `src/game/dom/screens/homeScreen.ts`, `src/game/dom/uiHost.ts` (fallback visibility on the live event, like the hero portrait), tests in `tests/game/` (MetaBgScene harness: grep `makeMetaBgHarness`), `tests/game/dom/homeScreen.test.ts`.

**Interfaces (consume):** Task 2 model + placement; Task 1 slot markup.
**Interfaces (produce):** `MetaLogoPort { setSlot(slot: { readRect(): DOMRect } | null): void; tap(): void }` on the bridge as `metaLogo?`; `META_LOGO_LIVE_EVENT`; `MetaBgScene.isLogoLive(): boolean`.

- [ ] Failing tests: Home mount binds the slot (`metaLogo.setSlot` called with a readRect) and unmount clears it (`setSlot(null)`); a click on the slot calls `metaLogo.tap()`; MetaBgScene (harness with a stub rig object): setLogoSlot starts `intro`, steps hand over to `loop`, `tapLogo` during loop plays `tap` with mix `tapMixS`, ignored during intro / tap / reduced, tap end -> loop t = 0, setLogoSlot(null) hides the rig and stops stepping, re-binding restarts at intro, live event fires on show / hide, reduced motion -> loop still frame, rig not loaded / non-WebGL -> not live; uiHost hides the static img only while live.
- [ ] Implement following the meta hero pattern (preload in `preload()`, create the rig object in `create()` after load, add it to `heroCam` only (ignored by the main camera), place it each `update` from `logoPlacement`, drive clips with the Rigby2D object's `play(anim, loop, mix)` API as in the lab `study.ts`; clips advance by the scene delta capped like the hero (`maxFrameDeltaMs`)). Load failure of the logo must not fail the background (separate error path: logo just stays not live).
- [ ] Run focused tests, typecheck, full suite; report.

### Task 4: Docs and handoff log (lead)
- [ ] CHANGELOG, CODEMAP (logoRigModel, MetaBgScene logo, tools/art/logoImage.py), DECISIONS (derived WebP, byte-exact sources, separate fail path), STATUS; port log line in `rigby-animal-kit/animation-lab/RIG-HANDOFF.md` (port section) as HANDOFF §5 asks.
- [ ] Final review (Opus) of the branch; one fix wave; merge `--no-ff` into `version/v0.5` after the owner checks on the device.

## Blast radius
- BootScene stage 1 (first paint of every launch): image key unchanged (`loading-logo`), only the path and possibly the logo block height.
- MetaBgScene: new preload + overlay object on `heroCam`; must not break the background or the meta hero (separate fail path, separate visibility).
- Home screen markup / CSS of the logo; `uiHost` live-event handling (hero portrait logic must stay as is).
