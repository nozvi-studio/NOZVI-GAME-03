# Lab rigs port: pickups, ice, mud, coconut (design)

- Status: **Approved** (owner 2026-12-03: direction "port like rock/fence, batched for FPS"; Q1 drop the ripeness arc; Q2 coconut with S4). v2 folds in two independent reviews (Codex gpt-6.2-sol, agy gemini-4-neon-medium; decision record in §11).
- Source: `rigby-animal-kit/animation-lab` (`RIG-HANDOFF.md`, `docs/character-states/{pickups,mud,ice,coconut}.md`, studies `src/studies/{pickupsRig,mudRig,iceRig,coconutRig}/{model,study}.ts`).
- Rigs (lab json sha256 prefix, 2026-12-03): `mango` `351e13de3640`, `golden` `fc2aebc9b3d2`, `orb` `e596c29806f3`, `mud` `c65958e4ce85`, `ice` `8a2f08ee35b4`, `coconut` `5e6a8f4fe1c0`, `coconut_lane` `5fbe4a52bc31`. The owner asked on 2026-12-03 to port ice and coconut (lab status "awaiting approval"); that request is the sign-off for these exact exports, recorded in RIG-HANDOFF when each slice ships.
- Parked meanwhile: P4b marble machine (MEC-009/010).

## 1. Goal

Replace the procedural art of the mango, golden mango, Mango Rain mangoes, energy orbs, ice tiles and mud tiles (and later rolling coconuts) with the lab's Rigby2D rigs, **without an FPS regression on the Redmi 12** (PERF-RIG-R1..R4 won 18 → 32-40 fps). Gameplay rules do not change.

## 2. Approach (chosen)

Same pipeline as rock/fence: **pure pose models** (no Phaser) compute, per frame, indexed tracks, times, mix, alpha and slot masks from the sim snapshot plus render-side edge memory; a **Phaser pool layer** applies poses to **detached skeletons** (`timeScale = 0`); a **`RigBatch` Extern** per depth layer draws them. Rejected: one Phaser Spine object per item (the old FPS drop); baked spritesheets (lose the layered urgent/wind/ripple tracks).

**Clock.** All tracks sample **sim seconds** (`snapshot.timeMs`): they freeze on pause, countdown and game over, and run at normal speed under Slow-mo (Slow-mo only slows the snake tick; item, tile and orb timers keep running, so their clips must too). The lab's "real-time" for `urgent` means a fixed frequency independent of item life, which sim seconds give. Post-death clips (none in this spec) would use the real clock like ANIM-HAZ-RIG-R8.

## 3. Shared layer (RIG-BOARD)

- **R1 Pose contract.** `src/game/art/boardRigModel.ts` (pure) returns `BoardRigPose { kind, key, x, y, alpha, rotation?, mask?, passes, tracks }` with `tracks: { track: number; anim: string; loop: boolean; timeSec: number; alpha: number; mixFrom?: { anim: string; timeSec: number }; mixSec?: number; mixDurSec?: number }[]`. Track indices are explicit (pickups and ice use 0, 2, 3).
- **R2 Applying a pose.** `src/game/art/boardRig.ts` `BoardRigLayer`: for each listed track it sets the animation only when it changes (`setAnimation(skeleton, track, anim, loop, mixDur)`), then writes `time = timeSec`, `alpha`, and for a mix writes the outgoing entry's time and `mixTime = mixSec`; once `mixSec >= mixDurSec` it drops `previous`. Tracks not listed are cleared. Timeline events are not dispatched (manual sampling). A pooled skeleton is fully reset (tracks, mask, rotation, alpha) when reused. **`setSkin` is never called**: the runtime shares one skeleton definition per key, so a skin change would leak to every cell.
- **R3 Slot masks.** Variants and passes are chosen by a per-instance slot mask applied to the pose after `state.apply` (hide = attachment `null`), the same technique as `applyFence`. The mask is a precomputed index list per (kind, variant), built once per key.
- **R4 Batches and anchors.** Three batches inserted into the board container: **ground** right after `layers.ground` (ice, mud; coconut lane later); **items** right after `layers.skills` (mango, golden, rain mangoes, orbs; above the procedural rotten rocks in `layers.mango`, below the snake); **movers** right after **items** (coconut, later). The rock/fence hazard batch keeps its place. `drawRigBatch` sorts by `(pass, y, x)` (rock/fence pass 0 → unchanged order) and, inside equal rows, groups by atlas to avoid texture flushes when cells do not overlap.
- **R5 Mud passes.** A mud cell is **one** skeleton drawn twice by the batch: pass 0 draws only the `under` slots, pass 1 only the `top` slots, using `drawSkeleton`'s `skip` filter. One `state.apply` per cell; all unders of the batch draw before any top.
- **R6 Cell units.** Scale = cell px / `cellUnits` per kind: `148` for `ice` and `mud`, `200` for `mango`, `golden`, `orb`, `coconut`, `coconut_lane` (lab `CELL_UNITS`). Origin is the cell centre for all seven rigs.
- **R7 Budget and fallback.** `balance.ui.boardRig.maxLive` per batch. Admission is by priority (expire ghosts and appear > urgent > warn/active > idle), ties row-major. Excess idle poses are **frozen** at their last pose (as `allocateLive`), never half-drawn. Procedural drawing is suppressed **only for keys actually drawn by a rig**; `rottenRocks`, `snipWall`, NPC, bird, gates, spikes, bombs and shrink keep their procedural drawing untouched. `maxLive` caps the skeletons drawn per batch; `maxApply` caps `state.apply` calls per frame (settled idle poses beyond it stay frozen).
- **R8 Fallback modes.** Reduce Motion, non-WebGL, or a kind whose rig did not load → that kind uses its current procedural drawing (existing behaviour, including the orb/rain blink). Toggling Reduce Motion mid-run (`recolor`) switches at once, clears ghosts and edge memory, and never replays appear/landing clips for items already on the board.
- **R9 Lifecycle.** `reset()` on `startRun` (new run and checkpoint restart); `destroy()` on scene `SHUTDOWN`; on `boardResized` all remembered cell keys (ghosts, activation edges, ripple, gust) shift by the event offset in event order, the same way `effects` and `skinFx` shift in `onGrid`.
- **R10 Preload per slice.** Boot/Game preload queue only the rigs of shipped slices (files copied unchanged from the lab into `public/rigs/<id>/`).
- **R11 Tuning.** New keys in `src/core/balance.ts` (type and validator) and `config/balance.json`: `ui.boardRig { maxLive, cellUnits }`, `ui.pickupRig`, `ui.tileRig`, `ui.coconutRig`. Durations and thresholds come from the lab `model.ts` constants (the lab "Copy JSON" only exports slider values).
- **R12 Debug.** The debug FPS readout adds board-rig live and fallback counts. Fallback = poses dropped by the `maxLive` budget (clarified 2026-12-06); kinds that are not loaded or run procedurally (R8) are not counted.

## 4. Pickups (ANIM-PICKUP) — lab variant approved 2026-11-30 "no beads, keep end-of-life shiver"

- **R1 Kinds and timers.** Mango → `mango` (age = `MangoView.ageMs`, life `totalMs`); golden → `golden`; Mango Rain mangoes → `mango` (life `skills.mangoRain.mangoLifeMs`, age = life − `leftMs`); orbs → `orb` (life `energy.orbLifeMs`). Keys: the regular mango by spawn generation (new key per `mangoSpawned`), orbs and rain mangoes by cell plus spawn generation.
- **R2 Tracks.** Track 0: `appear` (0.40 s) then `idle` loop (2.4 s mango/golden, 2.0 s orb). Track 1 `countdown` is never used. A rigged spawn replaces the procedural grow for that item; the spawn/golden juice in `GameScene` stays.
- **R3 Urgency.** One urgency clock per item, anchored at the sim time it crossed 30 % life: track 2 `urgent` (0.60 s loop, time = seconds since the anchor) with alpha ramp-in 0.15 s; orb adds track 3 `urgent_blink` from 25 %, same clock, own ramp-in start.
- **R4 Removal matrix (event-driven, in event order).** `rotted` → expire ghost (own key `ghost:<live key>`, so a pickup respawned on that cell keeps its live rig; removed 0.05 s after the clip ends, holding its empty last frame): track 0 `expire` (0.45 s) mixed from idle over 0.20 s, tracks 2/3 ramp out over 0.12 s from their current weight and phase. `orbExpired`, `rainMangoExpired` → same expire ghost. `ate`, `orbEaten`, rain eaten, `mangoStolen`, `mangoDisplaced`, run win, terrain eviction → removed at once, no ghost. If `rotted.leftRock` is true the rotten rock (procedural, unchanged) is drawn from its first solid frame; the ghost plays above it and does not hide it.
- **R5 Eat art.** The lab's eat burst (sheet column 3) is out of scope; the current eat juice stays.
- **R6 Rot cue (owner 2026-12-03, Q1).** On the rig path the procedural ripeness arc is **not drawn**: the rig's `urgent` shiver in the last 30 % is the rot cue (matches the approved "no beads" lab look). The fallback path (RIG-BOARD-R8) keeps today's arc, since it has no shiver.

## 5. Ground tiles (ANIM-TILE)

- **R1 Identity.** A tile cell's render key is `(family, x, y)`, never the snapshot `id` (blueprint ids are array positions and shift when another terrain cell is removed).
- **R2 Activation edges.** The layer remembers, per cell, the sim time `on` became true. Warn (patch `warn`, or blueprint warn) → `warn` loop, also while its timer sits at zero. A cell whose `on` turns true → `freeze` (ice) / `spread` (mud), 0.60 s, mixed into `idle`. A cell already `on` when first observed (run start, restart, Reduce Motion off) starts directly in `idle`. A cell with `state === 'active' && !on` stays hidden as today. `fade` → `crumble`; the game's fade window (`hazard.crumbleMs` 0.45 s) controls removal (mud's crumble is authored to 0.4667 s; the last frame is cut). A cell that never activated fades from `warn` alpha.
- **R3 Variants.** Chosen by a deterministic hash of `(x, y)` (no sim RNG): ice `deco_a/b/c`; mud `bubbles_a/b/c`. Idle phase offset per cell also from the `(x, y)` hash (ice step 0.73 s, mud 0.67 s, as in the lab).
- **R4 Mud patches.** Adjacent (4-connected) mud cells form one visual patch, random or blueprint. `gloss` only on the patch's row-major first cell; at most 2 edge drops per patch, on open edges, not next to a concave corner, more than 1.25 cells apart (lab rule).
- **R5 Mud ripple.** When the head enters an active mud cell, track 1 `ripple` (0.40 s) plays on that cell.
- **R6 Ice wind.** While `headTile === 'ice'`, the contiguous active ice cells from the head forward along `snapshot.dir` (stop at the first non-ice cell) play track 2 `wind_<dir>` with `localT = ((t − laneCoord × 0.20) mod 0.60 + 0.60) mod 0.60`, `laneCoord` the signed board coordinate along the direction (`x`, `−x`, `y`, `−y`); ramp-in 0.12 s with 0.035 s stagger per cell forward; cells behind the head ramp out 0.15 s; all ramp out 0.15 s when the head leaves ice, keeping their direction and phase. On the rig path the wind **replaces** the procedural ice arrow (the owner asked for the wind signal in the lab); the arrow stays in fallback.
- **R7 Ice gust.** When a turn is **accepted** by the session while `headTile === 'ice'` and it is a real turn (`isTurn(snapshot.dir, dx, dy)`), the head cell plays track 3 `wind_gust_<snapshot.dir>` (0.30 s); a new gust restarts the clip. No core change.

## 6. Coconut (ANIM-COCO) — deferred to S4 (owner 2026-12-03, Q2)

**Deferred to S4**, which first places coconuts on the board. Today nothing can show them (director off, no blueprint kind), and the core removes a blocked ball without a terminal cue, so a correct `shatter` needs a new core event (roll id, direction, impact cell, time). When S4 starts, this section is rewritten with: lane `coconut_lane` rotated per direction, `warn` with `localT = ((t − k × 0.50/N) mod 0.50 + 0.50) mod 0.50`, `warn_end` when the ball enters the cell; ball `enter_<dir>` → `roll_<dir>` with new visual-only interpolation `path index + t / cellMs` clamped at the ends; `shatter_<dir>` from the new core event; `bonk_<dir>` from `shieldBroke` with family `coconut`; lethal head hit holds the ball on its cell under the death sequence.

## 7. Owner decisions (2026-12-03)

- **Q1 Mango rot cue:** drop the ripeness arc on the rig path (lead had recommended keeping it; owner chose the lab look). ANIM-PICKUP-R6.
- **Q2 Coconut:** port together with S4. §6.

## 8. Verification

- **Unit tests** (pure models, IDs in names): track index/loop/mix/ramp math; urgency anchor; removal matrix per event; tile activation edges incl. first observation and zero-timer warn; `(x, y)` hash variants and phases; mud patch grouping, gloss and drop placement; wind `laneCoord` phase continuity across a snake step; gust only on accepted real turns; budget admission, ties, freezing, per-key fallback suppression; `boardResized` shift; `drawRigBatch` `(pass, y, x)` order and mud two-pass skip.
- **Runtime checks** (headless Chrome, no console errors): pooled reuse leaves no mask/track residue; mask on one cell does not affect another of the same kind.
- **agy QA** at 360×640: pickups appear/urgent/expire/eat paths; ice and mud warn → landing → idle → crumble; Reduce Motion toggle mid-run; restart with ghosts pending; a same-size and a resizing biome change.
- **Device gate (Redmi 12, adb + CDP), per slice, before merge.** Matched captures of the same scene, settings and duration, baseline (current `version/v0.4`) vs candidate, 60 s each: frame-time p50/p95, actual fps, board-rig live and fallback counts. Pass: candidate p95 frame time ≤ baseline p95 × 1.10 **and** zero fallbacks in the normal scenes. Scenes: slice 1 — L15 (biome 3 full: 24 rock/fence + mango + orbs) and L16 with Mango Rain; slice 2 — L15 with its 15 ice cells live, plus a debug fixture adding two 5-cell mud patches. Lowering `maxLive` or adding a pose cache (S6) only with a measured bottleneck and a new capture.
- **Before slice 1's API is final:** a throwaway Redmi probe (not merged) draws 15 ice + 10 mud skeletons in idle with masks on top of the L15 board, to confirm the shared contract and tile cost before pickups lock the API.
- **Sync:** after each slice the lab `python -I tools/rig_sync_status.py` shows `SYNCED` for that slice's json, atlas and png; update RIG-HANDOFF §2/§3/§5.

## 9. Delivery

1. **Slice 1:** RIG-BOARD-R1..R12 + ANIM-PICKUP (after the probe in §8).
2. **Slice 2:** ANIM-TILE (ice + mud).
3. **Slice 3 (with S4):** ANIM-COCO.
Each slice: own plan, task branch from `version/v0.4`, device gate, owner device check, `--no-ff` merge.

## 10. Blast radius (GitNexus; refined by `impact` in each plan)

`art/rigBatch.ts` `drawRigBatch` (1 direct consumer: `HazardRigLayer` via the batch Extern); `GameScene` (layer anchors, `draw`, `handleEvents` removal matrix, turn input for gust, `recolor`, `onGrid`, `startRun`, `SHUTDOWN`, FPS readout); `render/mango.ts` and `render/skills.ts` (per-key suppression; rotten rocks and snip wall untouched); `render/tiles.ts` (per-key suppression, ice arrow on fallback only); Boot/Game preload; `src/core/balance.ts` + `config/balance.json` (`ui.boardRig`, `ui.pickupRig`, `ui.tileRig`); new `art/boardRig.ts`, `art/boardRigModel.ts`, `art/pickupRigModel.ts`, `art/tileRigModel.ts` and tests. No core rule change in slices 1-2.

## 11. Decision record (spec review, 2026-12-03)

- **Question:** is the v1 design implementable and safe for FPS?
- **Inputs:** two independent read-only reviews (Codex 23 findings, agy 20), each verified by the lead against the code before adoption.
- **Adopted:** indexed tracks with loop and manual mix (both); slot masks instead of `setSkin` (both, confirmed: one shared skeleton per key); stable `(family, x, y)` keys and render-side activation edges (both, confirmed: blueprint `id = -(index+1)`); sim-second clock with Slow-mo stated correctly (both, confirmed in `GameScene.update`); per-kind cell units 148/200 (agy, confirmed in lab studies); one mud skeleton drawn in two passes with `skip` (agy, confirmed in the runtime); exact layer anchors (both); event-driven removal matrix (both); lifecycle rules (both); per-key fallback and atomic admission (both); matched baseline/candidate device gate with a regression tolerance (Codex); per-slice preload and real tuning sources (both); a tile probe before the API locks (Codex).
- **Escalated to owner:** Q1 ripeness arc (owner: drop it), Q2 coconut timing (owner: with S4).
- **Not adopted:** none rejected outright; the S6 pose cache stays out unless the device gate shows a bottleneck.
- **Open risks:** ice idle CPU at 15+ cells on the Redmi 12 (the probe measures it); texture flush cost when ice and mud interleave.
