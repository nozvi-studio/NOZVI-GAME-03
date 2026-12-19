# MEC-019 — Fixed terrain

> Status: Implemented (owner approved 2026-11-16; branch `feat/fixed-terrain`) · Phase: M2 P3 (built before UI D3 U7) · Date: 2026-11-16

## 1. Purpose & links
- Defines fixed terrain collision, Shield breach and invulnerability. Placement now uses authored biome blueprints; BP-R1..R14 in the [biome blueprints spec](../../superpowers/specs/2026-12-01-biome-blueprints-design.md) supersede segments, variants and their checks.
- Historical design: `docs/superpowers/specs/2026-11-11-fixed-terrain-design.md` (its rule numbers R1..R14 are kept as `MEC-019-R<n>`). Plan: `docs/superpowers/plans/2026-11-16-fixed-terrain.md` (rulings FT-1..FT-8, DECISIONS 2026-11-16).
- Related: MEC-003 (blueprint stages, level up), MEC-004 (registry, director, fairness), MEC-006 (Shield, R26..R28), MEC-018 (shrinking ring, R15 here), MEC-002 (mango placement).
- **Names:** the family key is `fixedTerrain` and the death cause is `terrain`. The older `terrain` family is the rising ground (cause `ground`, `balance.terrain`); do not confuse them (FT-1).

## 2. Player-facing summary
- Each biome has one blueprint that adds pieces by level; a biome change clears it (BP-R4..R7).
- When the map changes, old cells crumble and new cells flash for 2 seconds, then turn solid. A banner shows `Map: <name>`.
- Touching terrain kills you. With Shield active, the Shield breaks the terrain ahead of you (3 wide, 4 long) and you are invulnerable for 2 seconds (the snake blinks); the board edge still kills.

## 3. State & data
`SimState.families.fixedTerrain` (JSON): `{templateId: string | null, variant: number, cells: FixedTerrainCell[]}`; `FixedTerrainCell = {x, y, kind: 'R' | 'F' | 'I' | 'M', state: 'warn' | 'solid' | 'crumble', leftMs}`. `SimState.invuln: {leftMs} | null`. `SimState.terrainSeed` is the run seed used when blueprint variants are enabled.
Descriptor: `{key: 'fixedTerrain', cause: 'terrain', capClass: 'none', maxActiveKey: null, breakable: true}`; `spawn` always returns `null` (the director never places it).
Blueprints: `config/terrain.json`, parsed by `parseBlueprints` in `src/core/blueprint.ts` and attached by `withTerrain(balance, json)` as optional `balance.terrainSet` (BP-R1..R3). Without `terrainSet`, no blueprint cells or terrain-change events are added.
Snapshot: `SimSnapshot.fixedTerrain = {name: string | null, cells}` and `SimSnapshot.invuln = {leftMs} | null`.
Events: `terrainChanged {templateId, name, variant, newTemplate, cleared?}`, `terrainBreached {cells}`, `invulnStarted {ms}`, `invulnEnded`; the Shield break also emits `skillEnded {skill: 'shield', reason: 'consumed'}` and `shieldBroke {x, y, family: 'fixedTerrain'}`.
Code: pure layout in `src/core/fixedTerrain.ts`, family in `src/core/hazards/fixedTerrain.ts`, timer in `src/core/invuln.ts`, drawing in `src/game/render/fixedTerrain.ts`.

## 4. Rules
- **MEC-019-R1 Segments.** Superseded by BP-R1..R14 in the [biome blueprints spec](../../superpowers/specs/2026-12-01-biome-blueprints-design.md).
- **MEC-019-R2 Variants.** Superseded by BP-R1..R14 in the [biome blueprints spec](../../superpowers/specs/2026-12-01-biome-blueprints-design.md).
- **MEC-019-R3 Start of a run** (also from a checkpoint): the start level's blueprint layout is on the board, R/F cells solid and I/M tiles active, before the first step (`applyStartTerrain`).
- **MEC-019-R4 Change at a level up** (BP-R5 inside a biome; BP-R6 at a biome change), in the level-up chain after `levelUp` and before `rampEnded`: cells in both layouts stay; cells only in the old layout turn `crumble` for `hazard.crumbleMs` (450) and are then removed; cells only in the new layout turn `warn` for `fixedTerrain.warnMs` (2000), then `solid`. A warning cell with a snake cell on it stays warning until the snake leaves (TimedCells rule, MEC-004). Event `terrainChanged`.
- **MEC-019-R5 Collision.** A `solid` R/F cell is solid: entering it kills like a rock or fence, cause `terrain`. `warn` and `crumble` cells are not solid. Non-crumbling R/F and ice cells are BFS walls; mud never is. I/M are non-lethal ground tiles (BP-R7).
- **MEC-019-R6 Shield on terrain.** When the head with an active Shield enters a solid terrain cell: the Shield is consumed; every non-crumbling R/F terrain cell in an area of `skills.shield.terrainBreach.w` (3) wide x `len` (4) long ahead of the head is removed (the area starts at the cell in front of the head and covers the 4 rows in the move direction, centred on the head column); empty cells, mangoes and other hazards are untouched; broken cells return as new cells (warn, then solid) at the next level up, because every in-biome level up is an R4 layout comparison (BP-R5). **Ruling R3: owner-confirmed 2026-12-02.** I/M tiles are not breached (BP-R7). The snake becomes invulnerable (R7). Events `skillEnded`, `shieldBroke`, `terrainBreached {cells}`, `invulnStarted`. The bonk pause (MEC-006-R27) does not apply. This branch in `resolveHeadCell` runs before the generic Shield branch.
- **MEC-019-R7 Invulnerable.** For `skills.shield.invulnMs` (2000) the snake passes through every obstacle, hazard and its own body; the board edge and a closed shrinking ring (MEC-018) still kill. Update-time hits (areas, movers) do not kill. The timer is a plain countdown in the sim state: it runs in sim time, persists across a level up and is not reset by it. If the time is over while the head is on a solid cell, a hit area or a body cell, invulnerability lasts until the head is on a free cell, then `invulnEnded`. The snake blinks (`ui.invulnBlinkMs` 120, low alpha `ui.invulnLowAlpha` 0.45). Shield on a normal hazard is unchanged (MEC-006-R26..R28) and starts no invulnerability.
- **MEC-019-R8 Other systems.** Terrain cells are `reserved` in every state: the director never places a hazard, ground tile or mover path, and no mango, orb or rain mango is placed, on a terrain cell (including a warn cell). Tail Snip and Mango Rain are unchanged. Terrain survives MEC-003-R8 level ups only through R4. The family is `capClass: 'none'` (no cap, never offered by the director).
- **MEC-019-R9.1 Grid per biome (GRID-R2).** Blueprints are authored directly at their biome grid size; per-level checks follow BP-R10..R14.
- **MEC-019-R9 Look.** Terrain uses the biome's rock and fence art; a warn cell uses the warning look and crumble reuses the rock crumble. Each biome blueprint has a display name shown on the banner `Map: <name>` at a biome change; stage additions do not show it (R18 superseded by BP-R5/R6).
- **MEC-019-R10 Connected.** For every level layout (BP-R10), all free cells form one connected region; I/M count as free for this design check.
- **MEC-019-R11 No trap (owner 2026-12-03, replaces FT-6).** No 1-wide dead end, and no pocket that hangs off a single 1-wide gate cell without a fully free 2 x 2 block to turn in. 1-wide passages open at both ends and a 1-cell gap to the board edge are allowed.
- **MEC-019-R12 Start area.** On run-start levels only (level 1 and the checkpoint starts in `checkpoints.milestones[].start`), the snake start cells and the `fixedTerrain.startAhead` (4) cells ahead of the head are free and hold no `I`/`M` either (BP-R12, owner 2026-12-03). A run started on any other level (debug, editor Play) does not place tiles on those cells; they arrive later through the BP-R5 warn path.
- **MEC-019-R13 Size.** Superseded by BP-R1..R14 in the [biome blueprints spec](../../superpowers/specs/2026-12-01-biome-blueprints-design.md).
- **MEC-019-R14 Fuzz.** Bot fuzz: no single death cause above 40% per biome (P2 exit rule); `terrain` deaths are reported per template (`tools/bot`). The verdict is in `docs/PLAYTEST.md`.
- **MEC-019-R15 No tile on the outer ring (FT-4).** No template tile lies on the outer ring (`x` or `y` at the current grid edge, BP-R13), so the shrinking ring (MEC-018-R1) is never blocked by fixed terrain; the design's "ring waits at a terrain cell" case cannot happen.
- **MEC-019-R16 Free lanes.** Superseded by BP-R1..R14 in the [biome blueprints spec](../../superpowers/specs/2026-12-01-biome-blueprints-design.md).
- **MEC-019-R17 Warn cells wait; pickups on new cells (FT-7).** A warn cell turns solid only when its timer is over, no snake cell is on it and no other family reserves it (a mover is never frozen inside new terrain; hazards survive level ups, MEC-004-R16). At a change, orbs and rain mangoes on new (warn) cells expire (`orbExpired`, `rainMangoExpired`); a regular mango on a new cell is placed again by MEC-002 placement (`mangoDisplaced`), unless the head is on it (that mango is being eaten).
- **MEC-019-R18 Variant source and banner.** Superseded by BP-R1..R14 in the [biome blueprints spec](../../superpowers/specs/2026-12-01-biome-blueprints-design.md).

## 5. Edge cases
1. **Snake on a warn cell at a change:** the cell stays warn until the snake leaves and nothing else reserves it (R4, R17).
2. **Breach hits warn cells:** warn cells in the area are removed too (only crumbling cells are kept); they are rebuilt at the next change.
3. **Change while cells are crumbling:** crumbling cells not in the new layout keep fading; those in the new layout become warn.
4. **Level up while invulnerable:** the timer keeps running (R7); new warn cells are not solid, so there is no conflict.
5. **Closed shrinking ring while invulnerable:** still kills (R7, MEC-018).
6. **Registry `onBreak`:** the family stays `breakable: true` with a no-op `onBreak` only because a registry test (MEC-006-R24) requires `onBreak` on every breakable family; a Shield head entry never reaches it (R6).

## 6. Interactions with other mechanics
- **MEC-003:** blueprint stages and biome-change order (BP-R4..R6).
- **MEC-004:** registry order ends with `fixedTerrain`; the director never offers it and excludes terrain cells through `reservedAt` (R8).
- **MEC-006:** Shield breach and invulnerability (R6, R7); normal Shield unchanged.
- **MEC-018:** the ring is never blocked (R15); a closed ring kills an invulnerable snake (R7).
- **MEC-002:** mango placement avoids terrain and re-places a mango on a new cell (R8, R17).

## 7. Core API changes
- `FamilyKey` adds `fixedTerrain`; `CauseKey` adds `terrain`. `SimEvent` adds `terrainChanged`, `terrainBreached`, `invulnStarted`, `invulnEnded`. `SimSnapshot` adds `fixedTerrain` and `invuln`. `Balance` adds optional `terrainSet`, block `fixedTerrain`, `skills.shield.invulnMs` and `terrainBreach`, `ui.invulnBlinkMs`, `ui.invulnLowAlpha`.
- `src/core/blueprint.ts`: `levelInBiome`, `variantFor`, `blueprintLayout`, `checkBlueprint`, `parseBlueprints`. `src/core/fixedTerrain.ts`: `diffLayout`, `breachCells`, `withTerrain`. `src/core/hazards/fixedTerrain.ts`: family, `applyStartTerrain`, `clearTerrain`, `changeTerrain`, `breachTerrain`, `fixedTerrainSnapshot`. `src/core/invuln.ts`: `invulnTick`.

## 8. Feedback (greybox)
- Provisional strings (owner review): `banner.terrain` "Map: {name}"; `CAUSE_TEXT.terrain` "You ran into the terrain."; two death lines "The map does not move. You did." and "That wall was on the map.".
- Invulnerable: the head blinks between full alpha and `ui.invulnLowAlpha` every `ui.invulnBlinkMs`.
- Picture board of all biome blueprints: `docs/design/terrain/board.html` (built by `tools/terrain/board.mjs`).

## 9. Tuning
| Key | Value |
|---|---|
| `fixedTerrain.warnMs` | 2000 |
| `fixedTerrain.firstMaxCells` | 5 |
| `fixedTerrain.startAhead` | 4 |
| `skills.shield.invulnMs` | 2000 |
| `skills.shield.terrainBreach` | `{w: 3, len: 4}` |
| `ui.invulnBlinkMs` | 120 |
| `ui.invulnLowAlpha` | 0.45 |
Blueprint budgets and config keys are defined in BP-R14; `parseBlueprints` validates BP-R10..R14 and the MEC-012-R7 ice ring check.

## 10. Acceptance tests
- Blueprint coverage: `tests/core/blueprint.test.ts`, `blueprintContent.test.ts`, `blueprintFlow.test.ts`, `blueprintTiles.test.ts` (BP-R1..R14). Retained terrain coverage: `tests/core/fixedTerrain.test.ts` (diff, breach area), `tests/core/hazards/fixedTerrain.test.ts` (family queries), `tests/core/fixedTerrainChange.test.ts` (R4, R17), `tests/core/invuln.test.ts` (R6, R7), `tests/game/fixedTerrainRender.test.ts` (R9).
- `tests/core/fixedTerrainFuzz.test.ts` (R14): 13 levels x 3 seeds of bot runs plus a determinism test. The determinism test stays in the normal suite; the bot-run fuzz runs only in fuzz mode: `npx vitest run --mode fuzz tests/core/fixedTerrainFuzz.test.ts` (14/14 passed, 6 min 28 s, 2026-11-16).
- Bot report per template: `npm run bot:report` (verdict pending, see `docs/PLAYTEST.md`).

## 11. Lead decisions & escalations
### Lead decisions
- FT-1..FT-8 (names, templates on the balance, seed hash, ring rule R15, free lanes R16, 2 x 2 corridor check, warn cells wait R17, banner R18): DECISIONS 2026-11-16 "MEC-019 fixed terrain".
- `breakable: true` with a no-op `onBreak` (edge case 6).
### Escalations (owner)
- Placeholder blueprint names and shapes: owner device check pending; designed content follows in S3/S5.
- Ruling R3: Shield-broken blueprint cells return at the next level up (BP-R5); owner-confirmed 2026-12-02.
- Open (design §5): should invulnerability also follow a Shield hit on a normal hazard? Today: no.
