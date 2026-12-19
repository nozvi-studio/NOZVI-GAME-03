# S1 Grid per Biome Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The board grid grows per biome (11, 13, 13, 15, 15, 17 cells) while the board stays 340 px on screen, with a smooth zoom-out at a biome change.

**Architecture:** Grid size is a pure function of level (`boardSize`). The sim state carries the current `board {cols, rows}`; every core rule reads it instead of `balance.board`. At a biome change a pure `shiftState` moves every board coordinate by `(+k, +k)` and emits `boardResized`. The game layer derives cell px from the snapshot and tweens the board container's scale about its centre (`resizeView`). Fixed terrain templates (17 x 17) are centred and cropped onto smaller grids until S2 replaces them.

**Tech Stack:** TypeScript strict, Phaser 3.90, Vitest (Windows flags below).

**Spec:** `docs/superpowers/specs/2026-12-01-biome-blueprints-design.md` (GRID-R1..R8; S2 sections are out of scope here).

## Global Constraints
- Branch: task branch `feat/grid-per-biome` from `version/v0.4`; merge back `--no-ff` after `npm test` + `npm run typecheck` pass (load-timeout fuzz failures must be re-run in isolation and pass).
- Vitest on Windows: `npx vitest run <path> --configLoader native --pool threads --maxWorkers 2`.
- Pure logic in `src/core/` (no Phaser). No magic numbers: tuning lives in `config/balance.json`.
- Test names and the main implementing function carry the rule ID (`GRID-R1` ...).
- English only in files. Conventional Commits; end commit messages with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Out of scope: director off, blueprints, `I`/`M` cells, crumble-all at biome change (S2).
- Shipped sizes: `board.sizeByBiome = [11, 13, 13, 15, 15, 17]`; `board.cols/rows` stay 17 and now mean "template size" (fixed-terrain templates are authored at 17 x 17).

## File map
| File | Change |
|---|---|
| `src/core/board.ts` (new) | `BoardSize`, `boardSize(b, level)`, `shiftState(s, k)`, `templateOffset` |
| `src/core/balance.ts` | `board.sizeByBiome?: number[]` type + validation |
| `config/balance.json` | `board.sizeByBiome`, `ui.board.resizeMs` |
| `src/core/types.ts` | `SimState.board`, `SimSnapshot.board`, event `boardResized` |
| `src/core/sim.ts` | init board + snake start offset; snapshot field |
| `src/core/transition.ts` | resize step in the level-up chain |
| core call sites (list in Task 2) | `b.board` → `s.board` |
| `src/core/fixedTerrain.ts`, `src/core/hazards/fixedTerrain.ts` | centre-crop templates per grid; per-level checks |
| `src/game/layout.ts` | `cellPx(cols)` |
| `src/game/scenes/GameScene.ts`, `HudScene.ts`, `render/board.ts`, `render/effects.ts`, `render/steerFx.ts`, `art/capyHead.ts`, `juice/ScreenFx.ts`, `juice/juiceMap.ts` | cell px from the snapshot; `setCell` |
| `src/game/render/resizeView.ts` (new) | pure zoom-out transform |
| tests | `tests/core/board.test.ts`, `tests/core/boardShift.test.ts`, `tests/core/boardGuard.test.ts`, `tests/core/fixedTerrainGrid.test.ts`, `tests/game/resizeView.test.ts`, `tests/game/cellPx.test.ts` |

---

### Task 1: Grid size config and `boardSize` (GRID-R1)

**Files:**
- Create: `src/core/board.ts`
- Modify: `src/core/balance.ts` (type at line ~80 `board: { cols: number; rows: number }`; spec at line ~272), `config/balance.json` (`"board"`), `src/core/index.ts` (export)
- Test: `tests/core/board.test.ts`

**Interfaces:**
- Produces: `export interface BoardSize { cols: number; rows: number }`; `export function boardSize(b: Balance, level: number): BoardSize` (uses `biome(b, level)` from `./level`; falls back to `b.board` when `sizeByBiome` is absent, so test balances without it keep 17 x 17).

- [ ] **Step 1: Write the failing test**

```ts
// tests/core/board.test.ts
import { describe, expect, it } from 'vitest';
import { boardSize } from '../../src/core/board';
import { parseBalance } from '../../src/core/balance';
import raw from '../../config/balance.json';

const withSizes = (sizes: unknown) => ({ ...raw, board: { ...raw.board, sizeByBiome: sizes } });

describe('GRID-R1 board size per biome', () => {
  it('GRID-R1 shipped sizes are 11 13 13 15 15 17 by biome', () => {
    const b = parseBalance(raw);
    expect([1, 5, 6, 11, 16, 21, 26, 30].map(l => boardSize(b, l).cols)).toEqual([11, 11, 13, 13, 15, 15, 17, 17]);
    expect(boardSize(b, 7)).toEqual({ cols: 13, rows: 13 });
  });
  it('GRID-R1 without sizeByBiome the board is board.cols x board.rows', () => {
    const { sizeByBiome: _drop, ...board } = raw.board as typeof raw.board & { sizeByBiome?: number[] };
    const b = parseBalance({ ...raw, board });
    expect(boardSize(b, 1)).toEqual({ cols: 17, rows: 17 });
  });
  it.each([
    [[11, 13, 13, 15, 15], 'length'],
    [[12, 13, 13, 15, 15, 17], 'odd'],
    [[7, 13, 13, 15, 15, 17], 'range'],
    [[11, 13, 13, 15, 15, 23], 'range'],
    [[13, 11, 13, 15, 15, 17], 'shrink'],
  ])('GRID-R1 rejects sizeByBiome %j (%s)', sizes => {
    expect(() => parseBalance(withSizes(sizes))).toThrow(/sizeByBiome/);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/core/board.test.ts --configLoader native --pool threads --maxWorkers 2`
Expected: FAIL (`Cannot find module '../../src/core/board'`).

- [ ] **Step 3: Implement**

`src/core/board.ts`:
```ts
// GRID-R1..R5 board size per biome and the coordinate shift at a biome change.
import type { Balance } from './balance';
import { biome } from './level';

export interface BoardSize { cols: number; rows: number }

/** GRID-R1 grid of a level: sizeByBiome[biome - 1] squared, or board.cols x board.rows when not configured. */
export function boardSize(b: Balance, level: number): BoardSize {
  const n = b.board.sizeByBiome?.[biome(b, level) - 1];
  return n === undefined ? { cols: b.board.cols, rows: b.board.rows } : { cols: n, rows: n };
}
```

`src/core/balance.ts`: change the type to `board: { cols: number; rows: number; sizeByBiome?: number[] }`. Keep the `board` spec entry `{ cols: 'int+', rows: 'int+' }` and, inside `parseBalance` after the spec check (next to the other cross-field checks), add:
```ts
  // GRID-R1 optional grid per biome: one odd size 9..21 per biome, never shrinking.
  const sizes = (json as { board?: { sizeByBiome?: unknown } }).board?.sizeByBiome;
  if (sizes !== undefined) {
    const biomes = Math.ceil(b.level.maxLevel / b.level.perBiome);
    const ok = Array.isArray(sizes) && sizes.length === biomes
      && sizes.every((n, i) => Number.isInteger(n) && n % 2 === 1 && n >= 9 && n <= 21 && (i === 0 || n >= (sizes[i - 1] as number)));
    if (!ok) throw new Error(`board.sizeByBiome must list ${biomes} odd sizes 9..21 that never shrink`);
    b.board.sizeByBiome = [...(sizes as number[])];
  }
```
(Use the local variable name the function already uses for the parsed balance instead of `b` if it differs; the spec checker must not reject the extra key — if `parseBalance` rejects unknown keys, add `sizeByBiome` to the allowed keys of `board`.)

`config/balance.json`: `"board": { "cols": 17, "rows": 17, "sizeByBiome": [11, 13, 13, 15, 15, 17] }`.

`src/core/index.ts`: `export { boardSize, type BoardSize } from './board';`

- [ ] **Step 4: Run test to verify it passes** (same command) → PASS. Run `npm run typecheck` → clean.
- [ ] **Step 5: Commit** `feat(core): grid size per biome config (GRID-R1)`

---

### Task 2: Board in the sim state; every core rule reads it (GRID-R2, GRID-R4)

**Files:**
- Modify: `src/core/types.ts` (`SimState` line ~95, `SimSnapshot` line ~174), `src/core/sim.ts` (init ~line 49, `snapshotOf` line 100), and the call sites:
  `src/core/energy.ts:18-21`, `src/core/mango.ts:22,34,37,56`, `src/core/snake.ts:38`, `src/core/hazards/bird.ts:19`, `hazards/blocks/groundTiles.ts:66`, `hazards/coconut.ts:14,25`, `hazards/director.ts:26`, `hazards/fence.ts:17`, `hazards/gate.ts:41`, `hazards/npc.ts:47`, `hazards/placement.ts:16,26,33`, `hazards/rock.ts:15`, `hazards/shrink.ts:18,58`, `hazards/spike.ts:28`, `hazards/bomb.ts:27`, `hazards/terrain.ts:28`, `src/core/fairness/timeline.ts:16`
- Test: `tests/core/boardGuard.test.ts`, add cases to `tests/core/board.test.ts`

**Interfaces:**
- Consumes: `boardSize`, `BoardSize` (Task 1).
- Produces: `SimState.board: BoardSize`; `SimSnapshot.board: BoardSize`; `startOffset(b, board): number` in `src/core/board.ts`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/core/boardGuard.test.ts — GRID-R2 core reads the grid from the state, never from balance.board.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const files = (dir: string): string[] => readdirSync(dir).flatMap(f => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
});

describe('GRID-R2 grid source guard', () => {
  it('GRID-R2 no src/core rule reads balance.board.cols/rows (only board.ts and fixedTerrain templates may)', () => {
    const allowed = ['board.ts', 'balance.ts', 'fixedTerrain.ts'];
    const hits = files('src/core').filter(f => !allowed.some(a => f.endsWith(a)))
      .filter(f => /\b(b|balance)\.board\b|=\s*(b|balance)\.board\b/.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
```
Add to `tests/core/board.test.ts`:
```ts
import { createSim } from '../../src/core';
it('GRID-R4 a run on an 11 grid starts the snake at the same place relative to the centre', () => {
  const b = parseBalance(raw);
  const s = createSim(b, { seed: 1, level: 1 }).snapshot();
  expect(s.board).toEqual({ cols: 11, rows: 11 });
  expect(s.snake).toEqual([{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }, { x: 2, y: 5 }]); // 17-grid start [8,8]..[5,8] shifted by -3
  const s26 = createSim(b, { seed: 1, level: 26 }).snapshot();
  expect(s26.snake[0]).toEqual({ x: 8, y: 8 });
});
```
(Check `createSim`'s real option names in `src/core/sim.ts`; use them.)

- [ ] **Step 2: Run** both files → FAIL (guard lists ~19 files; `board` missing on snapshot).

- [ ] **Step 3: Implement**
- `types.ts`: add `board: BoardSize` to `SimState` and `SimSnapshot`; add the event `| { type: 'boardResized'; cols: number; rows: number; offset: number }` (used in Task 4).
- `board.ts`: `export const startOffset = (b: Balance, board: BoardSize): number => (board.cols - b.board.cols) / 2;` (17-grid authored coordinates → current grid; negative on small grids).
- `sim.ts` init: `const board = boardSize(b, level); const o = startOffset(b, board); const snake = b.snake.start.map(([x, y]) => ({ x: x + o, y: y + o }));` and put `board` in the state literal; `snapshotOf` adds `board: { ...s.board }`.
- Each call site: replace `b.board.cols` / `b.board.rows` / `balance.board` / `{ cols, rows } = b.board` with `s.board` (same names). Where a function receives only `b` or `ctx` but not the state, thread the state's board in from its caller as a `board: BoardSize` parameter (do not add a global). `fairness/timeline.ts` uses `stateOf(sim).board`.
- `src/core/fairness/escape.ts` keeps its 17 x 17 assertion (test-only fairness search); Task 5 makes its callers use a 17-grid balance.

- [ ] **Step 4: Run** `tests/core/board.test.ts tests/core/boardGuard.test.ts` → PASS; then `npx vitest run tests/core --configLoader native --pool threads --maxWorkers 2` and fix any test that built expectations on 17 x 17 with the shipped balance by passing a balance without `sizeByBiome` (helper in Task 5 if needed now). `npm run typecheck` clean.
- [ ] **Step 5: Commit** `feat(core): sim state owns the grid size; rules read it (GRID-R2, GRID-R4)`

---

### Task 3: Fixed terrain on any grid (GRID-R2 for MEC-019)

**Files:**
- Modify: `src/core/fixedTerrain.ts` (`layoutFor` line 43-48, `checkTemplate` line 68, `parseTerrain` line 96), `src/core/hazards/fixedTerrain.ts` (`applyStartTerrain`, `changeTerrain`)
- Test: `tests/core/fixedTerrainGrid.test.ts`

**Interfaces:**
- Consumes: `boardSize` (Task 1), `startOffset` (Task 2).
- Produces: `layoutFor(set, b, level, seed)` returns tiles in the level's grid coordinates: template tiles (17 x 17 authored, after the variant transform on 17 x 17) shifted by `startOffset(b, boardSize(b, level))`, dropping tiles outside `1..size-2` (outer ring and beyond, MEC-019-R15).

- [ ] **Step 1: Write the failing test**

```ts
// tests/core/fixedTerrainGrid.test.ts
import { describe, expect, it } from 'vitest';
import { parseBalance, withTerrain } from '../../src/core';
import { boardSize } from '../../src/core/board';
import { layoutFor } from '../../src/core/fixedTerrain';
import raw from '../../config/balance.json';
import terrain from '../../config/terrain.json';

const b = withTerrain(parseBalance(raw), terrain);

describe('GRID-R2 fixed terrain on the level grid', () => {
  it('GRID-R2 every level 1..30 layout lies inside the grid and off the outer ring', () => {
    for (let level = 1; level <= 30; level++) for (const seed of [1, 2, 3, 4]) {
      const n = boardSize(b, level).cols;
      for (const t of layoutFor(b.terrainSet!, b, level, seed).tiles) {
        expect(t.x, `L${level} ${t.x},${t.y}`).toBeGreaterThanOrEqual(1);
        expect(t.x).toBeLessThanOrEqual(n - 2);
        expect(t.y).toBeGreaterThanOrEqual(1);
        expect(t.y).toBeLessThanOrEqual(n - 2);
      }
    }
  });
  it('GRID-R2 b1s1 on the 11 grid keeps its row shifted by -3', () => {
    const tiles = layoutFor(b.terrainSet!, b, 1, 1).tiles;
    expect(tiles.map(t => t.y)).toEqual([1, 1, 1, 1, 1]); // authored y 4 → 1
  });
});
```
(If L1's variant can mirror b1s1 top-bottom, assert on the set of `y` values `{1}` or `{9}` instead; b1s1 is left-right symmetric only — read MEC-019-R2.)

- [ ] **Step 2: Run** → FAIL (tiles on 17 coordinates).
- [ ] **Step 3: Implement** in `layoutFor`: after `transform(t.tiles, variant, b.board.cols, b.board.rows)`, map `({x, y, kind}) => ({ x: x + o, y: y + o, kind })` with `o = startOffset(b, boardSize(b, level))` and filter `1 <= x <= n-2 && 1 <= y <= n-2`. Move the per-template design checks that depend on the board (connected, corridor, start area, fraction, free lanes; MEC-019-R10..R13, R16) from "17 x 17 per template" to "per level layout on that level's grid": `parseTerrain` loops levels 1..maxLevel and the variants that level can take, runs `checkTemplate` on the cropped layout with `cols = rows = boardSize(b, level).cols`, and the start cells shifted by `startOffset`. Keep row-length validation against `b.board.cols/rows` (templates stay authored at 17).
- [ ] **Step 4: Run** the new test plus `tests/core/fixedTerrain*.test.ts` → PASS. If a level fails a design check (expected candidates: fraction on 11/13 grids), fix the template in `config/terrain.json` by moving its tiles toward the centre (do not change the checks) and note the change in the commit body.
- [ ] **Step 5: Commit** `feat(core): fixed terrain centred and cropped onto the level grid (GRID-R2)`

---

### Task 4: Grow at a biome change (GRID-R5, GRID-R7)

**Files:**
- Modify: `src/core/board.ts` (`shiftState`), `src/core/transition.ts` (`startLevelUp`)
- Test: `tests/core/boardShift.test.ts`

**Interfaces:**
- Consumes: `SimState.board` (Task 2), `layoutFor` grid coordinates (Task 3).
- Produces: `shiftState(s: SimState, k: number): void` — adds `k` to every board coordinate in the state; event `boardResized {cols, rows, offset}`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/core/boardShift.test.ts
import { describe, expect, it } from 'vitest';
import { createSim, parseBalance } from '../../src/core';
import raw from '../../config/balance.json';

const b = parseBalance(raw);
const cellsOf = (v: unknown, out: { x: number; y: number }[] = []): { x: number; y: number }[] => {
  if (Array.isArray(v)) v.forEach(e => cellsOf(e, out));
  else if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if (typeof o.x === 'number' && typeof o.y === 'number') out.push({ x: o.x, y: o.y });
    Object.values(o).forEach(e => cellsOf(e, out));
  }
  return out;
};

describe('GRID-R5 grow at a biome change', () => {
  it('GRID-R5 L5 -> L6 grows 11 -> 13, shifts everything by +1 and emits boardResized after levelUp', () => {
    const sim = createSim(b, { seed: 7, level: 5 });
    const before = sim.snapshot();
    sim.debugSkipTo?.(6); // use the existing debug level-up helper (MEC-003-R21); if absent, feed mangoes until the level-up
    const after = sim.snapshot();
    expect(after.board).toEqual({ cols: 13, rows: 13 });
    const ev = sim.drainEvents?.() ?? [];
    const iUp = ev.findIndex(e => e.type === 'levelUp'), iRes = ev.findIndex(e => e.type === 'boardResized');
    expect(iRes).toBeGreaterThan(iUp);
    expect(ev[iRes]).toMatchObject({ type: 'boardResized', cols: 13, rows: 13, offset: 1 });
    for (const c of cellsOf(after.snake)) { expect(c.x).toBeGreaterThanOrEqual(0); expect(c.x).toBeLessThan(13); }
    expect(after.snake[0]!.x).toBe(before.snake[0]!.x + 1);
  });
  it('GRID-R5 no resize inside a biome', () => {
    const sim = createSim(b, { seed: 7, level: 6 });
    sim.debugSkipTo?.(7);
    expect(sim.snapshot().board.cols).toBe(13);
  });
  it('GRID-R5 shiftState moves every cell-shaped field of a busy state and nothing leaves the grid', () => {
    // run a long seeded L5 game with the director on so many families hold cells, then skip to L6
    const sim = createSim(b, { seed: 11, level: 5 });
    sim.advance(60_000);
    const before = cellsOf(sim.snapshot());
    sim.debugSkipTo?.(6);
    const after = sim.snapshot();
    for (const c of cellsOf(after)) { expect(c.x).toBeLessThan(13); expect(c.y).toBeLessThan(13); }
    expect(cellsOf(after).length).toBeGreaterThan(0);
    expect(before.length).toBeGreaterThan(0);
  });
});
```
(Use the real API names: read `src/core/sim.ts` for the sim handle — `advance`, the event drain and `debugSkipTo` — and adapt the calls; keep the assertions.)

- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**
`board.ts`:
```ts
/** GRID-R5 add k to every board coordinate held in the state (walks the state so new families are covered automatically). */
export function shiftState(s: SimState, k: number): void {
  const seen = new Set<object>();
  const walk = (v: unknown): void => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) { v.forEach(walk); return; }
    const o = v as Record<string, unknown>;
    if (typeof o.x === 'number' && typeof o.y === 'number' && !('dx' in o)) { o.x += k; o.y += k; }
    for (const [key, val] of Object.entries(o)) if (!SKIP.has(key)) walk(val);
  };
  for (const [key, val] of Object.entries(s)) if (!SKIP.has(key)) walk(val);
}
/** State fields that hold no board cells or hold directions ({x,y} unit vectors). */
const SKIP = new Set(['dir', 'queue', 'rng', 'events', 'board', 'heading']);
```
Before relying on the walker, list every `{x, y}` holder in `SimState` (read `types.ts`) and add any direction-valued field to `SKIP` (e.g. mover directions); the property test must fail if a direction is shifted (add an assertion that `s.dir` is unchanged). The walker only moves `{x, y}` pairs: also find **single-axis coordinates** (e.g. a coconut lane index, a shrink ring index, gate/spike origins stored as numbers, path arrays of numbers) and shift them explicitly after `shiftState` in a `shiftAxisFields(s, k)` helper next to it, each with a line in the property test (create the family state with the director on, then assert the number moved by `k`).
`transition.ts` `startLevelUp`, right after the `levelUp` emit and before `changeTerrain`:
```ts
  // GRID-R5 a new biome may grow the grid: shift every coordinate by k, then the terrain diff runs on the new grid.
  const next = boardSize(b, s.level);
  if (next.cols !== s.board.cols) {
    const k = (next.cols - s.board.cols) / 2;
    shiftState(s, k);
    s.board = next;
    ctx.emit({ type: 'boardResized', cols: next.cols, rows: next.rows, offset: k });
  }
```
- [ ] **Step 4: Run** the new test, `tests/core/fixedTerrainChange.test.ts`, and the determinism tests (`tests/core/fuzz.test.ts -t determinism`) → PASS.
- [ ] **Step 5: Commit** `feat(core): grid grows at a biome change with a coordinate shift (GRID-R5)`

---

### Task 5: Fuzz and fairness harness on the new grids (GRID-R7, GRID-R8)

**Files:**
- Modify: `tests/support/familyFuzz.ts`, `tests/core/hazards/gate.test.ts` (the two `fairness/escape` users), any fuzz test that failed in Task 2-4
- Test: existing suites

**Interfaces:**
- Produces: `fixedGrid17(b: Balance): Balance` in `tests/support/grid.ts` — returns `b` with `board.sizeByBiome` removed (17 x 17 everywhere), for harnesses whose fairness search (`fairness/escape.ts`, MEC-004-R20) is defined on 17 x 17.

- [ ] **Step 1:** Create `tests/support/grid.ts`:
```ts
import type { Balance } from '../../src/core';
/** GRID-R7 harnesses whose escape search is 17 x 17 only (MEC-004-R20) run on the legacy fixed grid. */
export const fixedGrid17 = (b: Balance): Balance => ({ ...b, board: { cols: b.board.cols, rows: b.board.rows } });
```
- [ ] **Step 2:** Wrap the balance in `familyFuzz.ts` and `gate.test.ts` with `fixedGrid17`. Add one new fuzz smoke in `tests/core/fuzz.test.ts` named `GRID-R7 seeded runs across all six grids keep the determinism contract` that runs the existing determinism helper with the shipped balance from levels 1, 6, 11, 16, 21, 26.
- [ ] **Step 3:** `npm test` (full) → all pass except known load timeouts; re-run failing files alone with `--maxWorkers 1` → PASS.
- [ ] **Step 4: Commit** `test: fuzz harness on the per-biome grids (GRID-R7)`

---

### Task 6: Game layer draws on the snapshot grid (GRID-R3)

**Files:**
- Modify: `src/game/layout.ts:13`, `src/game/render/board.ts:57-66`, `src/game/scenes/GameScene.ts` (lines 96-119, 141, 345-349, the `draw` method), `src/game/render/effects.ts:53`, `src/game/render/steerFx.ts:17`, `src/game/art/capyHead.ts:17-20`, `src/game/juice/ScreenFx.ts:15`, `src/game/scenes/HudScene.ts:84`, `src/game/juice/juiceMap.ts:34,115`
- Test: `tests/game/cellPx.test.ts`, update existing tests that call `cellPx(balance)`

**Interfaces:**
- Consumes: `SimSnapshot.board` (Task 2).
- Produces: `cellPx(cols: number): number` (= `BOARD.size / cols`); `setCell(px: number): void` on `Effects`, `SteerFx`, `CapyHead`; `ScreenFx` takes `cell: () => number`; `buildBoardTexture(scene, look, cols)`.

- [ ] **Step 1: Failing test**
```ts
// tests/game/cellPx.test.ts
import { describe, expect, it, vi } from 'vitest';
vi.mock('phaser', () => ({ default: {} }));
import { BOARD, cellPx } from '../../src/game/layout';
describe('GRID-R3 cell px', () => {
  it('GRID-R3 the board keeps its px size; cells scale with the grid', () => {
    expect(cellPx(17)).toBeCloseTo(BOARD.size / 17);
    expect(cellPx(11) * 11).toBeCloseTo(BOARD.size);
  });
});
```
- [ ] **Step 2: Run** → FAIL (signature takes a Balance).
- [ ] **Step 3: Implement**
  - `layout.ts`: `export const cellPx = (cols: number): number => BOARD.size / cols;`
  - `GameScene`: field `private cols = 17;`. In `create`, set `this.cols = this.session.snapshot().board.cols` (or the first snapshot available; read how the scene gets its first snapshot) before building the frame, shadow, clip, `Effects`, `SteerFx`, `CapyHead`. In `draw(snapshot, …)`: `if (snapshot.board.cols !== this.cols) this.onGrid(snapshot.board.cols);` then `const cell = cellPx(this.cols)`. `onGrid(cols)`: set `this.cols`, rebuild the ground texture (`buildBoardTexture(this, this.look, cols)`), redraw frame/clip with the new cell radius, call `setCell(cellPx(cols))` on `effects`, `steer`, `capy`. Every other `cellPx(this.balance)` in the scene becomes `cellPx(this.cols)`.
  - `render/board.ts` `buildBoardTexture(scene, look, cols)` and `groundRects(look, cols, cols, cellPx(cols))`.
  - `Effects` / `SteerFx`: make `cell` a private mutable field and add `setCell(px: number): void { this.cell = px; }`.
  - `CapyHead`: store `cfg`; `setCell(px) { this.base = (px * this.cfg.headCellScale) / CAPY_SIZES.board; }`.
  - `ScreenFx`: constructor param `cell: () => number`; use `this.cell()` where `this.cell` was used. `HudScene:84` passes `() => cellPx(this.gameScene.snapshot()?.board.cols ?? this.balance.board.cols)`.
  - `juiceMap.ts`: `boardCentre` and the golden burst read `ctx.board` (add `board: BoardSize` to the juice context, filled from the snapshot where the context is built).
  - Rigs: `HazardRigLayer.sync` already takes `cell`; check `SnakeRig` for a construction-time cell and give it the same `setCell` if it has one.
- [ ] **Step 4: Run** `npx vitest run tests/game --configLoader native --pool threads --maxWorkers 2` → PASS (update tests that passed a Balance to `cellPx`). `npm run typecheck` clean.
- [ ] **Step 5: Commit** `feat(game): board drawing follows the snapshot grid (GRID-R3)`

---

### Task 7: Zoom-out at a biome change (GRID-R6)

**Files:**
- Create: `src/game/render/resizeView.ts`
- Modify: `config/balance.json` (`ui.board.resizeMs: 400`), `src/core/balance.ts` (spec for `ui.board.resizeMs: 'int+'`), `src/game/scenes/GameScene.ts` (`onGrid`)
- Test: `tests/game/resizeView.test.ts`

**Interfaces:**
- Consumes: `onGrid(cols)` (Task 6).
- Produces: `resizeView(size: number, oldCols: number, newCols: number, t: number): { scale: number; offset: number }` — container scale about the board centre so that at `t = 0` every old cell is where it was, and at `t = 1` scale 1 / offset 0.

- [ ] **Step 1: Failing test**
```ts
// tests/game/resizeView.test.ts
import { describe, expect, it } from 'vitest';
import { resizeView } from '../../src/game/render/resizeView';

describe('GRID-R6 zoom-out at a biome change', () => {
  it('GRID-R6 at t=0 an old cell centre stays where it was; at t=1 the view is identity', () => {
    const size = 340, a = 11, n = 13, x = 4; // a cell at old x=4 becomes new x=5 (shift +1)
    const v0 = resizeView(size, a, n, 0);
    const newPx = (x + 1 + 0.5) * (size / n) * v0.scale + v0.offset;
    expect(newPx).toBeCloseTo((x + 0.5) * (size / a));
    expect(resizeView(size, a, n, 1)).toEqual({ scale: 1, offset: 0 });
  });
});
```
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**
```ts
// GRID-R6 board container transform for the zoom-out after the grid grows (pure).
export function resizeView(size: number, oldCols: number, newCols: number, t: number): { scale: number; offset: number } {
  const k = Math.min(1, Math.max(0, t));
  const scale = 1 + (newCols / oldCols - 1) * (1 - k);
  return { scale, offset: k >= 1 ? 0 : (size / 2) * (1 - scale) };
}
```
`GameScene.onGrid(cols)`: `const from = this.cols` (before updating) and, unless `this.reduced`, run a tween over `balance.ui.board.resizeMs` with `Phaser.Math.Easing.Cubic.Out` whose `onUpdate(t)` sets `this.board.setScale(v.scale).setPosition(BOARD.x + v.offset, BOARD.y + v.offset)` from `resizeView(BOARD.size, from, cols, t)`; on complete set scale 1 and position `BOARD.x, BOARD.y`. The board clip mask stays at the board rect, so the new outer ring slides in from the edges. The frame/border is not scaled.
- [ ] **Step 4: Run** the test → PASS; typecheck.
- [ ] **Step 5: Commit** `feat(game): board zooms out when the grid grows (GRID-R6)`

---

### Task 8: Real verification and docs

**Files:**
- Modify: `docs/specs/mechanics/MEC-003-levels-biomes.md` (board size rule, `boardResized` in the R7 chain), `docs/specs/mechanics/MEC-019-terrain.md` (templates centred/cropped per grid), `docs/GDD.md` §5.1 (grid per biome), `docs/CODEMAP.md` (`src/core/board.ts`, `render/resizeView.ts`), `docs/PLAYTEST.md`, `CHANGELOG.md`, `docs/STATUS.md`, `docs/README.md` (spec status row stays Draft until S2)

- [ ] **Step 1: Headless screenshots** (dev server on a free port, e.g. `npx vite --port 5175 --strictPort`), into `tmp/qa/s1/`:
  `node tools/qa/shot.mjs size:360,640,2 "go:http://localhost:5175/?debug=1&level=<L>" wait:15000 tap:180,567 wait:2500 tap:180,567 wait:2000 shot:tmp/qa/s1/L<L>.png` for L = 1, 6, 11, 16, 21, 26, and a transition capture at L5 using the debug `+1` button (find its rect in HudScene) with shots at +100 ms, +250 ms, +600 ms. Check by eye: cells fill the 340 px board, nothing outside the frame, rigs scaled to cells, snake centred, zoom-out continuous.
- [ ] **Step 2: Device check (owner)**: dev server with `--host`, owner opens `?debug=1&level=1` and `&level=26` on the Redmi 12; record FPS and rig count per grid with the CDP script used on 2026-12-01 (PLAYTEST "How to capture" + that entry).
- [ ] **Step 3: Docs** as listed; PLAYTEST entry `2026-12-xx — S1 grid per biome` with the screenshots list, FPS numbers and open issues.
- [ ] **Step 4: Full** `npm test` then `npm run typecheck` (sequential) → pass.
- [ ] **Step 5: Commit** `docs: S1 grid per biome specs, QA record and status`; merge `feat/grid-per-biome` into `version/v0.4` with `--no-ff`; refresh GitNexus in the background from the main checkout.
