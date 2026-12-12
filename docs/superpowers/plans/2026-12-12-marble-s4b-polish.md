# Marble machine S4b - star gate exit, board v2, egg reveal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The marble leaves the lane behind the star and appears at the star's left edge (MM-R50); the board gets denser pegs and two curved rails so bounces are less predictable (MM-R51); the Mystery reveal becomes an egg that cracks open to the skin with a rotating halo (MM-R52), using agy art the owner picks (MM-R53).

**Architecture:** Part A (this file, now) needs no new art: the star is cut from `frame.png` into a layer above the lane marble; the lane tail and the physics mouth move under the star's left edge. Parts B (board v2) and C (egg reveal) are planned after the owner picks the agy art; they are appended to this file then.

**Tech Stack:** TypeScript strict, DOM screen, Matter via `marbleSim.ts`, Vitest + happy-dom, Pillow for one-off art cuts (Python, offline, not shipped).

**Spec:** `docs/superpowers/specs/2026-12-10-marble-machine-design.md` §6 S4b (MM-R50..R53) plus MM-R22, R23, R46, R47.

## Global Constraints

- All repository text in English. Requirement IDs (`MM-Rxx`) in every new test name and a one-line comment at each main implementing function.
- No magic numbers: geometry in `src/game/marble/marbleLayout.ts`, timings in `config/balance.json` `ui.marble`.
- `replayModel.ts` and `marbleView.ts` stay pure. DOM screens never import Phaser.
- Keep each file's existing line endings (Edit tool; never a PowerShell read/write round trip).
- Windows Vitest: `npx vitest run --configLoader native --pool threads --maxWorkers 2 <path>`; while working only touched tests; the lead runs the full suite + typecheck before each commit. The machine is low on RAM: one heavy process at a time.
- Implementers do not commit (the lead commits after the full suite). Do not touch `tests/qa/`. Chrome / dev server only when the task says so.
- Worktree `D:\Working\ASOL\NOZVI\NOZVI-GAME-03\.claude\worktrees\marble-s2`, branch `feat/marble-s4b`.

## Blast radius (GitNexus 2026-12-12)

- `GATE_MOUTH`, `LAUNCH_RANGE`, `LANE_CENTRELINE`, `LANE_HIDDEN_FROM` (marbleLayout.ts): read by `marbleSim.ts` (launch), `replayModel.ts` via the screen's `geo`, tests (`marbleSim`, `marbleReplay`, `marbleScreen`, `marbleLaunchTable`), `tools/marble-preview`. Every trajectory changes -> reachability re-measure, launch table regenerated (risk HIGH for behaviour, LOW for API).
- `MARBLE_ASSETS`: additive `star` key; `tests/game/marbleAssets.test.ts` checks files exist.
- `marbleScreen` layer stack: one new image layer above the lane marble.

---

## Part A - Star gate exit (MM-R50)

### Task A1: Star layer cut from the frame

**Files:**
- Create: `tools/marble-preview/cutStar.py` (one-off, documented in its header; Pillow), output `public/marble/star.png`
- Modify: `src/game/marble/marbleAssets.ts` (`star: 'star.png'`), `src/game/marble/marbleLayout.ts` (`STAR_LAYER: LayoutRect` = the crop rectangle in canvas px, plus `STAR_SHAPE` polygon used for the mask, documented)
- Modify: `src/game/dom/screens/marbleScreen.ts` (append the star image after the lane marble so it draws above it; `place(...)` with `STAR_LAYER`), `src/game/dom/styles/marble.css` (z-index above the lane marble, below the coin burst / reveal; update the layer-stack comment)
- Test: `tests/game/marbleAssets.test.ts` (unchanged, must pass), `tests/game/dom/marbleScreen.test.ts` (star layer exists, placed at `STAR_LAYER`, after the ball in DOM order / higher z)

**Approach:** crop `frame.png` to a rectangle around the star and keep only the pixels inside a 5-point star polygon fitted to the painted star (plus a small outline margin), alpha 0 elsewhere. Because the crop is pixel-identical to the frame underneath, any rim pixels inside the mask are invisible duplicates; the mask must NOT include the rim area just left of the star where the marble has to be visible when it exits (MM-R50). Fit the polygon iteratively: render an overlay of the polygon on the frame crop (Pillow, scratch file), view it (Read tool), adjust. Report the final polygon and a before/after overlay image path.

- [ ] Steps: write the cut script -> produce `star.png` -> overlay check image -> layout constants -> screen layer + CSS -> tests -> report.

### Task A2: Lane tail behind the star and the new physics mouth

**Files:**
- Modify: `src/game/marble/marbleLayout.ts` (`LANE_CENTRELINE` tail after the painted lane top, `LANE_HIDDEN_FROM`, `GATE_MOUTH`, `LAUNCH_RANGE`), `src/game/marble/replayModel.ts` only if the layer rule must change (see below)
- Modify tests: `tests/game/marbleSim.test.ts` (mouth / angle expectations read the constants; notch-lip test becomes "no wall contact in the first 3 frames" for the new mouth), `tests/game/marbleReplay.test.ts`, `tests/game/dom/marbleScreen.test.ts` (any hard-coded mouth `725, 355`)
- Regenerate: `src/game/marble/launchTable.ts` via `tools/marble-preview/launchTableGen.test.ts` (`MARBLE_TABLE_WRITE=1`)

**Behaviour (MM-R50):** after the painted lane top (around index 33-34), the tail runs up-left BEHIND the star (covered by the Task A1 star layer, the marble stays ABOVE the frame layer the whole time), comes out at the star's left edge, and drops a short way over the gold rim to the new physics mouth just inside the window outline (the window polygon already reaches up into the notch under the star's lower-left: vertices around (690,308)-(698,316)). From the mouth on, the simulated board phase runs as today (marble below the frame until the pocket line). Replace the old "hidden from" switch so the lane marble is never drawn below the frame before the mouth (the star layer does the hiding); keep `ReplayFrame.visible` true. Launch angle range: re-derive for the new mouth so the marble falls into the board leftwards / down-left without touching a wall in the first 3 frames; speed range may need tuning.

**Acceptance:**
- every slot reachable for 1000 seeds (`MARBLE_SIM_SEEDS=1000`) within the 200-try cap; report per-slot success / mean / p95 / max tries before and after;
- 0 accepted shots with a wall contact in frames 1-3;
- the regenerated table passes `tests/game/marbleLaunchTable.test.ts`;
- a lead-run visual check (Task A3) shows the marble disappearing behind the star's right side and appearing at its left edge.

- [ ] Steps: draw the candidate tail + mouth on a frame overlay image and view it -> update constants -> failing tests -> tune launch range -> re-measure -> regenerate table -> tests green -> report with overlay image paths and numbers.

### Task A3 (lead): visual check + bench

- [ ] Dev server + `tools/qa/shot.mjs` frames around the gate (every ~60 ms) at 540x960; confirm MM-R50 visually.
- [ ] `tools/qa/marble-sim-bench.mjs --table` at 6x: MM-R47 rule still passes.
- [ ] Docs: spec MM-R22/R23 numbers, PLAYTEST entry, CHANGELOG, CODEMAP (`cutStar.py`), commit.

---

## Part B - Board v2 (MM-R51) and Part C - Egg reveal (MM-R52)

To be planned after the owner picks the agy art options (MM-R53, `docs/design/marble-machine/v2/`).
