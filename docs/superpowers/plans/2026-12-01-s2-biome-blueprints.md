# S2 Biome Blueprints Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Obstacles come from one authored blueprint per biome that adds pieces every level (stage 1-5) and clears at a biome change; the random director is switched off by config; blueprint cells can be rock, fence, ice or mud.

**Architecture:** A new pure module `src/core/blueprint.ts` parses `config/terrain.json` (one map per biome, cell = kind + stage, on that biome's grid), filters a level's layout by stage and runs the design checks. The existing fixed-terrain family (`src/core/hazards/fixedTerrain.ts`) keeps owning the live cells and their warn/solid/crumble lifecycle; it reads layouts from the blueprint module, clears everything at a biome change, and serves `I`/`M` cells as permanent ground tiles. `director.enabled` in the balance gates the director, rotten rocks and family intro messages.

**Tech Stack:** TypeScript strict, Phaser 3.90, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-biome-blueprints-design.md` §4-§7 (BP-R1..R14). S1 (GRID-R1..R8) is merged in `version/v0.4`.

## Global Constraints
- Branch: task branch `feat/biome-blueprints` from `version/v0.4` in worktree `.claude/worktrees/v04`; merge back `--no-ff` after `npm test` + `npm run typecheck` pass and owner device check.
- Vitest on Windows: `npx vitest run <path> --configLoader native --pool threads --maxWorkers 2`; full `npm test` then `npm run typecheck` before each commit; re-run load-timeout failures alone with `--maxWorkers 1`.
- Pure logic in `src/core/` (no Phaser). Tuning in `config/balance.json`. Rule IDs (`BP-Rn`) in test names and a one-line comment at each main function. English only. Conventional Commits ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; one CHANGELOG line per commit group.
- Shipped values: `director.enabled: false`; `fixedTerrain.variants: false`; `fixedTerrain.maxFractionByBiome: [0.12, 0.15, 0.15, 0.18, 0.18, 0.20]`; `fixedTerrain.maxRigs: 40`; `fixedTerrain.firstMaxCells: 5` (kept); stages 1-5; kinds `R`, `F`, `I`, `M`.
- Test fixture rule: `tests/support/balance.ts` `loadBalance` keeps legacy behaviour for old suites — it already strips `board.sizeByBiome`; it must also force `director.enabled = true` (a patch may set it back). New tests use the shipped balance via `parseBalance` of `config/balance.json`.
- Lead rulings for this plan (from MEC-012, not in the spec text): ice blueprint cells keep MEC-012-R8 — they are BFS walls (mango placement never needs to cross ice) but count as free for the BP-R10 connectivity check; every non-ice 4-neighbour of an ice cell must be free of `R`/`F` and inside the grid on every level where that ice exists (the MEC-012-R7 ring as a design check, so a slide always exits safely). Mud is never a BFS wall.
- Out of scope: dynamic families at fixed positions (S4), designed content (S3/S5), rig pose cache (S6).

## File map
| File | Change |
|---|---|
| `src/core/blueprint.ts` (new) | types `BlueprintKind`, `BlueprintTile`, `Blueprint`, `BlueprintSet`; `levelInBiome`, `parseBlueprints`, `blueprintLayout`, `checkBlueprint` |
| `src/core/fixedTerrain.ts` | old template code removed; keeps `diffLayout`, `breachCells`, `withTerrain` (now wraps `parseBlueprints`) |
| `src/core/hazards/fixedTerrain.ts` | start/change/clear from blueprints; `I`/`M` cells: `tileAt`, not solid, breach skips them |
| `src/core/transition.ts` | biome change: `clearTerrain` → `growBoard` → `changeTerrain` |
| `src/core/balance.ts`, `config/balance.json` | `director.enabled`, `fixedTerrain.variants/maxFractionByBiome/maxRigs`; drop `firstSegmentLevels`, `minFreeLanes`, `maxFraction` |
| `src/core/sim.ts`, `src/core/mango.ts`, `src/core/level.ts`/`transition.ts` | director switch, rotten rocks and intro messages gated |
| `src/core/types.ts` | `TerrainKind` gains `I`/`M`; `terrainChanged` gains `cleared?: boolean`; `FixedTerrainState.templateId` holds the blueprint id |
| `config/terrain.json` | blueprint format, placeholder content (Task 3) |
| `tools/blueprints/convert.mjs` (new) | one-off converter old templates → placeholder blueprints |
| `src/game/render/fixedTerrain.ts`, `src/game/art/hazardRigModel.ts`, `src/core/sim.ts` snapshot | `I`/`M` drawn as ground tiles; rigs only for `R`/`F` |
| tests | `tests/core/directorSwitch.test.ts`, `tests/core/blueprint.test.ts`, `tests/core/blueprintFlow.test.ts`, `tests/core/blueprintTiles.test.ts`, `tests/core/blueprintContent.test.ts`; migrate `tests/core/fixedTerrain*.test.ts`, `tests/core/hazards/fixedTerrain.test.ts`, `tests/core/invuln.test.ts`, `tests/core/boardShift.test.ts`, `tests/game/barMessages.test.ts`, `tests/game/fixedTerrainRender.test.ts`, `tests/game/hazardRigModel.test.ts` as needed |

---

### Task 1: Director switch (BP-R8)

**Files:**
- Modify: `src/core/balance.ts` (type `director` + spec entry), `config/balance.json` (`"director"`), `src/core/sim.ts` (stepMs line ~77 `internal.directorEnabled !== false`), `src/core/mango.ts:56` (rotten rock), `src/core/transition.ts:22-24` (`unlocked`), `tests/support/balance.ts`
- Test: `tests/core/directorSwitch.test.ts`

**Interfaces:**
- Produces: `b.director.enabled: boolean`; helper `directorOn(b: Balance, internal?: { directorEnabled?: boolean }): boolean` in `src/core/level.ts` = `internal?.directorEnabled ?? b.director.enabled`.

- [ ] **Step 1: Failing tests**
```ts
// tests/core/directorSwitch.test.ts
import { describe, expect, it } from 'vitest';
import { createSim, parseBalance } from '../../src/core';
import raw from '../../config/balance.json';

const shipped = parseBalance(structuredClone(raw));
const withDirector = (on: boolean) => { const j = structuredClone(raw); j.director.enabled = on; return parseBalance(j); };
const hazardCount = (sim: ReturnType<typeof createSim>) => {
  const s = sim.snapshot();
  return s.hazards.length + s.tiles.length + s.families.coconut.length + s.families.gate.length + s.families.spike.length
    + s.families.npc.length + s.families.bomb.length + (s.families.bird ? 1 : 0) + (s.families.shrink ? 1 : 0);
};

describe('BP-R8 director switch', () => {
  it('BP-R8 shipped balance has the director off', () => { expect(shipped.director.enabled).toBe(false); });
  it('BP-R8 director off: no random spawns over a long run on L23 (all families enabled)', () => {
    const sim = createSim(withDirector(false), 3, { startLevel: 23 });
    for (let i = 0; i < 60; i++) { sim.advance(1000); expect(hazardCount(sim)).toBe(0); }
  });
  it('BP-R8 director on: the same run spawns hazards', () => {
    const sim = createSim(withDirector(true), 3, { startLevel: 23 });
    let seen = 0; for (let i = 0; i < 60; i++) { sim.advance(1000); seen += hazardCount(sim); }
    expect(seen).toBeGreaterThan(0);
  });
  it('BP-R8 director off: levelUp carries no family intro', () => {
    const sim = createSim(withDirector(false), 1, { startLevel: 5 });
    sim.drainEvents(); expect(sim.debugSkipTo(6)).toBe(true);
    const up = sim.drainEvents().find(e => e.type === 'levelUp');
    expect(up && 'unlocked' in up ? up.unlocked : undefined).toBeUndefined();
  });
});
```
(Adapt snapshot field names to `SimSnapshot` in `src/core/types.ts`; a run that dies early must be restarted or use a seed that survives — the assertion is "no spawn while alive". Add a rotten-rock case: with the director off at L12, a mango left to rot never becomes a `rottenRock` hazard.)
- [ ] **Step 2: Run** → FAIL (`director.enabled` missing).
- [ ] **Step 3: Implement**
  - `balance.ts`: `director: { …existing; enabled: boolean }`, spec `enabled: 'bool'`. `config/balance.json`: `"enabled": false` in `director`.
  - `level.ts`: `export const directorOn = (b: Balance, internal?: { directorEnabled?: boolean }): boolean => internal?.directorEnabled ?? b.director.enabled;`
  - `sim.ts`: `if (directorOn(b, internal)) updateDirector(...)`.
  - `mango.ts:56`: `const fair = b.director.enabled && familyRow(b, s.level).rottenRocks && …`.
  - `transition.ts`: `const unlocked = b.director.enabled ? introducedAt(b, s.level) : undefined;`.
  - `tests/support/balance.ts` `loadBalance`: after deleting `sizeByBiome`, set `copy.director.enabled = true` with a comment `// BP-R8 legacy suites run with the random director; a patch may switch it off`.
- [ ] **Step 4: Run** the new test, then `tests/core` → PASS; typecheck.
- [ ] **Step 5: Commit** `feat(core): director switch, off in the shipped balance (BP-R8)`

---

### Task 2: Blueprint format, layout and design checks (BP-R1..R3, BP-R10..R14)

**Files:**
- Create: `src/core/blueprint.ts`, `tests/core/blueprint.test.ts`
- Modify: `src/core/balance.ts` + `config/balance.json` (`fixedTerrain`: add `variants: false`, `maxFractionByBiome`, `maxRigs: 40`; keep `warnMs`, `firstMaxCells`, `startAhead`), `src/core/index.ts` (exports)

**Interfaces:**
- Consumes: `boardSize`, `startOffset` (`src/core/board.ts`), `biome` (`src/core/level.ts`), `reachable`, `key`, `inBounds` (same helpers `fixedTerrain.ts` imports today).
- Produces:
```ts
export type BlueprintKind = 'R' | 'F' | 'I' | 'M';
export interface BlueprintTile { x: number; y: number; kind: BlueprintKind; stage: number }
export interface Blueprint { biome: number; name: string; size: number; tiles: BlueprintTile[] }
export interface BlueprintSet { blueprints: Blueprint[] }
export function levelInBiome(b: Balance, level: number): number;            // 1..perBiome
export function blueprintLayout(set: BlueprintSet, b: Balance, level: number, seed: number): { id: string; name: string; tiles: { x: number; y: number; kind: BlueprintKind }[] };
export function checkBlueprint(bp: Blueprint, b: Balance): string[];         // empty = fair
export function parseBlueprints(json: unknown, b: Balance): BlueprintSet;    // throws listing every problem
```
`id` = `b${biome}`; tiles = blueprint tiles with `stage <= levelInBiome(level)`; when `b.fixedTerrain.variants` is true, mirror by the existing seed hash (`variantFor` logic, on the blueprint's own `size`).

- [ ] **Step 1: Failing tests** — `tests/core/blueprint.test.ts` (build blueprints from small JSON literals; helper `bp(size, rows)` producing `{ biome, name, rows }` with cells separated by one space):
  - `BP-R1 parses cells "..", "R1", "F3", "I2", "M5" into tiles with kind and stage`
  - `BP-R2 rejects` (one `it.each` row per case, error names biome and cell): missing biome; duplicate biome; size ≠ `boardSize` of the biome; wrong row count; wrong cell count in a row; unknown kind `X1`; stage `0` and `6`; malformed cell `R` / `R12`.
  - `BP-R3 layout of each level in the biome has exactly the tiles with stage <= levelInBiome` (biome 1: L1 → stage-1 tiles, L4 → stages 1-4; biome 2: L6 → stage 1).
  - `BP-R3 levels only add: layout(L) ⊆ layout(L+1) inside a biome`.
  - `BP-R10 rejects a level whose free cells (I/M count as free) split into two regions`.
  - `BP-R11 rejects a 1-wide corridor` (reuse the 2 x 2 block rule).
  - `BP-R12 rejects a start lane cell that is R, F, I or M` (start cells = `b.snake.start` shifted by `startOffset`, plus `startAhead` cells ahead).
  - `BP-R13 rejects any tile on the outer ring`.
  - `BP-R14 rejects solid (R+F) above maxFractionByBiome × cells, rigged (R+F) above maxRigs, and level 1 of biome 1 above firstMaxCells`.
  - `BP-R7 (lead ruling) rejects an ice cell whose non-ice 4-neighbour is R/F or off the grid on a level where both exist`.
- [ ] **Step 2: Run** → FAIL (module missing).
- [ ] **Step 3: Implement** `src/core/blueprint.ts`:
```ts
// BP-R1..R3, BP-R10..R14 biome blueprints: one map per biome, cell = kind + stage (the level inside the biome where it appears).
const CELL = /^([RFIM])([1-9])$/;
export const levelInBiome = (b: Balance, level: number): number => ((level - 1) % b.level.perBiome) + 1;

export function blueprintLayout(set: BlueprintSet, b: Balance, level: number, seed: number) {
  const bi = biome(b, level), bp = set.blueprints.find(x => x.biome === bi);
  if (!bp) throw new Error(`blueprintLayout: no blueprint for biome ${bi}`);
  const stage = levelInBiome(b, level), n = bp.size;
  const v = b.fixedTerrain.variants ? variantFor(b, level, seed) : 0;
  const tiles = bp.tiles.filter(t => t.stage <= stage)
    .map(t => ({ x: v & 1 ? n - 1 - t.x : t.x, y: v & 2 ? n - 1 - t.y : t.y, kind: t.kind }));
  return { id: `b${bi}`, name: bp.name, tiles };
}
```
`parseBlueprints`: validate shape (`{ blueprints: [...] }`), one blueprint per biome `1..maxLevel/perBiome`, `size = boardSize(b, firstLevelOfBiome).cols`, `rows.length === size`, each row split on `' '` has `size` cells, each cell `..` or matches `CELL` with stage `1..perBiome`; collect every error message, then run `checkBlueprint` on each and throw once with all problems (`'terrain.json: ' + list.join('; ')`).
`checkBlueprint(bp, b)`: for each level `L` of the biome (stage 1..perBiome) and, when `variants` is true, each of the 4 mirrors: walls = `R`/`F` tiles; run R10 (BFS from the start head over non-wall cells reaches every non-wall cell), R11 (every non-wall cell lies in a fully non-wall 2 x 2 block), R12 (start lane cells have no tile of any kind), R13 (no tile with x or y equal to 0 or size − 1), R14 (walls ≤ `floor(size² × maxFractionByBiome[biome−1])`; walls ≤ `maxRigs`; biome 1 stage 1 tile count ≤ `firstMaxCells`), ice ring rule (lead ruling). Message format: `` `b${biome} L${stage}${v ? ' v' + v : ''}: <problem> (BP-Rn)` ``. Move `variantFor`/`mix` from `fixedTerrain.ts` into this module (export `variantFor`); the old `variantFor` depends on `segmentOf`, which is removed — the new one picks the variant from `mix(seed, biome)` only (one mirror per biome per run; only used when `variants` is true).
- [ ] **Step 4: Run** `tests/core/blueprint.test.ts` → PASS; typecheck.
- [ ] **Step 5: Commit** `feat(core): biome blueprint format, stage layout and design checks (BP-R1..R3, BP-R10..R14)`

---

### Task 3: Blueprints drive fixed terrain; clear at a biome change (BP-R4..R6, BP-R9) + placeholder content

**Files:**
- Create: `tools/blueprints/convert.mjs`, `tests/core/blueprintFlow.test.ts`, `tests/core/blueprintContent.test.ts`
- Modify: `config/terrain.json` (new format), `src/core/fixedTerrain.ts` (remove template types, `segmentOf`, `layoutFor`, `checkTemplate`, `parseTerrain`, `placeTiles`; `withTerrain = (b, json) => ({ ...b, terrainSet: parseBlueprints(json, b) })`), `src/core/balance.ts` (`terrainSet?: BlueprintSet`; drop `firstSegmentLevels`, `minFreeLanes`, `maxFraction` from type, spec and `config/balance.json`), `src/core/types.ts` (`terrainChanged` adds `cleared?: boolean`), `src/core/hazards/fixedTerrain.ts`, `src/core/transition.ts`, `src/core/index.ts` (replace the `parseTerrain` / `TerrainTemplate` / `TerrainSet` exports with the blueprint ones), `src/game/scenes/BootScene.ts` (if it calls the old API), `tools/terrain/board.mjs` (read the new format or delete it if it only renders old templates — say which), migrate the tests listed in the file map.

**Interfaces:**
- Consumes: `blueprintLayout`, `parseBlueprints` (Task 2); `growBoard` (S1, `src/core/transition.ts`).
- Produces: `clearTerrain(s: SimState, b: Balance, ctx: StepCtx): void` in `src/core/hazards/fixedTerrain.ts`; event order at a biome change `levelUp → terrainChanged {cleared: true} → boardResized → terrainChanged {newTemplate: true}`; inside a biome `terrainChanged {newTemplate: false}` only when cells were added.

- [ ] **Step 1: Converter + placeholder content.** `tools/blueprints/convert.mjs` (Node, no deps): read the old `config/terrain.json` from `git show HEAD:config/terrain.json`, `config/balance.json` sizes; for each biome take segment 2's template, shift tiles by `(size − 17) / 2`, drop tiles outside `1..size−2`; stage = `1` if the tile is also in segment 1's template (same shifted cell), else `3`; write `{ "blueprints": [ { "biome", "name": <segment-2 name>, "rows": [...] } ] }` with cells joined by single spaces. Run it, then load the result through `parseBlueprints` (Task 2) in `tests/core/blueprintContent.test.ts`:
```ts
it('BP-R10..R14 shipped blueprints pass every design check on every level 1..30', () => {
  const b = parseBalance(structuredClone(raw));
  expect(() => parseBlueprints(structuredClone(terrain), b)).not.toThrow();
});
```
  If a check fails, move or drop the offending tiles in `config/terrain.json` by hand and list each edit in the commit body.
- [ ] **Step 2: Failing flow tests** — `tests/core/blueprintFlow.test.ts` with the shipped balance + terrain (`withTerrain(parseBalance(raw), terrain)`), director off:
  - `BP-R4 a run started at L3 shows every stage 1-3 cell solid before the first step`.
  - `BP-R5 L1 → L2 adds only warn cells, never crumble; terrainChanged has newTemplate false`.
  - `BP-R5 a warn cell under the snake stays warn until the snake leaves` (reuse the MEC-019-R17 pattern from the old change test).
  - `BP-R6 L5 → L6: every old cell turns crumble, then boardResized, then the new stage-1 cells warn; events in order levelUp, terrainChanged{cleared}, boardResized, terrainChanged{newTemplate}`.
  - `BP-R6 no old cell survives into the new biome even if a new-biome cell has the same (shifted) coordinate`.
  - `BP-R9 mango and orbs never land on a blueprint cell (any state) over 500 placements on L4`.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement**
  - `applyStartTerrain`: `const l = blueprintLayout(b.terrainSet, b, s.level, s.terrainSeed); s.families.fixedTerrain = { templateId: l.id, variant: 0, cells: l.tiles.map(c => ({ ...c, state: 'solid', leftMs: 0 })) };`
  - `clearTerrain(s, b, ctx)`: every non-crumble cell → `{ state: 'crumble', leftMs: b.hazard.crumbleMs }`; emit `{ type: 'terrainChanged', templateId: s.families.fixedTerrain.templateId ?? '', name: '', variant: 0, newTemplate: false, cleared: true }`; set `templateId = null`.
  - `changeTerrain`: `next = blueprintLayout(...)`; diff against live non-crumble cells; if `d.warn.length === 0 && d.crumble.length === 0 && next.id === st.templateId` return; keep the FT-7 pickup handling unchanged; emit `terrainChanged` with `templateId: next.id`, `name: next.name`, `variant: 0`, `newTemplate: next.id !== st.templateId`.
  - `transition.ts` `startLevelUp`: after the `levelUp` emit: `if (biome(b, s.level) !== oldBiome) clearTerrain(s, b, ctx); growBoard(s, b, ctx); changeTerrain(s, b, ctx);` (crumbling cells are shifted by `growBoard` like every cell).
  - `fixedTerrainSnapshot`: name from `b.terrainSet?.blueprints.find(x => \`b${x.biome}\` === st.templateId)?.name ?? null`.
- [ ] **Step 5: Run** new tests + migrated tests + `tests/core` → PASS; typecheck. Full suite.
- [ ] **Step 6: Commit** `feat(core): biome blueprints drive fixed terrain and clear at a biome change (BP-R4..R6, BP-R9)`

---

### Task 4: Ice and mud blueprint cells (BP-R7)

**Files:**
- Modify: `src/core/types.ts` (`TerrainKind = BlueprintKind`), `src/core/hazards/fixedTerrain.ts` (family `tileAt`, `solidAt`, `bfsWallAt`, `breachTerrain`), `src/core/sim.ts` snapshot `tiles` (append blueprint `I`/`M` cells as patch views), `src/game/render/fixedTerrain.ts` (skip `I`/`M`; they draw through the tiles renderer), `src/game/art/hazardRigModel.ts` `fixedTerrainPoses` (only `R`/`F`), `config/terrain.json` (biome 3 placeholder gets one small ice strip and one mud patch that pass every check)
- Test: `tests/core/blueprintTiles.test.ts`, `tests/game/hazardRigModel.test.ts` (one case)

**Interfaces:**
- Consumes: blueprint cells in `s.families.fixedTerrain.cells` with `kind` `I`/`M` (Task 3).
- Produces: `fixedTerrain.tileAt(s, x, y)` → `'ice'` for a solid `I` cell, `'mud'` for a solid `M` cell, else `null`; snapshot `tiles` entries `{ family: 'ice' | 'mud', id: -(index + 1), state: warn→'warn' | solid→'active' | crumble→'fade', leftMs, cells: [{x, y, on: state === 'solid'}] }` (negative ids never clash with MEC-012 patch ids).

- [ ] **Step 1: Failing tests** (`tests/core/blueprintTiles.test.ts`, shipped balance with a test blueprint set built in the test via `withTerrain` on a JSON literal):
  - `BP-R7 a solid I cell under the head reports headTile 'ice' and the snake cannot turn until it leaves the ice` (MEC-012 slide).
  - `BP-R7 a solid M cell under the head reports headTile 'mud' and the tick doubles` (MEC-012-R6).
  - `BP-R7 I/M cells are never solid: driving into them does not kill`.
  - `BP-R7 Shield breach does not remove I/M cells` (breach area covering an `I` cell keeps it).
  - `BP-R7 ice cells are BFS walls, mud cells are not` (MEC-012-R8 lead ruling).
  - `BP-R7 snapshot tiles include the blueprint I/M cells with negative ids and mapped states`.
  - In `hazardRigModel.test.ts`: `ANIM-HAZ-RIG fixedTerrainPoses ignores I/M cells`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** as in Interfaces. `solidAt: c?.state === 'solid' && (c.kind === 'R' || c.kind === 'F')`; `bfsWallAt: c && c.state !== 'crumble' && c.kind !== 'M'`; in `breachTerrain` filter `hit(c) && (c.kind === 'R' || c.kind === 'F')`; `tileAt` as above. Snapshot: append the mapped entries after the MEC-012 patches. Renderer: `drawFixedTerrain` skips `I`/`M`; the tiles renderer already draws ice/mud with warn/active/fade looks from `snapshot.tiles`.
- [ ] **Step 4: Run** new tests, `tests/core`, `tests/game` → PASS; typecheck; full suite.
- [ ] **Step 5: Commit** `feat(core,game): ice and mud blueprint cells as permanent ground tiles (BP-R7)`

---

### Task 5: Real verification and docs

**Files:**
- Modify: `docs/specs/mechanics/MEC-019-terrain.md` (segments/variants/R13/R16/R18 replaced by BP-R1..R14, link the spec), `docs/specs/mechanics/MEC-003-levels-biomes.md` (director switch; level table inactive while off; biome-change chain), `docs/specs/mechanics/MEC-004-obstacles-director-fairness.md` (R16 note), `docs/superpowers/specs/2026-11-04-levelup-flow-b-design.md` (item 5 note: holds for random hazards when the director is on; blueprints follow BP-R5/R6), `docs/GDD.md` §5.2/§5.4 + Parking lot (director families, NPC/bird/rotten rock), `docs/CODEMAP.md` (`src/core/blueprint.ts`, `tools/blueprints/`), `docs/README.md` (spec status → Approved; S2 plan row), `docs/DECISIONS.md` (lead rulings: ice ring check, ice BFS wall, loadBalance director on, placeholder content), `docs/PLAYTEST.md`, `docs/STATUS.md`, `CHANGELOG.md`

- [ ] **Step 1: Headless screenshots** (dev server on a free port, e.g. `npx vite --port 5182 --strictPort`; stop it after) into `tmp/qa/s2/`: L1, L2, L3, L4, L5 (biome 1 building up), L6 (new biome, cleared), L11 (biome 3 with ice/mud), plus the L5 → L6 transition via `eval:__game.registry.get('session').debugSkipTo(6)` at +100/+600/+2500 ms (crumble, resize, new warn). Read each PNG; record what you saw.
- [ ] **Step 2: Device check (owner)** — the controller runs it with the owner.
- [ ] **Step 3: Docs** as listed (short, English, link instead of repeating rules).
- [ ] **Step 4:** full `npm test` then `npm run typecheck` → pass.
- [ ] **Step 5: Commit** `docs: S2 biome blueprints specs, QA record and status`.
