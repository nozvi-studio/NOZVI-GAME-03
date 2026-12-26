# Biome blueprints and growing grid — design (S1 + S2)

- Status: **Implemented (pending owner device check)** (decisions below were approved by the owner in chat on 2026-12-01).
- Version branch: `version/v0.4` (from `version/v0.3.1` at `e06fede`).
- Rule IDs: `GRID-R1..R8` (grid per biome, S1), `BP-R1..R14` (biome blueprints, S2).
- Amends: GDD §5.1-§5.4, MEC-003 (board size, director off), MEC-004 (director switch), MEC-019 (templates become blueprints), level-up flow B item 5 (see §7). Related: MEC-001, MEC-002, MEC-006, MEC-012, MEC-018, ART-005 §11, PERF-RIG-R1..R4.

## 1. Why
- **Design:** random obstacles pile up (11-13 families at once from L23) and give each biome no identity. The owner wants designed, readable challenges: each biome teaches one theme and builds it into a complete challenge.
- **Performance:** on the owner's Redmi 12 FPS fell with obstacle/rig count (PLAYTEST 2026-12-01). An authored layout has a known maximum, which tests can cap.

## 2. Owner decisions (2026-12-01)
1. Random obstacles are **switched off** for now (the director stays in the code behind a config switch). Mango, golden mango and energy orbs stay random as today.
2. Each biome has **one blueprint**: fixed positions; every level of the biome **adds** pieces and never removes any; the blueprint is complete at L4-L5 of the biome. A new biome clears the board and starts a new blueprint.
3. **Rules stay the same** as today's obstacles (warn, solid, crumble, Shield breach, invulnerability); only the placement changes from random to organised.
4. Theme per biome: 1 rock rows · 2 fences · 3 ice + mud · 4 spike + coconut · 5 gate + bomb · 6 maze + shrink. Rock is the **signature** obstacle: a few rocks in every biome. Cat/chicken, bird and rotten-mango rocks are parked.
5. Grid grows per biome; the board keeps its 340 px on screen: **11, 13, 13, 15, 15, 17**.
6. Blueprint format A: one map per biome, each cell `<kind><level>`; everything is editable in config.
7. Work is split into sub-projects (§9); this document covers S1 and S2. Dynamic families at fixed positions (biomes 4-6) are S4 and get their own spec.

## 3. Grid per biome (S1)
- **GRID-R1 Size.** `boardSize(b, level) = b.board.sizeByBiome[biome(level) − 1]` cells, square (cols = rows). Shipped `[11, 13, 13, 15, 15, 17]`. `parseBalance` rejects even sizes, sizes < 9 or > 21, a list whose length is not the biome count, and a shrinking sequence.
- **GRID-R2 One source.** The sim state holds the current `cols`/`rows`; every core rule that used `b.board.cols/rows` (29 call sites: snake, mango, energy, placement, escape/BFS, every family, shrink ring, director) reads the state instead. The snapshot exposes `board: {cols, rows}`.
- **GRID-R3 Screen size.** The board stays `BOARD.size` px (340); cell px = `BOARD.size / cols`. Snake, mango, orbs, tiles, effects, steer trail, juice offsets and the Rigby2D rigs (hazard batch, snake head) scale from the cell px. No art changes.
- **GRID-R4 Start.** A run (also from a checkpoint or `?level=N`) starts on the start level's grid; the snake start cells follow the MEC-001 start rule computed on that grid (the plan checks the rule's formula; if it uses fixed coordinates, they become relative to the grid centre).
- **GRID-R5 Grow at a biome change.** When a level up enters a new biome whose size is larger by `2k`, every board coordinate in the state (snake cells, mango, orbs, rain mangoes, pending turn targets, every hazard cell) moves by `(+k, +k)`, so everything keeps its place relative to the centre. It happens in the level-up chain right after the blueprint clear (BP-R6) and before the new biome's first pieces warn. Event `boardResized {cols, rows, offset}`. The size never shrinks during a run.
- **GRID-R6 Resize look.** The game layer tweens the board's cell size from old to new over `ui.board.resizeMs` (400 ms, ease out), so the board appears to zoom out; Reduce Motion snaps. The sim does not wait for the tween (no freeze, flow B).
- **GRID-R7 Determinism.** Board size is a pure function of level; same seed and inputs give the same snapshots (existing determinism tests run on every biome).
- **GRID-R8 Shrinking ring (MEC-018).** The ring uses the current grid's outer ring. (Shrink returns in S4.)

## 4. Biome blueprints (S2)
### 4.1 Data
- **BP-R1 File.** `config/terrain.json` becomes `{ "blueprints": [ { "biome": 1, "name": "Orchard Rows", "rows": [ "…" ] }, … ] }`, one blueprint per biome. `rows` has `size` strings of `size` cells; a cell is `..` (free) or `<kind><stage>`: kind `R` rock, `F` fence, `I` ice, `M` mud; stage `1`-`5` = the level inside the biome where the piece appears (stage 1 = first level of the biome). Cells are separated by one space. Example (biome 1, 11 x 11):
  ```
  .. .. .. .. .. .. .. .. .. .. ..
  .. .. R1 R1 R1 R1 .. .. .. .. ..
  .. .. .. .. .. .. R3 R3 R3 .. ..
  ```
- **BP-R2 Parse.** `parseBlueprints(json, b)` (pure, `src/core/blueprint.ts`) returns `{ blueprints: Blueprint[] }`, `Blueprint = { biome, name, size, tiles: {x, y, kind, stage}[] }`, attached as `balance.terrainSet` like today. It rejects: a missing or duplicate biome, a size different from GRID-R1, a bad row length, an unknown kind, a stage outside 1-5, and any BP-R10..R14 failure (message names biome, level and cell).
- **Timed pieces.** A blueprint may also hold `pieces` (gates, spikes, coconuts on one clock): [HM-R1..R14](2026-12-26-hard-maps-design.md).
- **BP-R3 Layout of a level.** `blueprintLayout(set, b, level, seed)` = the tiles of `biome(level)`'s blueprint with `stage ≤ levelInBiome(level)` (`levelInBiome` = 1..5). No variants: MEC-019-R2 mirroring is off (`fixedTerrain.variants: false`; `true` restores the seed-picked mirror for every biome).

### 4.2 Flow
- **BP-R4 Start of a run.** As MEC-019-R3: the start level's layout is on the board, all cells `solid` (or active tiles for `I`/`M`), before the first step. A start in the middle of a biome therefore shows every earlier stage at once.
- **BP-R5 Level up inside a biome.** `diffLayout(old, new)` has only `warn` cells (stages only add). They follow MEC-019-R4 and R17 unchanged: warn `fixedTerrain.warnMs` (2000), then solid, never under a snake cell; pickups on new cells move or expire. Event `terrainChanged` (no `Map:` bar message unless the biome changes).
- **BP-R6 Biome change.** Every terrain cell turns `crumble` (`hazard.crumbleMs`), then the grid grows (GRID-R5), then the new blueprint's stage-1 cells `warn`. Event order inside the level-up chain: `levelUp` → `terrainChanged {cleared: true}` → `boardResized` → `terrainChanged {newTemplate}` → `rampEnded`. The bar shows the biome name as today (HUD-TOP-R6).
- **BP-R7 Kinds.** `R`/`F` behave as MEC-019 rock/fence cells (solid, cause `terrain`, Shield breach R6, invulnerability R7, rig art R9 + ANIM-HAZ-RIG). `I`/`M` are **permanent ground tiles** with MEC-012 effects (ice: no turning while the head is on ice; mud: half speed) and the MEC-012 look; they are never solid, are not broken by Shield, and appear with the MEC-012 warn look. `tileAt(cell)` returns blueprint tiles as well as random ones.
- **BP-R8 Director switch.** `director.enabled` (shipped `false`) maps to the existing `directorEnabled` sim option: no timed hazard, ground tile, mover, bird, bomb, maze or shrink spawns, and the level table's `rottenRocks` is treated as `false` on every level (a rotting mango behaves as MEC-002 already does on levels where rotten rocks are off). `true` restores today's behaviour exactly (fuzz suite runs with both values).
- **BP-R9 Reserved cells.** As MEC-019-R8: blueprint cells (any state) are reserved; mango, orbs and rain mangoes never land on them.

### 4.3 Design checks (run by `parseBlueprints` and by tests for every level 1-30)
- **BP-R10 Connected.** For every level's layout, all free cells (non-`R`/`F`; `I`/`M` count as free) form one region (MEC-019-R10).
- **BP-R11 No trap.** MEC-019-R11 for every level's layout (amended 2026-12-03: only 1-wide dead ends and pockets behind a 1-wide gate with no free 2 x 2 block are rejected).
- **BP-R12 Start area.** MEC-019-R12 on run-start levels only (level 1 + checkpoint starts; amended 2026-12-03): start cells + `fixedTerrain.startAhead` cells ahead are free and not `I`/`M`; other starts skip lane tiles.
- **BP-R13 Outer ring free.** MEC-019-R15 on each grid (no tile on the outer ring).
- **BP-R14 Budgets.** Per level: solid cells ≤ `fixedTerrain.maxFractionByBiome[biome−1]` × cells (shipped `[0.12, 0.15, 0.15, 0.18, 0.18, 0.20]`, tunable); rigged cells (`R` + `F`) ≤ `fixedTerrain.maxRigs` (shipped 40, from the device profile). The first level of biome 1 keeps `fixedTerrain.firstMaxCells` (5), counting every kind (R/F/I/M).

## 5. Content in S2
S2 ships the format with **placeholder blueprints**: each biome's current segment-2 template, resized to the new grid and staged 1-5 by the lead, so every biome is playable and every check runs. The designed blueprints for biomes 1-3 are S3 (owner reviews them on device); biomes 4-6 are S5.

## 6. Testing
- Unit (core): `boardSize`, `levelInBiome`, `parseBlueprints` errors (one test per rejection), `blueprintLayout` stage filter, BP-R5 diff has no crumble inside a biome, BP-R6 clear + resize order, GRID-R5 coordinate shift of every state field (property test over random states), BP-R8 director off = no spawns over long seeded runs, director on = today's snapshots (existing determinism hashes unchanged).
- Content guard: one test iterates levels 1-30 and asserts BP-R10..R14 (names the failing level and cell).
- Existing suites: fuzz/bot runs with `director.enabled` true and false; `tests/core/fixedTerrain*.test.ts` move to the new API.
- Game layer: cell px from the snapshot, rig scale per grid, resize tween (Reduce Motion snap); headless screenshots of L1, L6, L11, L16, L21, L26 (one per grid size).
- Device: FPS on the owner's Redmi 12 at a complete blueprint per biome (stop point after S1 and after S3).
- Test names carry `GRID-Rn` / `BP-Rn`.

## 7. Spec changes (same PRs)
- GDD §5.1 grid per biome, §5.2 obstacles from blueprints, §5.4 catalogue (random director off; parked families), Parking lot (director families, NPC/bird/rotten rock).
- MEC-003: board size rule, director switch, level table kept but inactive while off.
- MEC-004: R16 note (director off → no families; blueprint changes are BP-R5/R6).
- MEC-019: segments/variants (R1, R2, R13, R16, R18) replaced by BP-R1..R14; R3-R12, R15, R17 kept.
- Level-up flow B item 5 ("old temporary obstacles stay") still holds for random hazards when the director is on; blueprint pieces follow BP-R5/R6.
- DECISIONS.md: owner decisions 2026-12-01 (§2).

## 8. Out of scope
Dynamic families at fixed positions (spike, coconut, gate, bomb, maze, shrink) — S4. Designed blueprints — S3/S5. Rig pose cache — S6. New rigs for mango/orbs/challenge art. HUD changes.

## 9. Sub-projects and stop points
S1 grid per biome → S2 blueprint system (this spec) → S3 biome 1-3 content → **owner device playtest** → S4 dynamic families at fixed positions → S5 biome 4-6 content; S6 rig pose cache when rig count grows. Each has its own plan and task branch from `version/v0.4`, merged `--no-ff` after full tests + typecheck.

## 10. Risks
- **29 grid call sites:** missed ones show as wrong edges/placement on small grids → the content guard and the per-grid screenshots cover each size; a grep guard test fails if `b.board.cols`/`rows` reappears in `src/core`.
- **Coordinate shift bugs at a biome change** → property test over every state field (GRID-R5).
- **Bigger cells on 11 x 11** make rigs and text larger → visual check at L1 (stop point after S1).
- **Removing random obstacles may make biomes too easy** → S3 playtest decides density; the director switch stays as a fallback.
