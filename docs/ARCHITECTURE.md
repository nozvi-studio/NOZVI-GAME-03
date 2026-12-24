# Architecture
Updated: 2026-12-24 · Source: `docs/superpowers/specs/2026-11-03-p0-foundation-design.md` [removed] §3–§4.

## Modules and boundaries
| Module | Contents | May import | Must not use |
|---|---|---|---|
| `src/core/` | Pure game rules (MEC-001…004), `Sim`, hazard registry | itself only | `phaser`, `window`, `document`, `localStorage`, `Math.random`, `performance`, `Date`, `src/meta`, `src/game` |
| `src/meta/` | Save envelope, `KeyValueStore` | itself only | same list as core; `src/core` internals, `src/game` |
| `src/session/` | Pure run session: save, `Sim` and run log wiring (P1-D1) | `src/core/index.ts`, `src/meta/index.ts` only | same list as core; core/meta internals, `src/game` |
| `src/game/` | Phaser scenes, rendering, input, audio, flow, platform adapters | `phaser`, `src/core/index.ts`, `src/meta/index.ts` | core/meta internals |
| `src/debug/` | The debug build (DBG-R1..R9), loaded by `main.ts` alone and only when debug is on; removable without breaking the game | `src/core`, `src/meta`, `src/session`, `src/game` (not its scenes) | being imported by any of them |
| `config/balance.json` | Every tuning value; `src/core/balance.ts` types the rules, economy and session part, `src/game/config/` the presentation part (CA-04) | — | — |

Rules: the core holds no player-facing strings (events carry keys; `src/game/text.ts` maps them). `Math.random` only in `src/game` for cosmetic effects. Enforced by `tests/boundary.test.ts` (engine and browser API) and `tests/architecture/layers.test.ts` (import direction; only `main.ts` imports scenes; no import cycle).

## Core time model
- `Sim.advance(ms)` runs `ms` steps of exactly 1 ms (`ms` a non-negative integer); no-op once `status === 'over'`.
- Same seed + balance + `turn` calls at the same sim times ⇒ identical state, however time is split into `advance` calls.
- All state is one plain-data `SimState` (JSON-serializable, RNG state as a 32-bit integer); `clone()` = `structuredClone`.
- The game layer clamps the frame delta to `flow.maxFrameDeltaMs`, keeps a fractional carry and passes the integer part to `advance`.

## Sim step order
`advance(ms)` runs `ms` steps of 1 ms (P0 §4). `turn()` and `useSkill()` run between steps, never inside one (MEC-006-R11). One step:
1. If `status = 'over'`: return.
2. `timeMs += 1`.
3. `levelTimeMs += 1`.
4. Director (P0, with MEC-003-R4/R14 inputs; skipped while `mango = null` (MEC-003-R13) or while a level-up slowdown is active (MEC-003-R11)).
5. Timed rock/fence/maze instances update together in serialized spawn order (MEC-004-R2, preserves P1 events), then terrain, `rottenRock` MEC-002-R7, `snipWall` MEC-006-R22 in registry order.
6. Skill effect timers: Slow-mo, Shield (`skillEnded` on timeout; MEC-006-R16), invulnerability timer (MEC-019-R7). Tail Snip "active" is derived from the `snipWall` family (MEC-006-R14).
7. Level-up slowdown: `leftMs −= 1`, set to null at 0 (MEC-003-R22).
8. Speed: `base = rampActive ? rampTick(rampEaten) : levelTickMs(level)` (MEC-008-R8, MEC-003-R3); `eff = round(base × max(slowmo ? tickFactor : 1, curFactor))` (MEC-006-R17, `curFactor` from MEC-003-R22); if `eff` changed, `acc = min(acc, eff)` (MEC-006-R18).
9. Mango: `ageMs += 1` and rot expiry (MEC-002-R6), then placement retry (MEC-002-R9).
10. Orbs: age and expire, then spawn timer and spawn (MEC-006-R4..R7).
11. Rain: rain mango age and expire, then drop schedule (MEC-006-R29..R31).
12. `acc += 1`; if `acc ≥ eff`: `acc −= eff` and run the snake step:
    1. Take one queued turn; compute the new head (P0).
    2. Collision in P0 order `wall → self → solid cell`; the solid-cell stage asks families in registry order `solidAt` (first hit gives `cause`); Shield break per MEC-006-R25..R28 (sets `acc` for the bonk). While invulnerable (MEC-019-R7) only the board edge and a closed shrinking ring kill; a Shield hit on solid fixed terrain breaches an area and starts invulnerability instead of a bonk (MEC-019-R6).
    3. Move. If the head is on the regular mango → eat (MEC-002-R3/R5); else on a rain mango → eat rain (MEC-006-R32); else on an orb → orb (MEC-006-R8).
    4. After eating any mango: ramp counter (MEC-008-R8); then, if `progress ≥ need`: level 30 → run win (MEC-003-R6); else the level-up chain (MEC-001-R4/R5; MEC-003-R7: director reset, slowdown start, events; terrain change, MEC-019-R4; MEC-007-R12), then, if the regular mango was eaten, place the next one (MEC-002-R8). The tick accumulator is kept at a level up (MEC-001-R9).

**Event order inside one snake step** (tests pin it): `ate` → `energyChanged` (golden, only if the gain is > 0, MEC-006-R9) → `rampEnded` (if this was the 5th ramp mango) → then either `runWon`, or `shrunk` → `levelUp` → `terrainChanged` (only when the template or variant changes; just before it, `orbExpired` / `rainMangoExpired` / `mangoDisplaced` for pickups on new cells) → `rampEnded` (if the ramp is still active, it ends with this level up) → `slotUnlocked` → `skillUnlocked`. `rampEnded` is emitted at most once per run and never for a start at L1 (MEC-008 §7). An orb step emits `orbEaten` → `energyChanged` (only if `gained > 0`, MEC-006-R8). A death emits only `died`.

All randomness uses the core RNG in this order. Determinism contract unchanged (P0 §4): same seed + balance + timed `turn`/`useSkill` calls ⇒ same state for any `advance` chunking.

MEC-006-R35 points here.

## Hazard family registry
`src/core/hazards/registry.ts` fills the list held by `families.ts`, so families may use `queries.ts` without an import cycle: `FAMILIES = [ROCK, FENCE, MAZE, TERRAIN, rottenRockFamily, snipWallFamily]` (ordered; later phases append mud, ice, coconut, gate, spike, npc, bird, bomb, shrink and `fixedTerrain`, MEC-019), one state-level `HazardFamily` per `FamilyKey`. Each descriptor exposes spawn/update/snapshot, solid/BFS/reserved queries, count, cause/cap metadata and Shield breakability. `queries.ts` owns registry-order composite queries; P1 collision boundaries retain rotten-rock-first priority (MEC-002-R7). Each family's JSON instances live in `SimState.families[key]`; timed instances carry `spawnSeq` assigned from `nextHazardSeq`, preserving cross-family update and snapshot order through clone/restore. `family.ts` composes the unchanged instance rules into descriptors. `SpawnCtx`/`StepCtx` are per-call views, never stored in state. There is no level-end hook (MEC-004-R16).
