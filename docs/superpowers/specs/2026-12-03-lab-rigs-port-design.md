# Lab rigs port: pickups, ice, mud, coconut (design)

- Status: **Draft — awaiting owner review** (direction approved in chat 2026-12-03: port like rock/fence, batched for FPS).
- Source: `rigby-animal-kit/animation-lab` (`RIG-HANDOFF.md`, `docs/character-states/{pickups,mud,ice,coconut}.md`, studies `src/studies/{pickupsRig,mudRig,iceRig,coconutRig}/`).
- Rigs: `mango` `351e13de3640`, `golden` `fc2aebc9b3d2`, `orb` `e596c29806f3`, `mud` `c65958e4ce85`, `ice` `8a2f08ee35b4`, `coconut` `5e6a8f4fe1c0`, `coconut_lane` `5fbe4a52bc31` (lab json sha256 prefixes, 2026-12-03). Ice and coconut were "awaiting approval" in the lab; the owner's request to port them is the approval.
- Parked meanwhile: P4b marble machine (MEC-009/010).

## 1. Goal

Replace the procedural art of the mango, golden mango, Mango Rain mangoes, energy orbs, ice tiles, mud tiles and rolling coconuts (with their lane warning) with the lab's Rigby2D rigs, **without losing the FPS won by PERF-RIG-R1..R4** (Redmi 12). Gameplay rules do not change.

## 2. Approach (chosen)

Same pipeline as rock/fence (ANIM-HAZ-RIG, PERF-RIG): **pure pose models** (no Phaser) decide anim, track times, alpha, skin per cell from the sim snapshot; a **Phaser pool layer** applies poses to **detached skeletons** (`timeScale = 0`, sim-time driven, so pause and Slow-mo hold); every skeleton is drawn by a **`RigBatch` Extern** (one batch per depth layer). Rejected: one Phaser Spine object per item (one draw call each, the cause of the old FPS drop); baked spritesheets (lose the multi-track urgent/wind/ripple layers).

## 3. Rules

### Shared (RIG-BOARD)
- **RIG-BOARD-R1 Generic layer.** New `src/game/art/boardRig.ts` `BoardRigLayer` + pure `boardRigModel.ts`: a pose is `{ kind, key, x, y, pass, alpha, rotation?, skin?, tracks: { anim, timeSec, alpha }[] }`. The layer pools skeletons by kind, sets each track's animation and `time` from the pose (tracks it does not list are cleared), applies, places at the cell centre, scale = cell px / rig design size. `HazardRigLayer` is not changed in this work.
- **RIG-BOARD-R2 Batches and depth.** Three batches: **ground** (ice, mud, coconut lane) right above the procedural ground-tile layer and below the snake; **items** (mango, golden, rain mangoes, orbs) at the current mango/orb depth; **movers** (coconut) at the current mover depth.
- **RIG-BOARD-R3 Draw order.** `drawRigBatch` sorts by `(pass, y, x)` (today `(y, x)`); `pass` defaults to 0, so rock/fence order is unchanged. Mud uses `pass` 0 (`under`) and 1 (`top`) so all under-layers of a batch draw before any top-layer.
- **RIG-BOARD-R4 Budgets.** `balance.ui.boardRig.maxLive` per batch; poses over the cap are dropped by priority (like `allocateLive`) and those cells keep the procedural art.
- **RIG-BOARD-R5 Fallback.** Reduce Motion, non-WebGL, or a rig that failed to load → the current procedural drawing for that kind (same guard as ANIM-HAZ-RIG-R1).
- **RIG-BOARD-R6 Preload.** The seven rigs are queued in Boot/Game preload like rock/fence (`public/rigs/<id>/`, files copied unchanged from the lab).
- **RIG-BOARD-R7 Tuning.** Every timing and size lives in `balance.ui.pickupRig`, `ui.tileRig`, `ui.coconutRig` (declared in `src/core/balance.ts`), values taken from the lab study "Copy JSON".

### Pickups (ANIM-PICKUP) — owner-approved lab variant "no beads, keep end-of-life shiver" (2026-11-30)
- **R1** Mango uses `mango`, golden uses `golden`, Mango Rain mangoes use `mango`, orbs use `orb`. Timers: `MangoView.ageMs/leftMs/totalMs`; rain and orbs from `leftMs` and the balance life (`energy.orbLifeMs`).
- **R2** Track 0: `appear` (0.40 s) when the item appears, then `idle` loop. Track 1 `countdown` is **never** used.
- **R3** Track 2 `urgent` (real-time loop) when < 30 % life is left, alpha ramps in over 0.15 s; orb adds track 3 `urgent_blink` at < 25 %.
- **R4** When the item times out (rot / orb expiry) the layer keeps a ghost pose and plays `expire` (0.45 s, 0.2 s mix from idle) on track 0 while tracks 2/3 ramp out over 0.12 s; the rotten-rock art appears as today.
- **R5** When eaten, the rig is removed at once; the current eat juice stays (lab column 3 is out of scope).

### Ground tiles (ANIM-TILE)
- **R1** Each active ice / mud cell (random and blueprint `I`/`M`, `snapshot.tiles`) is one skeleton (`ice`) or two (`mud` under + top, RIG-BOARD-R3).
- **R2** State map: tile `warn` → `warn` loop; `active` → `freeze` (ice, 0.60 s) / `spread` (mud, 0.60 s) then `idle` loop; `fade` → `crumble` (0.45 s). Idle phase is offset per cell (ice 0.73 s/cell as in the lab).
- **R3** Variants are chosen by a deterministic hash of (tile id, x, y), never the sim RNG: ice `deco_a/b/c`; mud `bubbles_a/b/c`; mud `gloss` only on the top-left cell of each patch; at most 2 mud edge drops per patch on open edges.
- **R4** Mud ripple: when the head enters an active mud cell, `ripple` (0.40 s) plays on track 1 of that cell.
- **R5** Ice wind: while the head is on ice, every ice cell from the head forward along the travel direction plays `wind_<dir>` on track 2 with `phaseOffset = laneIndex × 0.20 s`, ramp-in 0.12 s (0.035 s stagger per cell), cells behind the head ramp out 0.15 s; all ramp out 0.15 s when the head leaves ice.
- **R6** Ice gust: when the player issues a turn while `snapshot.headTile === 'ice'` (game-side input check; **no core change**), the head's ice cell plays `wind_gust_<dir>` (0.30 s) on track 3.

### Coconut (ANIM-COCO)
- **R1** Lane cells use `coconut_lane`, rotated to the roll direction (0 right, π/2 down, π left, −π/2 up); `warn` loop with phase `k × 0.50 / N` along the lane; `warn_end` (0.15 s) on a cell once the ball has passed it.
- **R2** The ball uses `coconut`: `enter_<dir>` (0.15 s) on entering cell 0, then `roll_<dir>` loop; the ball position is interpolated between cells as today.
- **R3** On a body/solid hit the ball plays `shatter_<dir>` (0.45 s); on a Shield hit `bonk_<dir>` (0.567 s); ghost pose like ANIM-PICKUP-R4. The end reason comes from the existing sim events/view; if they do not carry it, a view field is added in core with a test.
- **R4** Coconut only appears when the director or S4 places it; until then it is checked in the art preview and through a debug start.

## 4. Verification
- Unit tests per pose model (state maps, track timings, ramps, hash variants, wind lane phases, gust trigger, coconut direction/rotation, budgets, fallback) named with the IDs above; `drawRigBatch` pass-order test.
- Headless render check (no console errors) per slice; agy QA in Chrome at 360×640.
- **Device stop point (Redmi 12, adb + CDP):** biome 3 full blueprint (24 rock/fence + 15 ice rigs) and a level with mango + 2 orbs + Mango Rain must stay within the current 32-40 fps band. If not, lower `maxLive` or move ice idle to a pose cache (S6) before merge.
- After each slice: `python -I tools/rig_sync_status.py` in the lab shows `SYNCED`; update `RIG-HANDOFF.md` §2/§3/§5.

## 5. Delivery
Three slices, each its own plan, task branch from `version/v0.4`, owner device check, `--no-ff` merge:
1. RIG-BOARD-R1..R7 + ANIM-PICKUP (always visible, biggest win).
2. ANIM-TILE (ice + mud).
3. ANIM-COCO.

## 6. Blast radius (GitNexus, refined per plan)
`src/game/render/mango.ts`, orb drawing in `render/skills.ts`, `render/tiles.ts`, coconut drawing in `render/movers.ts`, `art/rigBatch.ts` (`drawRigBatch` sort key), Boot/Game preload, `GameScene` layer wiring and turn input, `src/core/balance.ts` + `config/balance.json` (new `ui.*Rig` keys). Core rules untouched except a possible coconut end-reason view field (ANIM-COCO-R3).
