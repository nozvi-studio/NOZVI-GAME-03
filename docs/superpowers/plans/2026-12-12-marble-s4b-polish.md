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

## Owner art picks (2026-12-12, MM-R53)

Egg **A** (redrawn as `egg-A2-*`: hollow shell halves, clearer crack), halo **C** (`halo-C.png`, prismatic crown ring), rail **A** (`rail-A.png`, chrome with gold caps). Sources in `docs/design/marble-machine/v2/`.

---

## Part B - Board v2 (MM-R51)

### Task B1: Rails, denser pegs, metrics, launch table

**Files:**
- Copy: `docs/design/marble-machine/v2/rail-A.png` -> `public/marble/rail.png`; `MARBLE_ASSETS.rail`
- Modify: `src/game/marble/marbleLayout.ts` (`PEG_POSITIONS` v2, new `RAILS` = 2 mirrored arcs: centre, radius, start/end angle, thickness, plus the art placement rect), `src/game/marble/marbleSim.ts` (static rail bodies along each arc; `Hit.kind` gains `'rail'` with the rail index as `id`), `src/game/marble/replayModel.ts` (`hitContactPoint` handles `'rail'`: nearest point on the arc toward the marble; `hitsBetween` keeps rails), `src/game/dom/screens/marbleScreen.ts` (rail images placed from `RAILS`, the right one mirrored with `scaleX(-1)`; rail hits spark and play the peg tick), `src/game/dom/styles/marble.css` (rail layer between pegs and the frame)
- Regenerate: `src/game/marble/launchTable.ts`
- Tests: `tests/game/marbleSim.test.ts` (gaps, reachability, mirror symmetry, the new metrics), `tests/game/marbleReplay.test.ts` (rail contact point), `tests/game/dom/marbleScreen.test.ts` (rails rendered, mirrored), `tests/game/marbleLaunchTable.test.ts`

**Interfaces:**
- Produces: `RAILS: readonly { center: LayoutPoint; radius: number; startDeg: number; endDeg: number; thickness: number; art: LayoutRect; mirrored: boolean }[]`; `Hit.kind` `'peg' | 'bumper' | 'rail' | 'wall'`.

**Design (owner option C; grow step by step):** about 40-45 pegs in staggered rows, exactly mirrored about x = 498 (`BOARD_CENTER_X` area), keeping the two bumpers; two curved rails (arc ~60-80 degrees, opening downward like the art) placed off-centre, mirrored, where they break the direct swoop into the outer pockets. NOT a centre funnel. Size the rail art to the arc (cabinet px), physics thickness to match the drawn bar.

**Acceptance (measure the CURRENT board first, then the new one, same seeds):**
- gap rules (MM-R23): peg-peg >= 1.5 marble, bumper-peg >= 1.2, rail-peg >= 1.2, rail-wall >= 1.2, rail-bumper >= 1.2 marble (marble = 28 px);
- every slot reachable for 1000 seeds within the 200-try cap (report per-slot success / mean / p95 / max);
- median contacts (peg + rail + bumper) per accepted shot clearly above the current board (report both medians and per-slot medians);
- "direct swoop" = accepted shots into pocket 0 or 4 with fewer than 3 peg/rail/bumper contacts: report before / after; target near 0 after;
- 0 wall contacts in frames 1-3 (MM-R50 mouth unchanged);
- launch-seed table regenerated and its test passes.
Iterate the layout with overlay images (frame + pegs + rails + bumpers + a few trajectories), view them, and keep the overlay paths in the report.

- [ ] Steps: baseline metrics on the current board (test or script, numbers in the report) -> layout constants + failing geometry tests -> sim rail bodies + `'rail'` hits -> DOM rails -> tune to the acceptance -> regenerate table -> tests green -> report.

### Task B2 (lead): visual check + bench + docs

- [ ] Staggered captures of a few shots, bench `--table` at 6x (MM-R47), PLAYTEST, spec MM-R23 board numbers, CHANGELOG, CODEMAP; commit.

---

## Part C - Egg reveal (MM-R52)

### Task C1: Egg reveal sequence

**Files:**
- Copy: `egg-A2-whole.png`, `egg-A2-cracked.png`, `egg-A2-top.png`, `egg-A2-bottom.png`, `halo-C.png` from `docs/design/marble-machine/v2/` -> `public/marble/egg-whole.png`, `egg-cracked.png`, `egg-top.png`, `egg-bottom.png`, `halo.png`; `MARBLE_ASSETS` keys `eggWhole`, `eggCracked`, `eggTop`, `eggBottom`, `halo`; remove the now unused `capsuleClosed` / `capsuleOpen` keys and files (the Mystery pocket icon `capsule.png` stays).
- Modify: `src/game/dom/screens/marbleReveal.ts`, `src/game/dom/styles/marble.css`, `config/balance.json` + `src/core/balance.ts` (`ui.marble.revealSplitMs`, `haloSpinMs`), tests `tests/game/dom/marbleReveal.test.ts`, `tests/game/dom/marbleScreen.test.ts`, `tests/core/marbleBalance.test.ts`.

**Behaviour (MM-R52):** frosted modal (unchanged); the whole egg appears and wobbles (`revealWobbleMs`), swaps to the cracked frame for the last part of the wobble, then splits: the top half flies up and tilts, the bottom half drops and tilts, both fade (`revealSplitMs`), and they are removed. At the split: `onPop` (fanfare / celebrate, unchanged), the skin portrait pops in (scale overshoot) large in the centre with the halo behind it rotating slowly forever (`haloSpinMs` per turn, CSS animation, transform only), and below it the name, rarity chip, OWNED / converted line for duplicates and the same two buttons (Equip / Nice! - unchanged classes and behaviour). The egg is gone after the split. Reduce Motion: no wobble / crack / split, portrait + static halo + card at once, `onPop` once. Keep: close-once, Escape ignored until the card shows, Tab trap, `snapOpen` (jump to the final state, no cues), dispose clears every timer, `[hidden]` rules for every element toggled with `hidden`, the full-screen scoped selector, short-screen fit (360x640 .. 540x1200, no scrollbars). New `data-qa`: `marble-reveal-egg`, `marble-reveal-egg-top`, `marble-reveal-egg-bottom`, `marble-reveal-halo`; the old `marble-reveal-capsule` goes.

- [ ] Steps: assets + config + failing tests (sequence timing, halo present and spinning class, reduced path, snapOpen, dispose, duplicate) -> implement -> CSS -> tests green -> report.

### Task C2 (lead): visual QA + owner

- [ ] agy visual QA of the whole S4b (gate exit motion, board v2 shots, egg reveal new + duplicate at 360x640 / 540x960 / 540x1200, Reduce Motion), fixes, owner look, merge.
