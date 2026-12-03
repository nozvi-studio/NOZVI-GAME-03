# Lab Rigs Slice 1 (Board Rig Layer + Pickups) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Draw the mango, golden mango, Mango Rain mangoes and energy orbs with the animation-lab Rigby2D rigs through a new batched `BoardRigLayer`, with no FPS regression on the Redmi 12.

**Architecture:** Pure pose models (`boardRigModel.ts`, `pickupRigModel.ts`, no Phaser) turn the sim snapshot plus a small ghost list into per-key poses with indexed tracks; `BoardRigLayer` (`boardRig.ts`) applies them to detached Rigby2D skeletons (`timeScale = 0`) drawn by one `RigBatch` Extern per depth group; the procedural renderers skip only the items a rig actually draws.

**Tech Stack:** TypeScript strict, Phaser 3, vendored Rigby2D runtime `src/game/vendor/rigby2d/rigby2d-phaser-0.5.1.mjs`, Vitest (`--configLoader native --pool threads --maxWorkers 2` on Windows).

**Spec:** `docs/superpowers/specs/2026-12-03-lab-rigs-port-design.md` (RIG-BOARD-R1..R12, ANIM-PICKUP-R1..R6, §8 verification).

## Global Constraints

- Branch `feat/lab-rigs-pickups` from `version/v0.4`; merge back with `git merge --no-ff` after `npm test` and `npm run typecheck` pass (run sequentially) and the device gate passes.
- English only in code, comments, docs, commits. Conventional Commits.
- `src/core/` stays Phaser-free; no core rule change in this slice. No new dependency.
- No magic numbers: tuning lives in `config/balance.json` (`ui.boardRig`, `ui.pickupRig`), declared and validated in `src/core/balance.ts`.
- Requirement IDs (`RIG-BOARD-Rn`, `ANIM-PICKUP-Rn`) in test names and a one-line comment at each main implementing function.
- All rig tracks sample **sim seconds** (`snapshot.timeMs / 1000`); never wall-clock.
- **Never call `setSkin`** on a pooled skeleton (the runtime shares one skeleton definition per key).
- Rig files are copied **unchanged** from `D:\Working\ASOL\NOZVI\rigby-animal-kit\animation-lab\public\rigs\<id>\` (json sha256 prefixes: mango `351e13de3640`, golden `fc2aebc9b3d2`, orb `e596c29806f3`).
- Before editing a symbol run GitNexus `context`; run `impact` when an exported signature changes (`node .gitnexus/run.cjs context <name>` / `impact <name>`).
- Tests while working: `npx vitest run <file> --configLoader native --pool threads --maxWorkers 2`. Full suite only before commit/merge.
- Preserve CRLF line endings of existing files.

## Blast radius (GitNexus `impact`, 2026-12-03)

| Symbol | Direct callers | Risk | Notes |
|---|---|---|---|
| `drawRigBatch` (`art/rigBatch.ts`) | 1 (`RigBatch.render`, used by `HazardRigLayer`) | LOW | New optional pass/group fields default to today's `(y, x)` order. |
| `drawMango` (`render/mango.ts`) | 1 (`GameScene.draw`) | LOW | New optional `rigged` arg; rotten rocks always drawn. |
| `drawSkillObjects` (`render/skills.ts`) | 1 (`GameScene.draw`) | LOW | New optional `rigged` set; snip wall always drawn. |
| `GameScene` (draw, handleEvents, startRun, recolor, onGrid, SHUTDOWN, preload, FPS text) | 18 importers of the scene module | MEDIUM | Wiring only; flows `draw`/`update` (12/11 processes) touched at one call each. |
| `Balance` type (`core/balance.ts`) | many readers | LOW | Additive keys `ui.boardRig`, `ui.pickupRig`. |

## File structure

| File | Responsibility |
|---|---|
| `src/game/art/rigBatch.ts` (modify) | `drawRigBatch` gains draw passes with a slot `skip` filter and optional atlas grouping. |
| `src/game/art/boardRigModel.ts` (create) | Pure shared types (`BoardRigPose`, `RigTrack`), ramps (`smooth01`, `rampIn`, `rampOut`), admission (`admitPoses`). |
| `src/game/art/pickupRigModel.ts` (create) | Pure pickup poses: live items from the snapshot, ghost list from events, ghost poses. |
| `src/game/art/boardRig.ts` (create) | Phaser `BoardRigLayer`: preload/isLoaded per kind, pool, track/mix application, batches per group, reset/destroy/shift, rigged-key sets. |
| `src/game/render/mango.ts`, `src/game/render/skills.ts` (modify) | Skip items drawn by a rig; ripeness arc only on the procedural path. |
| `src/game/scenes/GameScene.ts`, `src/game/scenes/BootScene.ts` (modify) | Preload, layer wiring, events, lifecycle, FPS readout. |
| `src/core/balance.ts`, `config/balance.json` (modify) | `ui.boardRig`, `ui.pickupRig`. |
| `public/rigs/{mango,golden,orb}/` (create) | Rig assets copied from the lab. |
| `tests/game/rigBatch.test.ts` (modify), `tests/game/boardRigModel.test.ts`, `tests/game/pickupRigModel.test.ts`, `tests/game/boardRigLayer.test.ts` (create), `tests/game/mango.test.ts` (modify), `tests/core/balance*.test.ts` (as needed) | Tests. |

Clarification of RIG-BOARD-R7 used by this plan (spec wording kept): `maxLive` caps the skeletons **drawn** per batch (over the cap → that key is not rigged and its procedural art draws); `maxApply` caps `state.apply` calls per frame per batch (idle poses beyond it keep their last applied pose = frozen). Both live in `ui.boardRig`. The spec line is updated in Task 7.

---

### Task 0: Tile-cost probe on the Redmi 12 (throwaway, lead-run, not merged)

Purpose (spec §8): confirm before the API locks that ice/mud skeletons with slot masks on top of a full biome 3 board stay inside the FPS gate.

**Files (on throwaway branch `spike/tile-rig-probe` from `version/v0.4`, never merged):**
- Create: `public/rigs/ice/*`, `public/rigs/mud/*` (copied from the lab)
- Modify: `src/game/scenes/GameScene.ts` (debug-only probe block)

- [ ] **Step 1: Branch and copy assets**

```bash
git checkout -b spike/tile-rig-probe version/v0.4
mkdir -p public/rigs/ice public/rigs/mud
cp ../rigby-animal-kit/animation-lab/public/rigs/ice/ice.{json,atlas,png} public/rigs/ice/
cp ../rigby-animal-kit/animation-lab/public/rigs/mud/mud.{json,atlas,png} public/rigs/mud/
```

- [ ] **Step 2: Add the debug probe** (in `GameScene`, guarded by `?debug=1&rigProbe=1`): preload `rig/ice`, `rig/mud` with `(this.load as any).rigby(key, 'rigs/<id>/<id>.json', 'rigs/<id>/<id>.atlas')`; after `create()` build one `createRigBatch(this)` inserted at `this.board.getIndex(this.layers.ground) + 1`; make 15 `ice` and 20 `mud` skeletons (10 cells × 2 skeletons = worst case without the two-pass skip) with `batch.make('rig/ice', 'idle', true)`, `timeScale = 0`, placed on cells `(i % cols, 2 + floor(i / cols))`, scale `cellPx(cols) / 148`. In `draw()` for every probe skeleton: `tracks[0].time = (snapshot.timeMs / 1000 + i * 0.73) % 3`, `state.apply(skeleton, pose)`, then hide every slot whose name ends in `_b0|_b1|_b2|_c0|_c1|_c2|shine_b|shine_c` (ice) or `bub_b*|bub_c*|pop_b*|pop_c*` (mud) by setting `pose.attachment[i] = null`.

- [ ] **Step 3: Capture baseline and probe on the device** at `?debug=1&level=15` (biome 3 full blueprint), same phone, same brightness, Reduce Motion off, 60 s each, no other tab active. Use adb + CDP (memory note "device-profiling"): `adb forward tcp:9333 localabstract:chrome_devtools_remote`, then a Node 24 script in the scratchpad that connects to the game tab and every 16 ms runs `Runtime.evaluate("window.__game.loop.delta")`, collecting 60 s of samples. Report p50/p95 frame ms and mean fps for: baseline (`version/v0.4`), probe (`rigProbe=1`).

- [ ] **Step 4: Decide.** Pass when probe p95 ≤ baseline p95 × 1.10. Record numbers in `docs/PLAYTEST.md` (new dated entry, 3 lines) on `version/v0.4` later in Task 7. If it fails: stop, report to the owner with the numbers, and propose the S6 idle-pose cache before slice 2; slice 1 may continue (pickups add ≤ ~25 skeletons).

- [ ] **Step 5: Discard** `git checkout version/v0.4 && git branch -D spike/tile-rig-probe` (after copying the numbers).

---

### Task 1: Batch draw passes, slot skip and atlas grouping (RIG-BOARD-R3/R4/R5 batch side)

**Files:**
- Modify: `src/game/art/rigBatch.ts`
- Test: `tests/game/rigBatch.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface BatchPass { pass: number; skip: ((slot: number) => boolean) | null }
  export interface BatchRig { /* existing fields */ passes?: readonly BatchPass[]; group?: string }
  // BatchDeps.drawSkeleton now: (skel, pose, tex, emit, opts: { tint: number[]; skip?: ((slot: number, att: unknown) => boolean) | null }) => void
  ```
  `drawRigBatch` draws every `(rig, pass)` entry sorted by `pass`, then `y`, then `group ?? ''`, then `x`. A rig without `passes` draws once as pass 0 with no skip.

- [ ] **Step 1: Write failing tests** (append to `tests/game/rigBatch.test.ts`, reusing its `fakeDeps()` and `rig()` helpers; extend the fake `drawSkeleton` to record `opts.skip`):

```ts
describe('RIG-BOARD-R3/R5 passes', () => {
  it('RIG-BOARD-R3 draws all pass-0 entries before any pass-1 entry, then by row', () => {
    const { deps, calls } = fakeDeps();
    const a = rig('a', { y: 50, passes: [{ pass: 0, skip: null }, { pass: 1, skip: null }] });
    const b = rig('b', { y: 10, passes: [{ pass: 0, skip: null }, { pass: 1, skip: null }] });
    drawRigBatch(deps, [a, b], { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 100, 100, 1, false);
    expect(calls.filter(c => c.startsWith('skel:'))).toEqual(['skel:b', 'skel:a', 'skel:b', 'skel:a']);
  });
  it('RIG-BOARD-R5 passes the pass skip filter to drawSkeleton', () => {
    const { deps, skips } = fakeDeps();
    const under = (s: number): boolean => s !== 0;
    drawRigBatch(deps, [rig('m', { passes: [{ pass: 0, skip: under }] })], { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 100, 100, 1, false);
    expect(skips).toEqual([under]);
  });
  it('RIG-BOARD-R4 groups by atlas inside a row only when group is set; rock/fence order is unchanged', () => {
    const { deps, calls } = fakeDeps();
    const m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    drawRigBatch(deps, [rig('orb1', { x: 0, group: 'orb' }), rig('mango', { x: 10, group: 'mango' }), rig('orb2', { x: 20, group: 'orb' })], m, 100, 100, 1, false);
    expect(calls.filter(c => c.startsWith('skel:'))).toEqual(['skel:mango', 'skel:orb1', 'skel:orb2']);
    calls.length = 0;
    drawRigBatch(deps, [rig('r2', { x: 20 }), rig('r1', { x: 0 })], m, 100, 100, 1, false);
    expect(calls.filter(c => c.startsWith('skel:'))).toEqual(['skel:r1', 'skel:r2']);
  });
  it('RIG-BOARD-R3 returns the number of drawn entries (rig x pass)', () => {
    const { deps } = fakeDeps();
    const n = drawRigBatch(deps, [rig('m', { passes: [{ pass: 0, skip: null }, { pass: 1, skip: null }] })], { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 100, 100, 1, false);
    expect(n).toBe(2);
  });
});
```
In `fakeDeps()` add `const skips: unknown[] = [];`, push `opts?.skip` inside `drawSkeleton` when it is defined, and return `skips`.

- [ ] **Step 2: Run, expect FAIL** — `npx vitest run tests/game/rigBatch.test.ts --configLoader native --pool threads --maxWorkers 2` → the new tests fail (order / skips).

- [ ] **Step 3: Implement** in `src/game/art/rigBatch.ts`:

```ts
export interface BatchPass { pass: number; skip: ((slot: number) => boolean) | null }
export interface BatchRig {
  x: number; y: number; scaleX: number; scaleY: number; rotation: number; alpha: number;
  visible: boolean; flipX: boolean; flipY: boolean; skeleton: unknown; pose: unknown;
  /** RIG-BOARD-R3/R5 draw passes; absent = one pass 0 without a skip filter. */
  passes?: readonly BatchPass[];
  /** RIG-BOARD-R4 atlas group: entries of one row are grouped by it to avoid texture flushes. */
  group?: string;
}
type DrawSkeleton = (skel: unknown, pose: unknown, tex: unknown, emit: RigbyEmit, opts: { tint: number[]; skip?: ((slot: number, att: unknown) => boolean) | null }) => void;
export interface BatchDeps {
  renderer: Pick<RigbyBatchRenderer, 'attributes' | 'beginMatrix' | 'use' | 'emit' | 'end'>;
  drawSkeleton: DrawSkeleton;
  textures: (rig: BatchRig) => unknown;
  saveGl: () => unknown;
  restoreGl: (saved: unknown) => void;
}
interface Entry { r: BatchRig; pass: number; skip: ((slot: number) => boolean) | null }
const entries: Entry[] = [];
const ONE_PASS: readonly BatchPass[] = [{ pass: 0, skip: null }];
const byEntry = (p: Entry, q: Entry): number =>
  p.pass - q.pass || p.r.y - q.r.y || (p.r.group ?? '').localeCompare(q.r.group ?? '') || p.r.x - q.r.x;
```
In `drawRigBatch` replace the `order` build/sort with: for each visible rig with alpha > 0 push one `Entry` per `(r.passes ?? ONE_PASS)` item; sort with `byEntry`; loop over entries computing the affine from `e.r` exactly as today and call `deps.drawSkeleton(e.r.skeleton, e.r.pose, deps.textures(e.r), emit, { tint, skip: e.skip })`; return `entries.length`. Keep the PERF-RIG comments. In `RigBatch.render` pass `drawSkeleton: I.drawSkeleton as unknown as DrawSkeleton`.

- [ ] **Step 4: Run, expect PASS** (same command; all old rigBatch tests still pass).
- [ ] **Step 5: Typecheck** `npm run typecheck` → no errors.
- [ ] **Step 6: Commit** `feat(rig): batch draw passes with slot skip and atlas grouping (RIG-BOARD-R3..R5)`

---

### Task 2: Balance keys `ui.boardRig` and `ui.pickupRig` (RIG-BOARD-R11)

**Files:**
- Modify: `src/core/balance.ts` (type near line 167, validator schema near line 363), `config/balance.json` (inside `ui`, after `hazardRig`)
- Test: the existing balance validation test (find with `node .gitnexus/run.cjs query "balance validator schema"`; typically `tests/core/balance.test.ts`)

**Interfaces:**
- Produces (types on `Balance['ui']`):
  ```ts
  boardRig: { maxLive: number; maxApply: number; cellUnits: { mango: number; golden: number; orb: number } };
  pickupRig: {
    appearMs: number; idleMs: { mango: number; golden: number; orb: number }; urgentLoopMs: number;
    urgentLeft: number; orbBlinkLeft: number; mixInMs: number; mixOutMs: number; expireMs: number; expireMixMs: number;
  };
  ```

- [ ] **Step 1: Failing test** — add to the balance test file:

```ts
it('RIG-BOARD-R11 ui.boardRig and ui.pickupRig are declared and validated', () => {
  const b = loadBalance();
  expect(b.ui.boardRig).toEqual({ maxLive: 32, maxApply: 32, cellUnits: { mango: 200, golden: 200, orb: 200 } });
  expect(b.ui.pickupRig).toEqual({ appearMs: 400, idleMs: { mango: 2400, golden: 2400, orb: 2000 }, urgentLoopMs: 600,
    urgentLeft: 0.3, orbBlinkLeft: 0.25, mixInMs: 150, mixOutMs: 120, expireMs: 450, expireMixMs: 200 });
  const bad = structuredClone(rawBalanceJson()); bad.ui.pickupRig.urgentLeft = 2;
  expect(() => parseBalance(bad)).toThrow();
});
```
(Use the file's existing helpers for loading raw JSON and calling `parseBalance`; if named differently, use those names.)

- [ ] **Step 2: Run, expect FAIL** (`b.ui.boardRig` undefined).
- [ ] **Step 3: Implement.** JSON (values from lab `pickupsRig/model.ts`: durations 0.40/2.4/2.0/0.60/0.45 s, `URGENT_FROM 0.7` → 30 % left, orb blink 25 % left, `URGENT_MIX_IN 0.15`, `URGENT_MIX_OUT 0.12`, `EXPIRE_MIX_NO_COUNTDOWN_SEC 0.2`):
```json
"boardRig": { "maxLive": 32, "maxApply": 32, "cellUnits": { "mango": 200, "golden": 200, "orb": 200 } },
"pickupRig": { "appearMs": 400, "idleMs": { "mango": 2400, "golden": 2400, "orb": 2000 }, "urgentLoopMs": 600, "urgentLeft": 0.3, "orbBlinkLeft": 0.25, "mixInMs": 150, "mixOutMs": 120, "expireMs": 450, "expireMixMs": 200 },
```
Type in `Balance['ui']` as in Interfaces; validator entries:
```ts
boardRig: { maxLive: 'int+', maxApply: 'int+', cellUnits: { mango: 'num+', golden: 'num+', orb: 'num+' } },
pickupRig: { appearMs: 'int+', idleMs: { mango: 'int+', golden: 'int+', orb: 'int+' }, urgentLoopMs: 'int+', urgentLeft: 'prob', orbBlinkLeft: 'prob', mixInMs: 'int+', mixOutMs: 'int+', expireMs: 'int+', expireMixMs: 'int+' },
```
- [ ] **Step 4: Run, expect PASS**; `npm run typecheck`.
- [ ] **Step 5: Commit** `feat(balance): ui.boardRig and ui.pickupRig tuning (RIG-BOARD-R11)`

---

### Task 3: Shared pure model — poses, ramps, admission (RIG-BOARD-R1, R7)

**Files:**
- Create: `src/game/art/boardRigModel.ts`
- Test: `tests/game/boardRigModel.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export type BoardRigKind = 'mango' | 'golden' | 'orb';
  export type BoardRigGroup = 'ground' | 'items' | 'movers';
  export interface RigTrack { track: number; anim: string; loop: boolean; timeSec: number; alpha: number;
    mixFrom?: { anim: string; timeSec: number }; mixSec?: number; mixDurSec?: number }
  export interface BoardRigPose { kind: BoardRigKind; group: BoardRigGroup; key: string; x: number; y: number;
    alpha: number; priority: number; settled: boolean; tracks: readonly RigTrack[] }
  export function smooth01(x: number): number;
  export function rampIn(sinceSec: number, durSec: number): number;   // 0 -> 1, smoothstep
  export function rampOut(sinceSec: number, durSec: number): number;  // 1 -> 0, smoothstep
  export interface Admission { drawn: BoardRigPose[]; apply: Set<string> }
  export function admitPoses(poses: readonly BoardRigPose[], maxLive: number, maxApply: number): Admission;
  ```
  `priority`: higher first (ghost 3, appear 2, urgent 1, idle 0); ties row-major (`y`, then `x`). `drawn` = first `maxLive` by that order. `apply` = keys to re-apply this frame: every drawn pose that is not `settled`, plus settled ones in order until `maxApply` total. (`settled` = idle-only pose; non-settled poses always apply, even above `maxApply`, so a clip never freezes mid-way.)

- [ ] **Step 1: Failing tests**

```ts
import { describe, expect, it } from 'vitest';
import { admitPoses, rampIn, rampOut, smooth01, type BoardRigPose } from '../../src/game/art/boardRigModel';

const pose = (key: string, x: number, y: number, priority = 0, settled = true): BoardRigPose =>
  ({ kind: 'mango', group: 'items', key, x, y, alpha: 1, priority, settled, tracks: [] });

describe('RIG-BOARD-R1 ramps', () => {
  it('RIG-BOARD-R1 smooth01 clamps and eases', () => {
    expect(smooth01(-1)).toBe(0); expect(smooth01(2)).toBe(1); expect(smooth01(0.5)).toBe(0.5);
  });
  it('RIG-BOARD-R1 rampIn/rampOut are complementary', () => {
    expect(rampIn(0, 0.15)).toBe(0); expect(rampIn(0.15, 0.15)).toBe(1);
    expect(rampOut(0, 0.12)).toBe(1); expect(rampOut(0.12, 0.12)).toBe(0);
    expect(rampIn(0.06, 0.12) + rampOut(0.06, 0.12)).toBeCloseTo(1);
  });
});

describe('RIG-BOARD-R7 admission', () => {
  it('RIG-BOARD-R7 keeps the highest priority, ties row-major, up to maxLive', () => {
    const a = admitPoses([pose('idleLow', 0, 5), pose('ghost', 9, 9, 3, false), pose('idleHigh', 3, 1), pose('idleHigh2', 1, 1)], 3, 10);
    expect(a.drawn.map(p => p.key)).toEqual(['ghost', 'idleHigh2', 'idleHigh']);
  });
  it('RIG-BOARD-R7 unsettled poses always apply; settled ones only within maxApply', () => {
    const a = admitPoses([pose('g', 0, 0, 3, false), pose('i1', 0, 1), pose('i2', 0, 2)], 10, 2);
    expect([...a.apply]).toEqual(['g', 'i1']);
  });
  it('RIG-BOARD-R7 an unsettled pose applies even when maxApply is exhausted', () => {
    const a = admitPoses([pose('g1', 0, 0, 3, false), pose('g2', 0, 1, 3, false)], 10, 1);
    expect([...a.apply]).toEqual(['g1', 'g2']);
  });
});
```

- [ ] **Step 2: Run, expect FAIL** (module missing).
- [ ] **Step 3: Implement**

```ts
// RIG-BOARD-R1/R7 pure board rig poses, ramps and admission (no Phaser).
export type BoardRigKind = 'mango' | 'golden' | 'orb';
export type BoardRigGroup = 'ground' | 'items' | 'movers';
export interface RigTrack { track: number; anim: string; loop: boolean; timeSec: number; alpha: number;
  mixFrom?: { anim: string; timeSec: number }; mixSec?: number; mixDurSec?: number }
export interface BoardRigPose { kind: BoardRigKind; group: BoardRigGroup; key: string; x: number; y: number;
  alpha: number; priority: number; settled: boolean; tracks: readonly RigTrack[] }

export const smooth01 = (x: number): number => { const u = x <= 0 ? 0 : x >= 1 ? 1 : x; return u * u * (3 - 2 * u); };
export const rampIn = (sinceSec: number, durSec: number): number => smooth01(durSec > 0 ? sinceSec / durSec : 1);
export const rampOut = (sinceSec: number, durSec: number): number => 1 - rampIn(sinceSec, durSec);

export interface Admission { drawn: BoardRigPose[]; apply: Set<string> }
const byPriority = (p: BoardRigPose, q: BoardRigPose): number => q.priority - p.priority || p.y - q.y || p.x - q.x;

/** RIG-BOARD-R7 drawn = top `maxLive` poses; apply = all unsettled + settled ones up to `maxApply` total. */
export function admitPoses(poses: readonly BoardRigPose[], maxLive: number, maxApply: number): Admission {
  const drawn = [...poses].sort(byPriority).slice(0, maxLive);
  const apply = new Set<string>();
  for (const p of drawn) if (!p.settled) apply.add(p.key);
  for (const p of drawn) if (p.settled && apply.size < maxApply) apply.add(p.key);
  return { drawn, apply };
}
```
Note: the `apply` set's iteration order in the test is insertion order (unsettled first, then settled).

- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat(rig): pure board rig pose model and admission (RIG-BOARD-R1, R7)`

---

### Task 4: Pickup pose model (ANIM-PICKUP-R1..R4)

**Files:**
- Create: `src/game/art/pickupRigModel.ts`
- Test: `tests/game/pickupRigModel.test.ts`

**Interfaces:**
- Consumes: `BoardRigPose`, `RigTrack`, `rampIn`, `rampOut` (Task 3); `Balance['ui']['pickupRig']`, `balance.energy.orbLifeMs`, `balance.skills.mangoRain.mangoLifeMs` (Task 2 / existing).
- Produces:
  ```ts
  export interface PickupItem { kind: 'mango' | 'golden' | 'orb'; key: string; x: number; y: number; ageMs: number; lifeMs: number }
  export interface PickupGhost extends PickupItem { startMs: number }
  export function pickupItems(s: SimSnapshot, b: Balance): PickupItem[];
  export function livePickupPose(it: PickupItem, b: Balance): BoardRigPose;
  export function ghostsFromEvents(prev: readonly PickupItem[], events: readonly SimEvent[], s: SimSnapshot, nowMs: number): { ghosts: PickupGhost[]; prev: PickupItem[] };
  export function ghostPose(g: PickupGhost, nowMs: number, b: Balance): BoardRigPose | null; // null once expire + its hold is over
  export function shiftItems<T extends { x: number; y: number; key: string }>(list: readonly T[], k: number): T[];
  ```
  Keys: `pk:<kind>:<x>,<y>` (regular and golden mango, rain mangoes, orbs; a rain mango and an orb never share a cell with the same kind). Rain mangoes use kind `mango`.

Rules implemented (spec ANIM-PICKUP):
- Ages: regular/golden mango `ageMs = mango.ageMs`, `lifeMs = mango.totalMs`; orb `lifeMs = energy.orbLifeMs`, `ageMs = lifeMs − leftMs`; rain `lifeMs = skills.mangoRain.mangoLifeMs`, `ageMs = lifeMs − leftMs`.
- Track 0: `appear` (`timeSec = age`) while `age < appearMs`, else `idle` loop (`timeSec = ((age − appearMs) / 1000) mod idle`).
- Urgency: `sinceUrgent = (age − (1 − urgentLeft) × life) / 1000`; if ≥ 0, track 2 `urgent` loop, `timeSec = sinceUrgent mod urgentLoop`, `alpha = rampIn(sinceUrgent, mixIn)`. Orb: `sinceBlink = (age − (1 − orbBlinkLeft) × life) / 1000`; if ≥ 0, track 3 `urgent_blink`, **same** `timeSec` as track 2, `alpha = rampIn(sinceBlink, mixIn)`.
- Priority: appear 2, urgent 1, idle 0; `settled` only for idle without urgency.
- Ghosts: for each `rotted` / `orbExpired` / `rainMangoExpired` event, take the `prev` item at that cell (kind mango/golden for `rotted`, orb for `orbExpired`, mango for `rainMangoExpired`) and create a ghost with `startMs = nowMs` — **unless** the snapshot has a fixed-terrain cell at that cell in state `warn` (terrain eviction, ANIM-PICKUP-R4). A `boardResized` event in the list shifts `prev` (and is applied in event order before later expiry events) by `event.offset`.
- Ghost pose (`since = (nowMs − startMs)/1000`, `idleAtEnd` from the item's last age): track 0 `expire`, `loop false`, `timeSec = min(since, expire)`, `mixFrom = { anim: 'idle', timeSec: idleAtEnd + since }`, `mixSec = since`, `mixDurSec = expireMix`; tracks 2/3 continue (`timeSec` keeps advancing from their last value + since) with `alpha = lastAlpha × rampOut(since, mixOut)` and are omitted once `since ≥ mixOut`. Priority 3, `settled false`. Returns `null` when `since > expire + 0.05` (after expire's empty last frame).

- [ ] **Step 1: Failing tests** (use `loadBalance()` from `tests/support/balance`; build snapshots as plain objects cast to `SimSnapshot`):

```ts
import { describe, expect, it } from 'vitest';
import type { SimEvent, SimSnapshot } from '../../src/core';
import { ghostPose, ghostsFromEvents, livePickupPose, pickupItems } from '../../src/game/art/pickupRigModel';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const snap = (over: Partial<SimSnapshot>): SimSnapshot =>
  ({ timeMs: 10_000, mango: null, orbs: [], rainMangoes: [], fixedTerrain: { name: null, cells: [] }, ...over }) as unknown as SimSnapshot;
const mango = (ageMs: number, totalMs = 8000, golden = false) => ({ x: 3, y: 4, golden, leftMs: totalMs - ageMs, totalMs, ageMs });
const track = (p: { tracks: readonly { track: number }[] }, n: number) => p.tracks.find(t => t.track === n);

describe('ANIM-PICKUP-R1 items', () => {
  it('ANIM-PICKUP-R1 maps mango, golden, orbs and rain mangoes with their own life', () => {
    const items = pickupItems(snap({ mango: mango(1000, 4000, true), orbs: [{ x: 1, y: 1, leftMs: 6000 }], rainMangoes: [{ x: 2, y: 2, leftMs: 5000 }] }), b);
    expect(items).toEqual([
      { kind: 'golden', key: 'pk:golden:3,4', x: 3, y: 4, ageMs: 1000, lifeMs: 4000 },
      { kind: 'orb', key: 'pk:orb:1,1', x: 1, y: 1, ageMs: b.energy.orbLifeMs - 6000, lifeMs: b.energy.orbLifeMs },
      { kind: 'mango', key: 'pk:mango:2,2', x: 2, y: 2, ageMs: b.skills.mangoRain.mangoLifeMs - 5000, lifeMs: b.skills.mangoRain.mangoLifeMs },
    ]);
  });
});

describe('ANIM-PICKUP-R2 track 0', () => {
  it('ANIM-PICKUP-R2 plays appear for the first appearMs, then idle from frame 0; never track 1', () => {
    const [young] = pickupItems(snap({ mango: mango(200) }), b);
    expect(track(livePickupPose(young!, b), 0)).toMatchObject({ anim: 'appear', loop: false, timeSec: 0.2 });
    const [old] = pickupItems(snap({ mango: mango(400 + 2400 + 100) }), b);
    const t0 = track(livePickupPose(old!, b), 0)!;
    expect(t0.anim).toBe('idle'); expect(t0.timeSec).toBeCloseTo(0.1);
    expect(livePickupPose(old!, b).tracks.some(t => t.track === 1)).toBe(false);
  });
});

describe('ANIM-PICKUP-R3 urgency', () => {
  it('ANIM-PICKUP-R3 no urgent track before 30 % life left', () => {
    const [it0] = pickupItems(snap({ mango: mango(5000) }), b);
    expect(track(livePickupPose(it0!, b), 2)).toBeUndefined();
  });
  it('ANIM-PICKUP-R3 urgent on track 2 from 70 % age with a 0.15 s ramp-in', () => {
    const [it0] = pickupItems(snap({ mango: mango(5600 + 75) }), b);
    const t2 = track(livePickupPose(it0!, b), 2)!;
    expect(t2).toMatchObject({ anim: 'urgent', loop: true });
    expect(t2.timeSec).toBeCloseTo(0.075); expect(t2.alpha).toBeCloseTo(0.5);
  });
  it('ANIM-PICKUP-R3 orb adds urgent_blink on track 3 at 25 % left, same clock as track 2', () => {
    const life = b.energy.orbLifeMs;
    const [orb] = pickupItems(snap({ orbs: [{ x: 0, y: 0, leftMs: life * 0.2 }] }), b);
    const p = livePickupPose(orb!, b);
    expect(track(p, 3)!.anim).toBe('urgent_blink');
    expect(track(p, 3)!.timeSec).toBeCloseTo(track(p, 2)!.timeSec);
  });
});

describe('ANIM-PICKUP-R4 removal matrix', () => {
  const prevItems = pickupItems(snap({ mango: mango(7990), orbs: [{ x: 1, y: 1, leftMs: 10 }] }), b);
  it('ANIM-PICKUP-R4 rotted and orbExpired leave expire ghosts', () => {
    const ev: SimEvent[] = [{ type: 'rotted', x: 3, y: 4, leftRock: false }, { type: 'orbExpired', x: 1, y: 1 }];
    const { ghosts } = ghostsFromEvents(prevItems, ev, snap({}), 10_000);
    expect(ghosts.map(g => g.key)).toEqual(['pk:mango:3,4', 'pk:orb:1,1']);
  });
  it('ANIM-PICKUP-R4 eaten, stolen or displaced items leave no ghost', () => {
    const ev: SimEvent[] = [{ type: 'mangoStolen', x: 3, y: 4 }, { type: 'orbEaten', x: 1, y: 1, gained: 1 }];
    expect(ghostsFromEvents(prevItems, ev, snap({}), 10_000).ghosts).toEqual([]);
  });
  it('ANIM-PICKUP-R4 an orb evicted by a new terrain cell leaves no ghost', () => {
    const s = snap({ fixedTerrain: { name: null, cells: [{ x: 1, y: 1, kind: 'R', state: 'warn', leftMs: 2000 }] } as never });
    expect(ghostsFromEvents(prevItems, [{ type: 'orbExpired', x: 1, y: 1 }], s, 10_000).ghosts).toEqual([]);
  });
  it('ANIM-PICKUP-R4 boardResized before an expiry shifts the remembered cell', () => {
    const ev: SimEvent[] = [{ type: 'boardResized', cols: 13, rows: 13, offset: 1 }, { type: 'rotted', x: 4, y: 5, leftRock: false }];
    const { ghosts } = ghostsFromEvents(prevItems, ev, snap({}), 10_000);
    expect(ghosts[0]).toMatchObject({ x: 4, y: 5, key: 'pk:mango:4,5' });
  });
  it('ANIM-PICKUP-R4 ghost: expire mixed from idle over 0.2 s, urgent ramps out over 0.12 s, gone after expire', () => {
    const { ghosts } = ghostsFromEvents(prevItems, [{ type: 'rotted', x: 3, y: 4, leftRock: true }], snap({}), 10_000);
    const p = ghostPose(ghosts[0]!, 10_100, b)!;
    expect(track(p, 0)).toMatchObject({ anim: 'expire', loop: false, mixDurSec: 0.2 });
    expect(track(p, 0)!.mixSec).toBeCloseTo(0.1);
    expect(track(p, 2)!.alpha).toBeLessThan(1);
    expect(track(ghostPose(ghosts[0]!, 10_130, b)!, 2)).toBeUndefined();
    expect(ghostPose(ghosts[0]!, 10_600, b)).toBeNull();
  });
});
```

- [ ] **Step 2: Run, expect FAIL** (module missing).
- [ ] **Step 3: Implement** `src/game/art/pickupRigModel.ts` following the rules above. Skeleton:

```ts
// ANIM-PICKUP-R1..R4 pure pickup rig poses (mango, golden, rain mango, orb) from the snapshot and expiry events.
import type { Balance, SimEvent, SimSnapshot } from '../../core';
import { rampIn, rampOut, type BoardRigPose, type RigTrack } from './boardRigModel';

export type PickupKind = 'mango' | 'golden' | 'orb';
export interface PickupItem { kind: PickupKind; key: string; x: number; y: number; ageMs: number; lifeMs: number }
export interface PickupGhost extends PickupItem { startMs: number }
const keyOf = (kind: PickupKind, x: number, y: number): string => `pk:${kind}:${x},${y}`;

/** ANIM-PICKUP-R1 items with their age and life (ms). */
export function pickupItems(s: SimSnapshot, b: Balance): PickupItem[] {
  const out: PickupItem[] = [];
  const m = s.mango;
  if (m) { const kind = m.golden ? 'golden' : 'mango'; out.push({ kind, key: keyOf(kind, m.x, m.y), x: m.x, y: m.y, ageMs: m.ageMs, lifeMs: m.totalMs }); }
  const orbLife = b.energy.orbLifeMs, rainLife = b.skills.mangoRain.mangoLifeMs;
  for (const o of s.orbs) out.push({ kind: 'orb', key: keyOf('orb', o.x, o.y), x: o.x, y: o.y, ageMs: orbLife - o.leftMs, lifeMs: orbLife });
  for (const r of s.rainMangoes) out.push({ kind: 'mango', key: keyOf('mango', r.x, r.y), x: r.x, y: r.y, ageMs: rainLife - r.leftMs, lifeMs: rainLife });
  return out;
}

interface Urgency { timeSec: number; t2: number; t3: number | null }
/** ANIM-PICKUP-R3 shared urgency clock (seconds since 70 % age) and per-track ramp weights; null while calm. */
function urgency(it: PickupItem, b: Balance): Urgency | null {
  const c = b.ui.pickupRig, since = (it.ageMs - (1 - c.urgentLeft) * it.lifeMs) / 1000;
  if (since < 0) return null;
  const mixIn = c.mixInMs / 1000, sinceBlink = (it.ageMs - (1 - c.orbBlinkLeft) * it.lifeMs) / 1000;
  return { timeSec: since % (c.urgentLoopMs / 1000), t2: rampIn(since, mixIn),
    t3: it.kind === 'orb' && sinceBlink >= 0 ? rampIn(sinceBlink, mixIn) : null };
}
const loops = (u: Urgency, scale = 1, advance = 0, loopSec = 0.6): RigTrack[] => {
  const t = (u.timeSec + advance) % loopSec;
  const list: RigTrack[] = [{ track: 2, anim: 'urgent', loop: true, timeSec: t, alpha: u.t2 * scale }];
  if (u.t3 !== null) list.push({ track: 3, anim: 'urgent_blink', loop: true, timeSec: t, alpha: u.t3 * scale });
  return list;
};
const idleTime = (it: PickupItem, b: Balance): number =>
  ((it.ageMs - b.ui.pickupRig.appearMs) / 1000) % (b.ui.pickupRig.idleMs[it.kind] / 1000);

/** ANIM-PICKUP-R2/R3 live pose. */
export function livePickupPose(it: PickupItem, b: Balance): BoardRigPose {
  const c = b.ui.pickupRig, u = urgency(it, b), appearing = it.ageMs < c.appearMs;
  const t0: RigTrack = appearing
    ? { track: 0, anim: 'appear', loop: false, timeSec: it.ageMs / 1000, alpha: 1 }
    : { track: 0, anim: 'idle', loop: true, timeSec: idleTime(it, b), alpha: 1 };
  return { kind: it.kind, group: 'items', key: it.key, x: it.x, y: it.y, alpha: 1,
    priority: appearing ? 2 : u ? 1 : 0, settled: !appearing && !u,
    tracks: [t0, ...(u ? loops(u, 1, 0, c.urgentLoopMs / 1000) : [])] };
}

const EXPIRY: Partial<Record<SimEvent['type'], readonly PickupKind[]>> = { rotted: ['mango', 'golden'], orbExpired: ['orb'], rainMangoExpired: ['mango'] };

/** ANIM-PICKUP-R4 expire ghosts from this frame's events (event order; boardResized shifts what was remembered). */
export function ghostsFromEvents(prev: readonly PickupItem[], events: readonly SimEvent[], s: SimSnapshot, nowMs: number): { ghosts: PickupGhost[]; prev: PickupItem[] } {
  let items = [...prev];
  const ghosts: PickupGhost[] = [];
  for (const e of events) {
    if (e.type === 'boardResized') { items = shiftItems(items, e.offset); continue; }
    const kinds = EXPIRY[e.type];
    if (!kinds || !('x' in e)) continue;
    const ex = (e as { x: number }).x, ey = (e as { y: number }).y;
    const evicted = s.fixedTerrain.cells.some(c => c.x === ex && c.y === ey && c.state === 'warn');
    const hit = items.find(i => i.x === ex && i.y === ey && kinds.includes(i.kind));
    if (hit && !evicted) ghosts.push({ ...hit, startMs: nowMs });
  }
  return { ghosts, prev: items };
}

/** ANIM-PICKUP-R4 expire ghost pose; null once expire has finished. */
export function ghostPose(g: PickupGhost, nowMs: number, b: Balance): BoardRigPose | null {
  const c = b.ui.pickupRig, since = (nowMs - g.startMs) / 1000, expire = c.expireMs / 1000;
  if (since > expire + 0.05) return null;
  const u = urgency(g, b), mixOut = c.mixOutMs / 1000;
  const tracks: RigTrack[] = [{ track: 0, anim: 'expire', loop: false, timeSec: Math.min(since, expire), alpha: 1,
    mixFrom: { anim: 'idle', timeSec: idleTime(g, b) + since }, mixSec: since, mixDurSec: c.expireMixMs / 1000 }];
  if (u && since < mixOut) tracks.push(...loops(u, rampOut(since, mixOut), since, c.urgentLoopMs / 1000));
  return { kind: g.kind, group: 'items', key: g.key, x: g.x, y: g.y, alpha: 1, priority: 3, settled: false, tracks };
}

export function shiftItems<T extends { x: number; y: number; key: string }>(list: readonly T[], k: number): T[] {
  return list.map(i => { const x = i.x + k, y = i.y + k; return { ...i, x, y, key: i.key.replace(/:\d+,\d+$/, `:${x},${y}`) }; });
}
```
If `SimSnapshot.fixedTerrain.cells` items do not have `state: 'warn'` exactly, run `node .gitnexus/run.cjs context FixedTerrainCell` and use the real warn state literal.

- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat(rig): pickup rig pose model with urgency and expire ghosts (ANIM-PICKUP-R1..R4)`

---

### Task 5: `BoardRigLayer` (RIG-BOARD-R2, R4, R6..R10, R12 layer side)

**Files:**
- Create: `src/game/art/boardRig.ts`
- Test: `tests/game/boardRigLayer.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 3, 4; `createRigBatch` (`art/rigBatch.ts`).
- Produces:
  ```ts
  export const BOARD_RIG_REGISTRY: Record<BoardRigKind, { key: string; skeleton: string; atlas: string }>;
  // mango: { key: 'rig/mango', skeleton: 'rigs/mango/mango.json', atlas: 'rigs/mango/mango.atlas' } (same for golden, orb)
  export class BoardRigLayer {
    static isWebGL(scene: Phaser.Scene): boolean;
    static preload(scene: Phaser.Scene, kinds: readonly BoardRigKind[]): boolean;
    static loadedKinds(scene: Phaser.Scene, kinds: readonly BoardRigKind[]): Set<BoardRigKind>;
    constructor(scene: Phaser.Scene, board: Phaser.GameObjects.Container, anchors: Partial<Record<BoardRigGroup, Phaser.GameObjects.GameObject>>, balance: Balance, kinds: ReadonlySet<BoardRigKind>);
    onEvents(events: readonly SimEvent[], snapshot: SimSnapshot): void;   // ghosts + boardResized shift, event order
    sync(snapshot: SimSnapshot, cell: number): void;                      // pose, admit, apply, place
    /** keys drawn by a rig this frame; procedural renderers skip them */
    readonly rigged: ReadonlySet<string>;
    get liveCount(): number; get fallbackCount(): number;
    reset(): void; destroy(): void;
  }
  ```
  `rigged` holds `pk:<kind>:<x>,<y>` keys of live items drawn (ghost keys too).

Behaviour:
- `onEvents` keeps `prev` (last frame's `pickupItems`) and the ghost list; calls `ghostsFromEvents(prev, events, snapshot, snapshot.timeMs)`, appends ghosts, replaces `prev` with the shifted list. Ghosts on `reset()` are cleared.
- `sync`: `items = pickupItems(snapshot, b)` filtered to loaded `kinds`; poses = live poses (skip a live item whose key has a ghost) + non-null ghost poses (drop finished ghosts); `admitPoses(poses, b.ui.boardRig.maxLive, b.ui.boardRig.maxApply)`; for each drawn pose get/make a pooled slot by key (recycle wrong-kind slot like `HazardRigLayer.slotFor`), apply tracks if the key is in `apply`, place `setPosition((x + 0.5) * cell, (y + 0.5) * cell)`, `setScale(cell / cellUnits[kind])`, `setAlpha(pose.alpha)`, `setVisible(true)`, set `rig.group = kind` (BatchRig `group`); hide and spare everything not drawn; `rigged` = drawn keys; `fallbackCount = poses.length − drawn.length`; set `prev = items` at the end.
- Track application (RIG-BOARD-R2), per pose track `t`:
  ```ts
  const st = rig.state as unknown as StateApi; // { tracks: (Entry | undefined)[]; setAnimation(skel, track, name, loop, mix): Entry | null; clearTrack(i): void; apply(skel, pose): void }
  let e = st.tracks[t.track];
  if (t.mixFrom && (!e || (e.animation !== t.anim && e.animation !== t.mixFrom.anim))) e = st.setAnimation(rig.skeleton, t.track, t.mixFrom.anim, true, 0) ?? undefined;
  if (!e || e.animation !== t.anim || e.looping !== t.loop) e = st.setAnimation(rig.skeleton, t.track, t.anim, t.loop, t.mixDurSec ?? 0) ?? undefined;
  if (e) {
    e.time = t.timeSec; e.alpha = t.alpha;
    if (t.mixFrom && e.previous) { e.previous.time = t.mixFrom.timeSec; e.mixTime = t.mixSec ?? 0; if ((t.mixSec ?? 0) >= (t.mixDurSec ?? 0)) e.previous = null; }
  }
  ```
  then `clearTrack(i)` for every index in `st.tracks` not in the pose, then `st.apply(rig.skeleton, rig.pose)`. A slot taken from `spare` first clears all tracks.
- Batches: one per group, created lazily with `createRigBatch(scene).setName('board-rig-<group>')` and inserted with `board.addAt(batch, board.getIndex(anchors[group]) + 1)`; a group with no anchor is never created.
- `preload` queues only the given kinds and only on WebGL with `scene.load.rigby` present (same guards as `HazardRigLayer.preload`).

- [ ] **Step 1: Failing tests** — mock Phaser and `rigBatch` exactly like `tests/game/hazardRigLayer.test.ts`, but make the fake rig's `state` a small fake with `tracks`, `setAnimation(skel, track, name, loop, mix)` (stores `{ animation: name, looping: loop, time: 0, alpha: 1, mixTime: 0, mixDuration: mix, previous: <old entry if mix > 0> }`), `clearTrack(i)` and a counting `apply`. Tests:

```ts
describe('RIG-BOARD-R2 track application', () => {
  it('RIG-BOARD-R2 ANIM-PICKUP-R3 sets indexed tracks 0 and 2 with time and alpha, clears others', () => { /* snapshot with mango age 5675 of 8000: expect tracks[0].animation 'idle', tracks[2].animation 'urgent' alpha≈0.5, tracks[1] undefined */ });
  it('RIG-BOARD-R2 ANIM-PICKUP-R4 expire mixes from idle: previous kept until mixDur, then dropped', () => { /* sync live, onEvents rotted, sync at +100 ms: tracks[0].animation 'expire', previous.animation 'idle', mixTime≈0.1; sync at +250 ms: previous null */ });
  it('RIG-BOARD-R2 a reused pooled rig starts with no leftover tracks', () => { /* orb with tracks 2/3, then it disappears, a new mango reuses? (different kind -> new rig); same kind: orb A gone, orb B appears young -> tracks 2/3 cleared */ });
});
describe('RIG-BOARD-R7/R12 admission and counts', () => {
  it('RIG-BOARD-R7 over maxLive the lowest priority keys are not rigged and count as fallback', () => { /* balance copy with maxLive 1, mango + 2 orbs: rigged size 1, fallbackCount 2 */ });
});
describe('RIG-BOARD-R9 lifecycle', () => {
  it('RIG-BOARD-R9 reset clears ghosts and hides all rigs', () => {});
  it('RIG-BOARD-R9 boardResized shifts a pending ghost by the offset', () => {});
});
describe('RIG-BOARD-R4 batches', () => {
  it('RIG-BOARD-R4 pickups go into the items batch right after its anchor', () => { /* fake board records addAt index; anchors { items: skillsLayer } with getIndex(skillsLayer) = 7 → addAt(_, 8) */ });
});
```
Write each body fully in the test file (the comments above state the exact expectations).

- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement** `src/game/art/boardRig.ts` per Behaviour (mirror the structure of `src/game/art/hazardRig.ts`: `Slot { rig; kind; used }`, `pool: Map<string, Slot>`, `spare: Slot[]`, `batches: Map<BoardRigGroup, RigBatch>`). Top comment: `// RIG-BOARD-R1..R12 Phaser layer that shows animation-lab board rigs (pickups in slice 1) from pure poses.`
- [ ] **Step 4: Run, expect PASS;** `npm run typecheck`.
- [ ] **Step 5: Commit** `feat(rig): BoardRigLayer with indexed tracks, manual mix, pool and batches (RIG-BOARD-R2, R4, R7, R9)`

---

### Task 6: Procedural renderers skip rigged items (RIG-BOARD-R7, ANIM-PICKUP-R6)

**Files:**
- Modify: `src/game/render/mango.ts` (`drawMango`), `src/game/render/skills.ts` (`drawSkillObjects`)
- Test: `tests/game/mango.test.ts`, new cases in `tests/game/boardRigLayer.test.ts` or a new `tests/game/skillsRender.test.ts` (use `tests/support/gfx.ts` recording Graphics probe)

**Interfaces:**
- Produces:
  ```ts
  export function drawMango(g, s, cell, p, look, time, reduced, grow, rigged?: ReadonlySet<string>): void;
  export function drawSkillObjects(g, s, cell, p, look, b, time, rigged?: ReadonlySet<string>): void;
  ```
  Keys checked: `pk:mango:x,y` / `pk:golden:x,y` for the regular mango, `pk:orb:x,y` for orbs, `pk:mango:x,y` for rain mangoes. Rotten rocks and snip walls are always drawn.

- [ ] **Step 1: Failing tests**

```ts
it('ANIM-PICKUP-R6 RIG-BOARD-R7 a rigged mango draws neither body nor ripeness arc; rotten rocks still draw', () => {
  // gfx probe; snapshot with mango at (3,4) golden=false and one rotten rock
  // drawMango(..., new Set(['pk:mango:3,4'])) → no 'arc' call, no fillEllipse for the body; drawRock commands present
});
it('ANIM-PICKUP-R6 the procedural mango still draws its ripeness arc', () => {
  // drawMango(..., undefined) → one 'arc' call
});
it('RIG-BOARD-R7 rigged orbs and rain mangoes are skipped; snip wall still draws', () => {
  // drawSkillObjects(..., new Set(['pk:orb:1,1', 'pk:mango:2,2'])) → no strokeCircle at orb, no fillEllipse at rain; snip wall rect drawn
});
```
(Write these with the existing recording Graphics helper `tests/support/gfx.ts`; assert on the recorded method names and their first arguments.)

- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** `drawMango`: after the rotten-rock loop, `if (rigged?.has(\`pk:${food.golden ? 'golden' : 'mango'}:${food.x},${food.y}\`)) return;` (so the arc is drawn only on the procedural path). `drawSkillObjects`: `if (rigged?.has(\`pk:orb:${o.x},${o.y}\`)) continue;` and `if (rigged?.has(\`pk:mango:${m.x},${m.y}\`)) continue;`.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `feat(render): skip rig-drawn pickups; ripeness arc only on the procedural path (ANIM-PICKUP-R6)`

---

### Task 7: Assets, scene wiring, debug readout, docs (RIG-BOARD-R4, R6, R8..R10, R12; ANIM-PICKUP-R2, R5)

**Files:**
- Create: `public/rigs/{mango,golden,orb}/<id>.{json,atlas,png}` (copied unchanged)
- Modify: `src/game/scenes/GameScene.ts`, `src/game/scenes/BootScene.ts`
- Modify docs: `docs/CODEMAP.md` (new `src/game/art/boardRig*.ts` / `pickupRigModel.ts` row), `CHANGELOG.md`, spec RIG-BOARD-R7 line (maxLive = drawn cap, maxApply = apply cap)
- Test: `tests/game/snakeRig.test.ts` (boot preload pattern) or new `tests/game/boardRigBoot.test.ts`

- [ ] **Step 1: Copy assets and check hashes**

```bash
for id in mango golden orb; do mkdir -p public/rigs/$id; cp ../rigby-animal-kit/animation-lab/public/rigs/$id/$id.{json,atlas,png} public/rigs/$id/; done
(cd ../rigby-animal-kit/animation-lab && python -I tools/rig_sync_status.py) | grep -E "mango|golden|orb"
```
Expected: `SYNCED` for mango, golden, orb.

- [ ] **Step 2: Failing test** — boot preload queues the three pickup rigs on WebGL:

```ts
it('RIG-BOARD-R10 Boot and Game preload queue mango, golden and orb rigs', () => {
  // fake scene: renderer.type = Phaser.WEBGL, load.rigby = vi.fn(), cache.custom.rigby2d.get = () => undefined
  // BoardRigLayer.preload(scene, PICKUP_KINDS) → rigby called with ('rig/mango','rigs/mango/mango.json','rigs/mango/mango.atlas') etc.
});
```
Export `PICKUP_KINDS: readonly BoardRigKind[] = ['mango', 'golden', 'orb']` from `boardRig.ts`.

- [ ] **Step 3: Wire `GameScene`** (comments carry the IDs):
  - `preload()`: `BoardRigLayer.preload(this, PICKUP_KINDS);` — same line in `BootScene.preload` next to `HazardRigLayer.preload(this)`.
  - Fields: `private boardRig: BoardRigLayer | null = null;`
  - New `syncBoardRig()` called from `syncHazardRig()`'s caller `syncHeadMode()` (after `syncHazardRig()`): `want = BoardRigLayer.isWebGL(this) && !this.reduced`; `kinds = BoardRigLayer.loadedKinds(this, PICKUP_KINDS)`; create `new BoardRigLayer(this, this.board, { items: this.layers.skills }, this.balance, kinds)` when wanted and missing; destroy and null when not wanted (RIG-BOARD-R8: on toggle the new layer starts without ghosts; items older than `appearMs` start in idle).
  - `handleEvents`: before the switch loop, `this.boardRig?.onEvents(events, snapshot);`.
  - `draw()`: `if (this.boardRig) this.boardRig.sync(snapshot, cell);` **before** `drawMango`; pass `this.boardRig?.rigged` as the new last argument to `drawMango` and `drawSkillObjects`.
  - `startRun()`: `this.boardRig?.reset();`. SHUTDOWN handler: `this.boardRig?.destroy(); this.boardRig = null;`.
  - FPS text (RIG-BOARD-R12): `` `${fps} fps · ${hazardLive} rigs · ${this.boardRig?.liveCount ?? 0}/${this.boardRig?.fallbackCount ?? 0} board` ``.
  - `onGrid` needs no change: live poses come from the snapshot and pending ghosts shift on the `boardResized` event in `onEvents`.
- [ ] **Step 4: Run** the new test and `tests/game/hazardRigLayer.test.ts`, `tests/game/mango.test.ts` → PASS; `npm run typecheck`.
- [ ] **Step 5: Headless smoke** — `npm run build` then serve `dist` (`npx vite preview --port 5190 --strictPort`), open `http://localhost:5190/?debug=1&level=16` in headless Chrome (Claude in Chrome or the repo's QA runner), play 20 s with arrow keys; expect no console errors and the debug readout showing `board` live ≥ 1.
- [ ] **Step 6: Docs** — CODEMAP row:
  `| src/game/art/boardRig*.ts, pickupRigModel.ts | Animation-lab board rigs over batched detached skeletons: pure boardRigModel.ts (poses, ramps, admitPoses), pickupRigModel.ts (mango/golden/rain/orb poses, expire ghosts), Phaser BoardRigLayer (pool, indexed tracks, manual mix, one RigBatch per group); tuning balance.ui.boardRig/pickupRig; procedural fallback per key | art/boardRig.ts | phaser, vendor/rigby2d, art/rigBatch, ../../core (types) | RIG-BOARD-R1..R12, ANIM-PICKUP-R1..R6 | tests/game/boardRigModel.test.ts, pickupRigModel.test.ts, boardRigLayer.test.ts, rigBatch.test.ts, mango.test.ts |`
  CHANGELOG `[Unreleased]`: `- feat(rig): animation-lab mango, golden, rain mango and orb rigs over a batched BoardRigLayer; ripeness arc only on the procedural fallback (RIG-BOARD, ANIM-PICKUP).`
  Spec RIG-BOARD-R7: replace "Pool size (live + spare) is bounded by `maxLive`." with "`maxLive` caps the skeletons drawn per batch; `maxApply` caps `state.apply` calls per frame (settled idle poses beyond it stay frozen)."
- [ ] **Step 7: Full suite** `npm test` then `npm run typecheck` (sequential) → both pass.
- [ ] **Step 8: Commit** `feat(rig): wire pickup rigs into GameScene with debug counts (RIG-BOARD-R4, R8..R10, R12)`

---

### Task 8: Verification gate and hand-off (spec §8)

Lead-run; not delegated.

- [ ] **Step 1: agy QA** (Neon medium, `--mode accept-edits`, scope `tests/qa/` only, screenshots outside the repo): black-box cases from ANIM-PICKUP-R1..R6 and RIG-BOARD-R8/R9 at 360×640 — mango appears with `appear`, shivers in its last 30 %, rots with `expire`; orb blinks in its last 25 %; eating removes at once; Reduce Motion toggle mid-run switches to procedural (arc visible) and back without replaying appear; restart with a ghost pending; Mango Rain at L16.
- [ ] **Step 2: Device gate (Redmi 12)** — same procedure as Task 0 Step 3, baseline `version/v0.4` vs this branch, scenes `?debug=1&level=15` and `?debug=1&level=16` with Mango Rain cast; pass when candidate p95 ≤ baseline p95 × 1.10 and the readout shows 0 board fallbacks. Write a dated `docs/PLAYTEST.md` entry with both captures and the Task 0 probe numbers.
- [ ] **Step 3: Owner device check** — dev server `npx vite --host --port 5181 --strictPort`, owner opens `http://<LAN IP>:5181/?debug=1&level=N`.
- [ ] **Step 4: detect_changes** — `node .gitnexus/run.cjs detect_changes` (or MCP `detect_changes`) and compare the changed symbols with this plan's Blast radius; one line in the verify report.
- [ ] **Step 5: Lab hand-off** — in `rigby-animal-kit/animation-lab/RIG-HANDOFF.md` move mango/golden/orb from §3a to §2 (commit hash of the merge, `src/game/art/pickupRigModel.ts` + `boardRig.ts`), add a §5 log line; rerun `python -I tools/rig_sync_status.py` → `SYNCED`.
- [ ] **Step 6: Merge** — `git checkout version/v0.4 && git merge --no-ff feat/lab-rigs-pickups`; update `docs/STATUS.md`; background `node .gitnexus/run.cjs analyze --index-only --workers 2`.
