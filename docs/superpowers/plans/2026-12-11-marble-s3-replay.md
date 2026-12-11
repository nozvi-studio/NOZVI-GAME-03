# Marble machine S3 - art step + replay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A PUSH press shows the real shot: the plunger snaps, the marble rides the painted lane, falls through the simulated trajectory with peg / bumper hits and sounds, and the reward (pocket light, coins, result pill, mascot) appears when it lands. Also: plunger art, clearer big coin pockets, and centred result / toast pills.

**Architecture:** The outcome is still rolled and saved first (`session.shoot()`, MM-R13). The screen then calls `simulateShot(slot, seed)` once and plays the result with one `requestAnimationFrame` loop. Every frame asks the pure `replayAt()` (new `src/game/marble/replayModel.ts`, promoted from `tools/marble-preview/model.ts`) where the marble is, which layer it is on and which pegs / bumpers flash. The DOM only applies that answer (transform + class + `src` swaps).

**Tech Stack:** TypeScript strict, DOM screen (no Phaser in screens), Matter via `phaser/src/physics/matter-js/CustomMain.js` (already used by `marbleSim.ts`), Vitest + happy-dom, Web Audio synth.

**Spec:** `docs/superpowers/specs/2026-12-10-marble-machine-design.md` (MM-R3, R4, R5, R7, R20..R27, §6 S3). Design approved by the owner in chat 2026-12-11 (keep the shipped 1019 x 1544 frame; the `v1/lane-try/` drafts are not used).

## Global Constraints

- All repository text in English. Requirement IDs (`MM-Rxx`) in every new test name and a one-line comment at each main implementing function.
- No magic numbers: timings in `config/balance.json` `ui.marble`; geometry in `src/game/marble/marbleLayout.ts`.
- `src/game/marble/replayModel.ts` is pure: no DOM, no Phaser, no Matter imports (type-only imports allowed).
- DOM screens never import Phaser.
- Keep each file's existing line endings (`marbleLayout.ts`, `synth.ts` are CRLF; `marbleScreen.ts`, `marble.css`, `balance.json` are LF). Use the Edit tool, never a PowerShell read/write round trip.
- Windows Vitest: `npx vitest run --configLoader native --pool threads --maxWorkers 2 <path>`. While working run only the touched tests; the lead runs the full suite + `npm run typecheck` before each commit.
- Do not touch `tests/qa/`. If a QA test there breaks, list it in your report instead.
- Do not commit; the lead reviews and commits each task (`git commit` needs the sandbox bypass on Windows).
- Do not start a dev server or Chrome; the lead does visual checks.

## Blast radius (GitNexus 2026-12-11)

- `simulateShot` upstream: 1 direct caller (`tools/marble-preview/preview.ts`), risk LOW. Task 1 changes only the peg hit `id` (now the peg index); landing, frames and determinism are unchanged.
- `laneRunPosition` / `frameAtTime` / `recentBumperHits` / `marbleAboveFrame` upstream: only `tools/marble-preview/` (risk LOW). They move to `src/game/marble/replayModel.ts`; `tools/marble-preview/model.ts` re-exports them so `tests/tools/marblePreview.test.ts` keeps passing unchanged.
- `marbleScreen` upstream: no code callers (registered as a screen), risk LOW. Its behaviour change (reward shown at landing, not at tap) updates `tests/game/dom/marbleScreen.test.ts`.
- `SfxName` / `SFX_TONES`: additive keys; `tests/game/synthSfx.test.ts` checks every tone (vol <= 0.15).
- `ICON_NAMES`: additive `coinStack`; `tests/game/dom/icons.test.ts` lists the names exactly and must be updated.
- `balance.ui.marble`: additive keys; schema in `src/core/balance.ts` (type ~line 161, validator ~line 373).

## File map

| File | Change |
|---|---|
| `src/game/marble/replayModel.ts` | Create: pure replay (`laneRunPosition`, `frameAtTime`, `recentHits`, `recentBumperHits`, `marbleAboveFrame`, `replayDuration`, `replayAt`, `hitsBetween`) |
| `tools/marble-preview/model.ts` | Re-export the four helpers from `replayModel.ts`; keep its own `LANE_RUN_MS` / `BUMPER_FLASH_MS` (dev tool) |
| `src/game/marble/marbleSim.ts` | Peg hit id = peg index |
| `src/game/marble/marbleLayout.ts` | `LANE_HIDDEN_FROM`, `PLUNGER` |
| `src/game/marble/marbleAssets.ts` + `public/marble/` | 3 plunger images |
| `config/balance.json`, `src/core/balance.ts` | `ui.marble.springMs`, `laneStartMs`, `laneRunMs`, `hitFlashMs`, `pegTickGapMs` |
| `src/game/dom/icons.ts` | `coinStack` icon |
| `src/game/flow/marbleView.ts` | `marbleTransform` |
| `src/game/audio/synth.ts` | `marbleLaunch`, `marblePeg`, `marbleBumper`, `marbleWin` |
| `src/game/dom/screens/marbleScreen.ts`, `src/game/dom/styles/marble.css` | Plunger + marble layers, coin stack, centred pills, replay loop |
| Tests | `tests/game/marbleReplay.test.ts` (new), `tests/core/marbleBalance.test.ts`, `tests/game/marbleView.test.ts`, `tests/game/dom/icons.test.ts`, `tests/game/marbleAssets.test.ts` (unchanged, must pass), `tests/game/synthSfx.test.ts`, `tests/game/dom/marbleScreen.test.ts`, `tests/game/marbleSim.test.ts` |

---

### Task 1: Pure replay model, timing config, peg ids

**Files:**
- Create: `src/game/marble/replayModel.ts`
- Create: `tests/game/marbleReplay.test.ts`
- Modify: `tools/marble-preview/model.ts` (whole file becomes re-exports + its two constants)
- Modify: `src/game/marble/marbleSim.ts:101-104` (peg loop)
- Modify: `src/game/marble/marbleLayout.ts` (add `LANE_HIDDEN_FROM`)
- Modify: `config/balance.json` (`ui.marble`), `src/core/balance.ts` (type + validator for `ui.marble`)
- Modify: `tests/core/marbleBalance.test.ts`, `tests/game/marbleSim.test.ts`

**Interfaces:**
- Consumes: `Hit`, `ShotResult` from `src/game/marble/marbleSim.ts`; `LayoutPoint`, `LANE_CENTRELINE`, `POCKET_TOP_Y` from `marbleLayout.ts`.
- Produces (used by Task 3):
  ```ts
  export type Point = { x: number; y: number };
  export interface ReplayTiming { springMs: number; laneStartMs: number; laneRunMs: number; hitFlashMs: number; timestepMs: number }
  export interface ReplayGeometry { lane: readonly LayoutPoint[]; laneHiddenFrom: number; pocketTopY: number; pressDip: number }
  export type ReplayPhase = 'press' | 'lane' | 'board' | 'landed';
  export interface ReplayFrame { phase: ReplayPhase; marble: Point; aboveFrame: boolean; springCompressed: boolean; litBumpers: number[]; litPegs: number[] }
  export function replayDuration(shot: Pick<ShotResult, 'frames'>, timing: ReplayTiming): number;
  export function replayAt(shot: Pick<ShotResult, 'frames' | 'hits'>, timing: ReplayTiming, geo: ReplayGeometry, elapsedMs: number): ReplayFrame;
  export function hitsBetween(hits: readonly Hit[], fromMs: number, toMs: number, timing: ReplayTiming): Hit[];
  export const LANE_HIDDEN_FROM: number; // in marbleLayout.ts, = 34
  // balance.ui.marble gains: springMs 120, laneStartMs 200, laneRunMs 600, hitFlashMs 120, pegTickGapMs 60
  ```
- Peg hits: `Hit.id` for `kind: 'peg'` is the index into `MARBLE_LAYOUT.pegs.positions` (bumpers already use their index).

- [ ] **Step 1: Write the failing tests** in `tests/game/marbleReplay.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { hitsBetween, replayAt, replayDuration, type ReplayGeometry, type ReplayTiming } from '../../src/game/marble/replayModel';
import { LANE_CENTRELINE, LANE_HIDDEN_FROM, POCKET_TOP_Y } from '../../src/game/marble/marbleLayout';
import type { Hit } from '../../src/game/marble/marbleSim';

const timing: ReplayTiming = { springMs: 120, laneStartMs: 200, laneRunMs: 600, hitFlashMs: 120, timestepMs: 10 };
const geo: ReplayGeometry = { lane: LANE_CENTRELINE, laneHiddenFrom: LANE_HIDDEN_FROM, pocketTopY: POCKET_TOP_Y, pressDip: 20 };
const frames = [{ x: 725, y: 355 }, { x: 600, y: 600 }, { x: 500, y: 1000 }, { x: 500, y: 1150 }];
const hits: Hit[] = [{ frame: 1, kind: 'bumper', id: 1 }, { frame: 2, kind: 'peg', id: 7 }, { frame: 2, kind: 'wall', id: 99 }];
const shot = { frames, hits };
const boardStart = timing.laneStartMs + timing.laneRunMs;

describe('MM-R21 / MM-R22 replay timeline', () => {
  it('MM-R22 press: the spring is compressed for springMs and the marble dips with the knob', () => {
    const f = replayAt(shot, timing, geo, 60);
    expect(f.phase).toBe('press');
    expect(f.springCompressed).toBe(true);
    expect(f.marble).toEqual({ x: LANE_CENTRELINE[0][0], y: LANE_CENTRELINE[0][1] + geo.pressDip });
    const snapped = replayAt(shot, timing, geo, 150);
    expect(snapped.phase).toBe('press');
    expect(snapped.springCompressed).toBe(false);
    expect(snapped.marble).toEqual({ x: LANE_CENTRELINE[0][0], y: LANE_CENTRELINE[0][1] });
  });

  it('MM-R22 lane: the marble rides above the frame, then goes under it on the hidden tail', () => {
    const early = replayAt(shot, timing, geo, timing.laneStartMs + 100);
    expect(early.phase).toBe('lane');
    expect(early.aboveFrame).toBe(true);
    const late = replayAt(shot, timing, geo, boardStart - 1);
    expect(late.phase).toBe('lane');
    expect(late.aboveFrame).toBe(false);
  });

  it('MM-R21 board: follows the simulated frames, drawn above the frame only below the pocket top line', () => {
    const f = replayAt(shot, timing, geo, boardStart + 5);
    expect(f.phase).toBe('board');
    expect(f.marble.x).toBeCloseTo(662.5);
    expect(f.aboveFrame).toBe(false);
    const end = replayAt(shot, timing, geo, replayDuration(shot, timing));
    expect(end.phase).toBe('landed');
    expect(end.marble).toEqual({ x: 500, y: 1150 });
    expect(end.aboveFrame).toBe(true);
  });

  it('MM-R21 flashes a bumper and a peg for hitFlashMs from their hit frame; walls never flash', () => {
    const at = (ms: number) => replayAt(shot, timing, geo, boardStart + ms);
    expect(at(9).litBumpers).toEqual([]);
    expect(at(10).litBumpers).toEqual([1]);
    expect(at(10 + timing.hitFlashMs - 1).litBumpers).toEqual([1]);
    expect(at(10 + timing.hitFlashMs).litBumpers).toEqual([]);
    expect(at(20).litPegs).toEqual([7]);
  });

  it('MM-R21 duration = lane start + lane run + (frames - 1) timesteps; no frames lands at the gate mouth', () => {
    expect(replayDuration(shot, timing)).toBe(boardStart + 30);
    const empty = replayAt({ frames: [], hits: [] }, timing, geo, boardStart);
    expect(empty.phase).toBe('landed');
    expect(empty.marble).toEqual({ x: LANE_CENTRELINE.at(-1)![0], y: LANE_CENTRELINE.at(-1)![1] });
  });

  it('MM-R27 hitsBetween returns peg and bumper hits whose time is in (from, to], never walls', () => {
    expect(hitsBetween(hits, 0, boardStart + 10, timing)).toEqual([hits[0]]);
    expect(hitsBetween(hits, boardStart + 10, boardStart + 20, timing)).toEqual([hits[1]]);
    expect(hitsBetween(hits, boardStart + 20, boardStart + 99, timing)).toEqual([]);
  });
});
```

Add to `tests/game/marbleSim.test.ts` (inside its existing `describe`):

```ts
  it('MM-R21 peg hit ids are indices into MARBLE_LAYOUT.pegs.positions', () => {
    const shot = simulateShot(2, 11);
    const pegHits = shot.hits.filter(h => h.kind === 'peg');
    expect(pegHits.length).toBeGreaterThan(0);
    for (const h of pegHits) {
      expect(h.id).toBeGreaterThanOrEqual(0);
      expect(h.id).toBeLessThan(MARBLE_LAYOUT.pegs.positions.length);
    }
  });
```
(If seed 11 to slot 2 happens to touch no peg, loop seeds 11..30 and assert on the first shot with peg hits.)

Add to `tests/core/marbleBalance.test.ts` next to the existing `landingLightMs` check:

```ts
  it('MM-R21 / MM-R22 replay timings are positive and ordered', () => {
    const m = loadBalance().ui.marble;
    for (const v of [m.springMs, m.laneStartMs, m.laneRunMs, m.hitFlashMs, m.pegTickGapMs]) expect(v).toBeGreaterThan(0);
    expect(m.springMs).toBeLessThan(m.laneStartMs);
  });
```
(Use the file's existing balance loader import.)

- [ ] **Step 2: Run them to verify they fail**

Run: `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/marbleReplay.test.ts tests/core/marbleBalance.test.ts tests/game/marbleSim.test.ts`
Expected: FAIL (module `replayModel` not found, `LANE_HIDDEN_FROM` missing, timing keys undefined, peg id out of range).

- [ ] **Step 3: Implement**

`src/game/marble/marbleLayout.ts`, after `LANE_CENTRELINE`:
```ts
// MM-R22: lane points from this index on are the hidden tail under the star gate (drawn below the frame).
export const LANE_HIDDEN_FROM = 34;
```

`src/game/marble/marbleSim.ts` peg loop:
```ts
  for (const [index, [x, y]] of layout.pegs.positions.entries()) {
    add(Matter.Bodies.circle(x, y, layout.pegs.radius,
      { isStatic: true, restitution: layout.pegs.restitution }), 'peg', index);
  }
```

`src/game/marble/replayModel.ts`:
```ts
// MM-R21 / MM-R22 pure replay: time -> marble position, layer and hit flashes. No DOM, no physics.
import type { LayoutPoint } from './marbleLayout';
import type { Hit, ShotResult } from './marbleSim';

export type Point = { x: number; y: number };
export interface ReplayTiming { springMs: number; laneStartMs: number; laneRunMs: number; hitFlashMs: number; timestepMs: number }
export interface ReplayGeometry { lane: readonly LayoutPoint[]; laneHiddenFrom: number; pocketTopY: number; pressDip: number }
export type ReplayPhase = 'press' | 'lane' | 'board' | 'landed';
export interface ReplayFrame {
  phase: ReplayPhase; marble: Point; aboveFrame: boolean; springCompressed: boolean; litBumpers: number[]; litPegs: number[];
}

const segmentLengths = (path: readonly LayoutPoint[]): number[] =>
  path.map((p, i) => (i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0));
// MEC-010 quadratic ease-out distance along the lane.
const laneDistance = (total: number, elapsedMs: number, durationMs: number): number => {
  const t = Math.max(0, Math.min(1, elapsedMs / durationMs));
  return total * (1 - (1 - t) ** 2);
};

// MEC-010: distance-based lane replay with quadratic ease-out, independent of DOM/physics.
export function laneRunPosition(path: readonly LayoutPoint[], elapsedMs: number, durationMs: number): Point | null {
  if (!path.length) return null;
  if (elapsedMs >= durationMs) {
    const [x, y] = path[path.length - 1];
    return { x, y };
  }
  const lengths = segmentLengths(path);
  let remaining = laneDistance(lengths.reduce((s, l) => s + l, 0), elapsedMs, durationMs);
  for (let i = 1; i < path.length; i++) {
    if (lengths[i] > 0 && remaining <= lengths[i]) {
      const f = remaining / lengths[i];
      return { x: path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, y: path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f };
    }
    remaining -= lengths[i];
  }
  const last = path[path.length - 1];
  return { x: last[0], y: last[1] };
}

// MEC-010: clamp replay lookup and interpolate without inventing extra physics frames.
export function frameAtTime(frames: readonly Point[], elapsedMs: number, timestepMs: number) {
  if (!frames.length) return null;
  const frame = Math.max(0, Math.min(frames.length - 1, elapsedMs / timestepMs));
  const index = Math.floor(frame), next = Math.min(index + 1, frames.length - 1), fraction = frame - index;
  return { index, position: { x: frames[index].x + (frames[next].x - frames[index].x) * fraction,
    y: frames[index].y + (frames[next].y - frames[index].y) * fraction }, done: frame === frames.length - 1 };
}

// MM-R21: hits of one kind still flashing at elapsedMs (board time).
export function recentHits(hits: readonly Hit[], kind: Hit['kind'], elapsedMs: number, timestepMs: number, durationMs: number): Hit[] {
  return hits.filter(h => h.kind === kind && elapsedMs >= h.frame * timestepMs && elapsedMs - h.frame * timestepMs < durationMs);
}

// MEC-010: event time, rather than render cadence, controls bumper flashes and sparks.
export function recentBumperHits(hits: readonly Hit[], elapsedMs: number, timestepMs: number, durationMs: number): Hit[] {
  return recentHits(hits, 'bumper', elapsedMs, timestepMs, durationMs);
}

// MEC-010: reveal pocket replays over the frame as soon as their center reaches its top line.
export function marbleAboveFrame(marbleY: number, pocketTopY: number): boolean {
  return marbleY >= pocketTopY;
}

const boardStart = (t: ReplayTiming): number => t.laneStartMs + t.laneRunMs;

// MM-R21 total replay length in ms.
export function replayDuration(shot: Pick<ShotResult, 'frames'>, timing: ReplayTiming): number {
  return boardStart(timing) + Math.max(0, shot.frames.length - 1) * timing.timestepMs;
}

// MM-R21 / MM-R22 the whole picture at elapsedMs since the press.
export function replayAt(shot: Pick<ShotResult, 'frames' | 'hits'>, timing: ReplayTiming, geo: ReplayGeometry, elapsedMs: number): ReplayFrame {
  const none = { litBumpers: [] as number[], litPegs: [] as number[] };
  const [x0, y0] = geo.lane[0];
  if (elapsedMs < timing.laneStartMs) {
    const compressed = elapsedMs < timing.springMs;
    return { phase: 'press', marble: { x: x0, y: y0 + (compressed ? geo.pressDip : 0) }, aboveFrame: true, springCompressed: compressed, ...none };
  }
  const start = boardStart(timing);
  if (elapsedMs < start) {
    const laneMs = elapsedMs - timing.laneStartMs;
    const lengths = segmentLengths(geo.lane);
    const visible = lengths.slice(0, geo.laneHiddenFrom + 1).reduce((s, l) => s + l, 0);
    const travelled = laneDistance(lengths.reduce((s, l) => s + l, 0), laneMs, timing.laneRunMs);
    const marble = laneRunPosition(geo.lane, laneMs, timing.laneRunMs) ?? { x: x0, y: y0 };
    return { phase: 'lane', marble, aboveFrame: travelled < visible, springCompressed: false, ...none };
  }
  const boardMs = elapsedMs - start;
  const f = frameAtTime(shot.frames, boardMs, timing.timestepMs);
  if (!f) {
    const [lx, ly] = geo.lane[geo.lane.length - 1];
    return { phase: 'landed', marble: { x: lx, y: ly }, aboveFrame: false, springCompressed: false, ...none };
  }
  return {
    phase: f.done ? 'landed' : 'board',
    marble: f.position,
    aboveFrame: marbleAboveFrame(f.position.y, geo.pocketTopY),
    springCompressed: false,
    litBumpers: recentHits(shot.hits, 'bumper', boardMs, timing.timestepMs, timing.hitFlashMs).map(h => h.id),
    litPegs: recentHits(shot.hits, 'peg', boardMs, timing.timestepMs, timing.hitFlashMs).map(h => h.id),
  };
}

// MM-R27 peg / bumper hits whose replay time is in (fromMs, toMs]; drives sounds once per hit.
export function hitsBetween(hits: readonly Hit[], fromMs: number, toMs: number, timing: ReplayTiming): Hit[] {
  const start = boardStart(timing);
  return hits.filter(h => h.kind !== 'wall' && start + h.frame * timing.timestepMs > fromMs && start + h.frame * timing.timestepMs <= toMs);
}
```

`tools/marble-preview/model.ts` becomes:
```ts
// Dev preview helpers now live in the game module (MM-R21); the preview keeps its own default timings.
export { frameAtTime, laneRunPosition, marbleAboveFrame, recentBumperHits } from '../../src/game/marble/replayModel';
export const LANE_RUN_MS = 600;
export const BUMPER_FLASH_MS = 120;
```
Then check `tools/marble-preview/preview.ts` and `tests/tools/marblePreview.test.ts`: every call of `laneRunPosition(path, ms)` / `recentBumperHits(hits, ms, step)` without the last argument must now pass `LANE_RUN_MS` / `BUMPER_FLASH_MS` explicitly (the moved functions have no defaults). Update those call sites; do not change test expectations.

`config/balance.json` `ui.marble`:
```json
"marble": { "landingLightMs": 900, "toastMs": 1600, "minTapPx": 44, "springMs": 120, "laneStartMs": 200, "laneRunMs": 600, "hitFlashMs": 120, "pegTickGapMs": 60 }
```
(keep the file's existing formatting style for that block.)

`src/core/balance.ts`: type
`marble: { landingLightMs: number; toastMs: number; minTapPx: number; springMs: number; laneStartMs: number; laneRunMs: number; hitFlashMs: number; pegTickGapMs: number };`
and validator
`marble: { landingLightMs: 'int+', toastMs: 'int+', minTapPx: 'int+', springMs: 'int+', laneStartMs: 'int+', laneRunMs: 'int+', hitFlashMs: 'int+', pegTickGapMs: 'int+' },`

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/marbleReplay.test.ts tests/core/marbleBalance.test.ts tests/game/marbleSim.test.ts tests/tools/marblePreview.test.ts tests/core/balance.test.ts` then `npm run typecheck`.
Expected: PASS, typecheck clean.

- [ ] **Step 5: Report** files changed and test output to the lead (lead commits `feat(marble): pure replay model, replay timings, peg hit ids (MM-R21/R22)`).

---

### Task 2: Art step - plunger, coin stack pockets, centred pills

**Files:**
- Copy: `docs/design/marble-machine/v1/cut/plunger-knob.png`, `plunger-spring.png`, `plunger-spring-compressed.png` -> `public/marble/` (same names)
- Modify: `src/game/marble/marbleAssets.ts`, `src/game/marble/marbleLayout.ts` (add `PLUNGER`)
- Modify: `src/game/dom/icons.ts` (add `coinStack`), `tests/game/dom/icons.test.ts`
- Modify: `src/game/dom/screens/marbleScreen.ts` (plunger layer, pocket icons), `src/game/dom/styles/marble.css`
- Modify: `tests/game/dom/marbleScreen.test.ts`

**Interfaces:**
- Consumes: nothing from Task 1.
- Produces (used by Task 3):
  ```ts
  // marbleAssets.ts MARBLE_ASSETS gains:
  plungerKnob: 'plunger-knob.png', plungerSpring: 'plunger-spring.png', plungerSpringCompressed: 'plunger-spring-compressed.png'
  // marbleLayout.ts
  export const PLUNGER = {
    knob: { x: 877, y: 1112, w: 44, h: 42 },
    spring: { x: 886, y: 1150, w: 26, h: 62 },
    springCompressed: { x: 886, y: 1172, w: 26, h: 40 },
    pressDip: 22,
  } as const; // initial values inside the spring bay (inner x 878..935, y 1116..1210); the lead tunes them visually
  // marbleScreen DOM: plunger elements data-qa "marble-plunger-knob" and "marble-plunger-spring"
  ```

- [ ] **Step 1: Write the failing tests** in `tests/game/dom/marbleScreen.test.ts`

```ts
describe('MM-R7 / MM-R22 art step', () => {
  it('MM-R7 big coin pockets show a coin stack, small ones a single coin', () => {
    const { root } = mount({ marbles: 1 });
    // Slots 10 / 25 / Mystery / 25 / 10 (GDD 8.2).
    expect(q(root, 'marble-pocket-1')?.classList.contains('is-big')).toBe(true);
    expect(q(root, 'marble-pocket-1')?.innerHTML).toContain('data-icon="coinStack"');
    expect(q(root, 'marble-pocket-0')?.classList.contains('is-big')).toBe(false);
    expect(q(root, 'marble-pocket-0')?.innerHTML).toContain('data-icon="coin"');
  });
  it('MM-R22 the plunger knob and spring sit in the spring bay, above the frame', () => {
    const { root } = mount({ marbles: 1 });
    const knob = q(root, 'marble-plunger-knob') as HTMLImageElement | null;
    const spring = q(root, 'marble-plunger-spring') as HTMLImageElement | null;
    expect(knob?.src).toMatch(/plunger-knob\.png$/);
    expect(spring?.src).toMatch(/plunger-spring\.png$/);
    const frame = root.querySelector('.mm-frame');
    expect(frame?.compareDocumentPosition(knob!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
```
Check first how `icon()` marks its name in the SVG (`data-icon` or a class). If it emits no name marker, assert instead on a distinctive substring of each SVG body (e.g. the coin stack's `ellipse`), and say so in the report.

In `tests/game/dom/icons.test.ts` add `'coinStack'` at the end of the exact `ICON_NAMES` list.

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/dom/marbleScreen.test.ts tests/game/dom/icons.test.ts`
Expected: FAIL (no plunger elements, no coinStack).

- [ ] **Step 3: Implement**

1. Copy the 3 PNGs (`cp docs/design/marble-machine/v1/cut/plunger-*.png public/marble/`), add the 3 `MARBLE_ASSETS` entries.
2. `marbleLayout.ts`: add `PLUNGER` exactly as in Interfaces, with the comment `// MM-R22 spring bay plunger (cabinet px); tuned visually on the shipped frame.`
3. `icons.ts`: append `'coinStack'` to `ICON_NAMES` and add its SVG body next to `coin`:
   ```ts
   coinStack: '<g style="fill:var(--d4-gold-face);stroke:var(--d4-gold-lip)"><ellipse cx="12" cy="18" rx="8" ry="3.2"/><ellipse cx="12" cy="14" rx="8" ry="3.2"/><ellipse cx="12" cy="10" rx="8" ry="3.2"/></g><ellipse cx="12" cy="10" rx="4" ry="1.4" style="stroke:var(--d4-gold-ink)" fill="none"/>',
   ```
4. `marbleScreen.ts` pockets: big coin pocket -> `icon('coinStack')`, small -> `icon('coin')` (keep `is-big`). After the frame image, add the plunger:
   ```ts
   // MM-R3 / MM-R22 plunger spring and knob above the frame, in the spring bay right of the 5th pocket.
   const spring = image('plungerSpring', 'mm-layer mm-plunger');
   spring.dataset.qa = 'marble-plunger-spring';
   const knob = image('plungerKnob', 'mm-layer mm-plunger');
   knob.dataset.qa = 'marble-plunger-knob';
   const placePlunger = (compressed: boolean): void => {
     const s = compressed ? PLUNGER.springCompressed : PLUNGER.spring;
     spring.src = marbleAsset(compressed ? 'plungerSpringCompressed' : 'plungerSpring');
     place(spring, s.x, s.y, s.w, s.h);
     place(knob, PLUNGER.knob.x, PLUNGER.knob.y + (compressed ? PLUNGER.pressDip : 0), PLUNGER.knob.w, PLUNGER.knob.h);
   };
   placePlunger(false);
   machine.append(spring, knob);
   ```
   (`el('img', …, { 'data-qa': … })` is equally fine; Task 3 calls `placePlunger`.)
5. `marble.css`:
   - `.mm-pocket svg { width: 46%; height: 46%; }` (single coin a bit larger; big stays 72% with the glow).
   - `.mm-plunger { z-index: 3; }` and `.mm-frame { z-index: 2; }`, `.mm-push { z-index: 5; }` (explicit stack: pockets 1, frame 2, plunger 3, marble 4 in Task 3, push 5).
   - Carry-over pill fix: replace `.mm-feedback { justify-self: stretch; box-sizing: border-box; padding-right: var(--mm-mascot-size); }` with
     ```css
     /* MM-R5 result / toast pills centred under the cabinet; equal side padding keeps them clear of the bottom-right mascot. */
     .mm-feedback { justify-self: stretch; box-sizing: border-box; padding-inline: var(--mm-mascot-size); }
     .mm-result, .mm-toast { text-align: center; }
     ```
     (merge `text-align` into the existing `.mm-result, .mm-toast` rule.)

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/dom/marbleScreen.test.ts tests/game/dom/icons.test.ts tests/game/marbleAssets.test.ts` then `npm run typecheck`.
Expected: PASS.

- [ ] **Step 5 (lead): visual check and tuning.** Lead runs the worktree dev server (`npx vite --port 5190 --strictPort`), takes 540x960 and 540x1200 shots of `/?debug=1` -> Marble with `node tools/qa/shot.mjs`, and tunes the `PLUNGER` numbers until the knob sits at the lane foot inside the bay and the spring fills the bay; checks that the pills are centred and clear of the mascot. Commit `feat(marble): plunger art, coin stack pockets, centred result pills (MM-R5/R7/R22)`.

---

### Task 3: Replay in the Marble screen + marble sounds

**Files:**
- Modify: `src/game/dom/screens/marbleScreen.ts`, `src/game/dom/styles/marble.css`
- Modify: `src/game/flow/marbleView.ts`, `tests/game/marbleView.test.ts`
- Modify: `src/game/audio/synth.ts`, `tests/game/synthSfx.test.ts` (only if it needs the new names)
- Modify: `tests/game/dom/marbleScreen.test.ts`

**Interfaces:**
- Consumes: Task 1 `replayAt`, `replayDuration`, `hitsBetween`, `ReplayTiming`, `ReplayGeometry`, `LANE_HIDDEN_FROM`, `balance.ui.marble.{springMs,laneStartMs,laneRunMs,hitFlashMs,pegTickGapMs}`; Task 2 `PLUNGER`, `placePlunger(compressed)`, `MARBLE_ASSETS.pegLit / bumperMangoHit / bumperCoconutHit / marble`; existing `simulateShot(targetSlot: PrizeSlot, seed: number): ShotResult`, `session.shoot(): SessionShot` (`{ ok, slot, reward, seed, … }`), `MotionClock.raf/cancelRaf/now`.
- Produces:
  ```ts
  // marbleView.ts
  export function marbleTransform(x: number, y: number, radius: number): string; // CSS translate in % of the marble's own size
  // synth.ts SfxName gains 'marbleLaunch' | 'marblePeg' | 'marbleBumper' | 'marbleWin'
  // DOM: marble element data-qa "marble-ball", class "is-below" while under the frame; data-flight="true" on the push button while a marble is in flight
  ```

- [ ] **Step 1: Write the failing tests**

`tests/game/marbleView.test.ts`:
```ts
  it('MM-R21 marbleTransform moves the marble by its own size so only transform changes', () => {
    // A marble element of 28 cabinet px placed at left 0 / top 0: translate by (x - r) / (2r) of its size.
    expect(marbleTransform(14, 14, 14)).toBe('translate(0%, 0%)');
    expect(marbleTransform(42, 70, 14)).toBe('translate(100%, 200%)');
  });
```

`tests/game/dom/marbleScreen.test.ts`: mock the simulation at the top of the file (after the imports):
```ts
import { simulateShot } from '../../../src/game/marble/marbleSim';
vi.mock('../../../src/game/marble/marbleSim', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../src/game/marble/marbleSim')>()),
  simulateShot: vi.fn(),
}));
const fakeShot = (slot: number, ok = true) => ({
  ok, tries: 1, landedSlot: ok ? slot : null,
  frames: Array.from({ length: 10 }, (_, i) => ({ x: 725 - i * 10, y: 355 + i * 90 })), // last y = 1165, below the pocket top line
  hits: [{ frame: 2, kind: 'bumper' as const, id: 0 }, { frame: 3, kind: 'peg' as const, id: 4 }, { frame: 3, kind: 'peg' as const, id: 5 }],
});
beforeEach(() => { vi.mocked(simulateShot).mockImplementation((slot) => fakeShot(slot)); });
const LAND_MS = 3000; // longer than any replay of fakeShot
```
(add `beforeEach` to the vitest import.)

New tests:
```ts
describe('MM-R21..R27 replay', () => {
  it('MM-R21 / MM-R13 the marble is spent at once; light, coins, result and reaction wait for the landing', () => {
    const { root, session, clock, play } = mount({ marbles: 1 });
    const coinsBefore = q(root, 'marble-coins')?.textContent;
    const before = session.marbleModel().marbles;
    play.mockClear();
    q(root, 'marble-push')?.click();
    expect(q(root, 'marble-marbles')?.textContent).toContain(String(before - 1));
    expect(root.querySelectorAll('.mm-pocket.is-lit')).toHaveLength(0);
    expect(q(root, 'marble-result')?.textContent).toBe('');
    expect(q(root, 'marble-coins')?.textContent).toBe(coinsBefore);
    expect(play).not.toHaveBeenCalled();
    clock.advance(LAND_MS);
    expect(root.querySelectorAll('.mm-pocket.is-lit')).toHaveLength(1);
    expect(q(root, 'marble-result')?.textContent).toMatch(/coins|skin/i);
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('MM-R25 a second tap while a marble is in flight does nothing', () => {
    const { root, session, clock } = mount({ marbles: 1 });
    const shoot = vi.spyOn(session, 'shoot');
    q(root, 'marble-push')?.click();
    clock.advance(300);
    q(root, 'marble-push')?.click();
    expect(shoot).toHaveBeenCalledTimes(1);
    expect(q(root, 'marble-push')?.dataset.flight).toBe('true');
    clock.advance(LAND_MS);
    expect(q(root, 'marble-push')?.dataset.flight).toBeUndefined();
  });

  it('MM-R20 the replay uses the rolled slot and seed', () => {
    const { root, session } = mount({ marbles: 1 });
    const shoot = vi.spyOn(session, 'shoot');
    q(root, 'marble-push')?.click();
    const shot = shoot.mock.results[0]?.value;
    expect(simulateShot).toHaveBeenCalledWith(shot.slot, shot.seed);
  });

  it('MM-R22 the plunger compresses on the press and releases; the marble goes under the frame on the board', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    const spring = q(root, 'marble-plunger-spring') as HTMLImageElement;
    q(root, 'marble-push')?.click();
    clock.advance(16);
    expect(spring.src).toMatch(/plunger-spring-compressed\.png$/);
    clock.advance(balance.ui.marble.springMs);
    expect(spring.src).toMatch(/plunger-spring\.png$/);
    const ball = q(root, 'marble-ball')!;
    expect(ball.style.transform).toMatch(/^translate\(/);
    clock.advance(balance.ui.marble.laneStartMs + balance.ui.marble.laneRunMs);
    expect(ball.classList.contains('is-below')).toBe(true);
    clock.advance(LAND_MS);
    expect(ball.classList.contains('is-below')).toBe(false); // landed below the pocket top line, above the frame
  });

  it('MM-R21 bumpers and pegs swap to their hit sprites while flashing', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    const m = balance.ui.marble;
    q(root, 'marble-push')?.click();
    clock.advance(m.laneStartMs + m.laneRunMs + 2 * (1000 / 60) + 1);
    expect(root.querySelector<HTMLImageElement>('.mm-bumper')?.src).toMatch(/bumper-mango-hit\.png$/);
    clock.advance(1000 / 60);
    expect(root.querySelectorAll<HTMLImageElement>('.mm-peg')[4]?.src).toMatch(/peg-lit\.png$/);
    clock.advance(LAND_MS);
    expect(root.querySelector<HTMLImageElement>('.mm-bumper')?.src).toMatch(/bumper-mango\.png$/);
    expect(root.querySelectorAll<HTMLImageElement>('.mm-peg')[4]?.src).toMatch(/peg\.png$/);
  });

  it('MM-R27 sounds: launch once, bumper per hit, pegs rate-limited, win on landing', () => {
    const { root, clock, synth } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    clock.advance(LAND_MS);
    const names = synth.play.mock.calls.map(c => c[0]);
    expect(names.filter(n => n === 'marbleLaunch')).toHaveLength(1);
    expect(names.filter(n => n === 'marbleBumper')).toHaveLength(1);
    expect(names.filter(n => n === 'marblePeg')).toHaveLength(1); // two peg hits on the same frame -> one tick
    expect(names.at(-1)).toBe('marbleWin');
  });

  it('MM-R20 when the simulation finds no trajectory the landing shows at once', () => {
    vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot, false));
    const { root } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    expect(root.querySelectorAll('.mm-pocket.is-lit')).toHaveLength(1);
    expect(q(root, 'marble-result')?.textContent).toMatch(/coins|skin/i);
  });

  it('MM-R26 a hidden tab pauses the loop; visible again finishes the shot at once', () => {
    const { root, clock } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    clock.advance(300);
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    const lit = () => root.querySelectorAll('.mm-pocket.is-lit').length;
    expect(lit()).toBe(0);
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(lit()).toBe(1);
  });

  it('MM-R13 leaving mid-flight cancels the loop and keeps the saved result', () => {
    const { root, clock, cleanup, session } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    const after = session.marbleModel();
    clock.advance(300);
    cleanup();
    expect(clock.pending()).toBe(0);
    expect(session.marbleModel()).toEqual(after);
  });
});
```

Update existing tests whose expectation was "result at tap": `MM-R4 / MM-R13 a tap spends…`, `MM-R4 landing light clears…`, `MM-R4 keeps only the latest landing lit…`, `MM-R5 a shot plays the reaction…`, `MM-R5 spending the last marble…`, `MM-R5 cleanup releases…`: insert `clock.advance(LAND_MS)` after each PUSH click that should land before the assertion, and in `keeps only the latest landing lit` land the first shot, advance `landingLightMs - 1`, fire and land the second, then assert one lit pocket. Keep their intent; do not weaken assertions. Restore `document.visibilityState` in `afterEach` (`delete (document as any).visibilityState` is not allowed by lint if `any` is banned; use `Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' })`).

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/dom/marbleScreen.test.ts tests/game/marbleView.test.ts`
Expected: FAIL (no `marble-ball`, reward still shown at tap, `marbleTransform` missing).

- [ ] **Step 3: Implement**

`src/game/audio/synth.ts`: extend `SfxName` with `| 'marbleLaunch' | 'marblePeg' | 'marbleBumper' | 'marbleWin'` and add to `SFX_TONES` (comment `// MM-R27 marble machine replay cues (GDD §10).`):
```ts
  marbleLaunch: [[180, .12, 'triangle', .1, 520], [520, .08, 'sine', .06, 900, .1]],
  marblePeg: [[1500, .035, 'sine', .05, 1200]],
  marbleBumper: [[330, .12, 'triangle', .1, 660], [660, .1, 'sine', .06, 990, .05]],
  marbleWin: [784, 988, 1175].map((f, i): Tone => [f, .12, 'triangle', .08, 0, i * .08]),
```

`src/game/flow/marbleView.ts`:
```ts
// MM-R21 the marble element is 2r cabinet px at left 0 / top 0; translate % is relative to its own size.
export const marbleTransform = (x: number, y: number, radius: number): string =>
  `translate(${((x - radius) / (2 * radius)) * 100}%, ${((y - radius) / (2 * radius)) * 100}%)`;
```
(Round only if a test shows float noise; tests use exact values.)

`src/game/dom/screens/marbleScreen.ts` (outline; keep the existing structure and helpers):
1. Imports: `simulateShot, type PrizeSlot, type ShotResult` from `../../marble/marbleSim`; `replayAt, replayDuration, hitsBetween, type ReplayTiming, type ReplayGeometry` from `../../marble/replayModel`; `LANE_CENTRELINE, LANE_HIDDEN_FROM, POCKET_TOP_Y, MARBLE_RADIUS, PLUNGER` from `../../marble/marbleLayout`; `marbleTransform` from `../../flow/marbleView`.
2. Keep references: `pegImgs: HTMLImageElement[]` (same order as `PEG_POSITIONS`), `bumperImgs: HTMLImageElement[]` (same order as `BUMPERS`).
3. Marble element after the plunger: `image('marble', 'mm-layer mm-ball')`, `data-qa="marble-ball"`, placed with `place(ball, 0, 0, 2 * MARBLE_RADIUS, 2 * MARBLE_RADIUS)`, hidden (`ball.hidden = true`) until the first shot.
4. Timing / geometry:
   ```ts
   const timing: ReplayTiming = { springMs: cfg.springMs, laneStartMs: cfg.laneStartMs, laneRunMs: cfg.laneRunMs,
     hitFlashMs: cfg.hitFlashMs, timestepMs: MARBLE_LAYOUT.simulation.timestepMs };
   const geo: ReplayGeometry = { lane: LANE_CENTRELINE, laneHiddenFrom: LANE_HIDDEN_FROM, pocketTopY: POCKET_TOP_Y, pressDip: PLUNGER.pressDip };
   ```
5. Flight state: `let flight: { sim: ShotResult; shot: SessionShot-ok; start: number; prev: number; raf: number | null; lastPeg: number } | null = null;`
6. `applyFrame(f)`: `ball.hidden = false; ball.style.transform = marbleTransform(f.marble.x, f.marble.y, MARBLE_RADIUS); ball.classList.toggle('is-below', !f.aboveFrame); placePlunger(f.springCompressed);` set each bumper `src` to its hit asset iff its index is in `f.litBumpers`, each peg to `pegLit` iff in `f.litPegs` (assign `src` only when it changes).
7. `land(shot)` = the current post-shot code moved out of the click handler (lit pocket + `landingTimer`, `coins.set`, result text, `react(shotReaction(...))`) plus `synth.play('marbleWin')`; it clears `flight`, removes `data-flight`, resets peg / bumper sprites, and calls `updatePush()`.
8. `tick()`: `const now = clock.now(); const elapsed = now - flight.start;` play `marbleLaunch` when `flight.prev < timing.springMs <= elapsed`; for each `hitsBetween(sim.hits, flight.prev, elapsed, timing)`: bumper -> `marbleBumper`; peg -> `marblePeg` only if `now - flight.lastPeg >= cfg.pegTickGapMs` (then update `lastPeg`). `applyFrame(replayAt(sim, timing, geo, elapsed))`; if `elapsed >= replayDuration(sim, timing)` -> `land`, else `flight.raf = clock.raf(tick)`. Set `flight.prev = elapsed`.
9. Click handler: return early if `flight` (MM-R25). After a successful `session.shoot()`: update the marble count (`updatePush`), clear toast / previous lit pocket / result text, then `const sim = simulateShot(shot.slot as PrizeSlot, shot.seed);` if `!sim.ok` -> `land(shot)` and return (MM-R20 fallback); otherwise set `push.dataset.flight = 'true'`, `flight = { sim, shot, start: clock.now(), prev: -1, raf: null, lastPeg: -Infinity }`, `applyFrame(replayAt(sim, timing, geo, 0))`, `flight.raf = clock.raf(tick)`.
   Set `prev: -1` so the launch cue at `springMs` and any hit at board frame 0 are counted once.
10. MM-R26: `const onVisibility = () => { if (!flight) return; if (document.visibilityState === 'hidden') { if (flight.raf !== null) clock.cancelRaf(flight.raf); flight.raf = null; } else { applyFrame(replayAt(flight.sim, timing, geo, replayDuration(flight.sim, timing))); land(flight.shot); } };` registered on `root.ownerDocument` and removed in the cleanup.
11. Cleanup: cancel `flight.raf`, clear `flight`, remove the visibility listener (before the existing cleanup lines).
12. `updatePush(pressed)`: show the pressed image while `flight` is set.

`marble.css`:
```css
/* MM-R3 / MM-R22 marble: above the frame on the lane and in the pockets, below it on the board. Transform only (MM-R21). */
.mm-ball { z-index: 4; will-change: transform; pointer-events: none; }
.mm-ball.is-below { z-index: 1; }
```
(`.mm-ball.is-below` at z 1 stays above the pockets because it comes later in the DOM; the frame is z 2.)

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/dom/marbleScreen.test.ts tests/game/marbleView.test.ts tests/game/synthSfx.test.ts` then `npm run typecheck`.
Expected: PASS.

- [ ] **Step 5: Report** to the lead (lead commits `feat(marble): replay the simulated shot with plunger, lane, hits and sounds (MM-R20..R27)`).

---

### Task 4 (lead): verification, measurement, docs

**Files:** `docs/superpowers/specs/2026-12-10-marble-machine-design.md` (§6 S3 status line), `docs/CODEMAP.md` (`src/game/marble/` row: `replayModel.ts`; marble screen row: S3 replay; `tools/marble-preview/` row: helpers re-exported), `CHANGELOG.md`, `docs/STATUS.md`, `docs/DECISIONS.md` (only if a tuning choice is non-obvious).

- [ ] **Step 1:** `MARBLE_SIM_SEEDS=1000 npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/marbleSim.test.ts` -> every slot still lands for 1000 seeds (spec "re-measured sim").
- [ ] **Step 2:** Measure `simulateShot` cost on desktop Chrome (dev server, console: 100 shots over random slots, p50 / p95 / max ms). Record the numbers in the spec §6 S3 line. If p95 > 100 ms on desktop, flag a Web Worker move for S4 in STATUS (the Redmi 12 gate is S4).
- [ ] **Step 3:** Full suite `npm test` then `npm run typecheck` (sequential).
- [ ] **Step 4:** Screenshots 540x960 / 540x1200 + a short motion capture of one shot (frames every ~100 ms) for agy.
- [ ] **Step 5:** `detect_changes` vs this plan's file map; docs; commit `docs(marble): S3 replay status`.
- [ ] **Step 6 (review gate, spec §6):** agy visual QA on screenshots + motion capture -> fixes -> owner look as an end user -> merge `feat/marble-s3` into `version/v0.4` with `--no-ff`.

---

### Task 5: Owner review round 1 - seamless gate exit, coin burst, PUSH feel (owner 2026-12-11)

Owner verdict at the review gate: not merged yet. (1) The marble's speed "resets" when it leaves the star gate and it looks like it bounces out. Measured on 12 shots: the lane run ends at 0.039 px/ms (ease-out to zero), while the simulation starts at 0.85..1.42 px/ms, a 20..36x jump. The lane tail is fixed at -157.5 degrees, while launches range over -151..-166 degrees. (2) There is no effect when the marble lands in a coin pocket. (3) PUSH needs a squash-and-bounce and a ripple. The owner keeps the round knob + spring plunger. Hit sparks and the skin fanfare stay deferred to S4.

**Files:**
- Modify: `src/game/marble/replayModel.ts`, `tests/game/marbleReplay.test.ts`
- Modify: `src/game/dom/screens/marbleScreen.ts`, `src/game/dom/styles/marble.css`, `tests/game/dom/marbleScreen.test.ts`
- Modify: `src/game/marble/marbleAssets.ts`, `src/game/marble/marbleLayout.ts`, `config/balance.json`, `src/core/balance.ts`, `tests/core/marbleBalance.test.ts`
- Copy: `docs/design/marble-machine/v1/cut/sprites-agy/coin-burst-{1,2,3}.png` -> `public/marble/` (the owner chose the agy sprites, spec MM-R30)

**Interfaces (replace the per-frame API with a per-shot plan):**
```ts
export interface ReplayPlan {
  lane: readonly LayoutPoint[];   // per-shot lane: painted points unchanged; hidden tail bent to the launch direction
  laneMs: number;                 // per-shot lane run duration
  vStart: number; vEnd: number;   // lane speeds, px per ms (vEnd = simulated launch speed)
  boardStartMs: number;           // laneStartMs + laneMs
  durationMs: number;             // includes the settle when the shot settles
  // plus whatever cached lengths / totals replayAt needs (computed once here, never per frame)
}
export function planReplay(shot: Pick<ShotResult, 'frames' | 'hits' | 'landedSlot'>, timing: ReplayTiming, geo: ReplayGeometry): ReplayPlan;
export function replayAt(plan: ReplayPlan, shot: Pick<ShotResult, 'frames' | 'hits' | 'landedSlot'>, timing: ReplayTiming, geo: ReplayGeometry, elapsedMs: number): ReplayFrame;
export function hitsBetween(plan: ReplayPlan, hits: readonly Hit[], fromMs: number, toMs: number, timing: ReplayTiming): Hit[];
// replayDuration(...) is removed or becomes plan.durationMs; keep laneRunPosition / frameAtTime / recentBumperHits / marbleAboveFrame exported for tools/marble-preview.
```

**Rules (MM-R22 seamless hand-over):**
1. Launch velocity = `(frames[1] - frames[0]) / timestepMs` (px/ms) and its angle. If there are fewer than 2 frames, use the old behaviour: the painted lane, quadratic ease-out over `laneRunMs`, `vEnd = 0`.
2. Per-shot lane: copy `geo.lane`. Replace the point at index `lane.length - 2` with `mouth - unit(launchAngle) * |P[n-1] - P[n-2]|`, so the last segment points along the launch direction. Points with index `< laneHiddenFrom` are never changed. Assert `lane.length - 2 >= laneHiddenFrom` in a test; this is true today: 40 points, hidden from 34.
3. Speed profile along the lane: velocity changes linearly from `vStart` to `vEnd` (constant deceleration, like gravity on the way up). `L` is the per-shot lane length and `T = timing.laneRunMs`.
   - `vStart = 2L/T - vEnd`.
   - If `vStart < vEnd`, it would have to accelerate. Use constant speed instead: `vStart = vEnd` and `laneMs = L / vEnd`. Otherwise `laneMs = T`.
   - Distance at time t: `s(t) = vStart*t + (vEnd - vStart) * t^2 / (2*laneMs)`.
   - Position: walk the cached segment lengths.
4. `aboveFrame` on the lane: travelled distance is less than the visible length, which is the same rule as today, computed on the per-shot lane.
5. The board phase, settle phase, hit flashes and the reward-at-end are unchanged, but are measured from `plan.boardStartMs`.
6. The screen calls `planReplay` once per shot at launch and keeps the plan in `flight`; `tick` and `onVisibility` use it. No lane-length or array allocation happens per frame for the lane.

Tests (MM-R22, `tests/game/marbleReplay.test.ts`):
- Using a fake shot with a known launch velocity, the lane speed over the last 16 ms is within 10% of the board speed over the first 16 ms.
- The exit direction, from the last lane segment, is within 1 degree of the launch angle.
- Points before `laneHiddenFrom` are equal to `LANE_CENTRELINE`.
- The constant-speed fallback applies when `vEnd > 2L/T - vEnd`.
- Fewer than 2 frames falls back to the ease-out.
- Existing timeline tests are rewritten against `planReplay` without weakening them.

**Coin burst (MM-R8):**
- When a shot lands with a `coins` or `duplicate` reward, play the 3 coin-burst frames above the winning pocket. Not for skin rewards (the S4 capsule reveal covers those).
- Place it centred on the pocket's top edge. Size it as `COIN_BURST.scale * pocket.w` wide, at the aspect of each frame, with `COIN_BURST` in `marbleLayout.ts` (`scale: 1.5`).
- Each frame shows for `ui.marble.coinBurstFrameMs` (new key, 110). The last frame then fades out over `ui.marble.coinBurstFadeMs` (new key, 220), and the element is removed.
- Timers use the injected `clock` and are cleared on dispose and when the next shot launches.
- Z order: above the marble (z 7, add it to the stack comment and to the z-stack guard test).
- Reduced Motion (`.reduced-motion` / media query): show frame 3 only and fade.
- Tests:
  - a coins landing shows `data-qa="marble-coin-burst"` with the frame 1 src, then 2, then 3, then removed;
  - a skin landing shows none;
  - dispose mid-burst leaves `clock.pending() === 0`.

**PUSH feel (MM-R4):**
- Squash: `pointerdown` on an enabled PUSH (not disabled, not in flight) adds `is-squash`. The CSS applies `transform: translateY(4%) scale(1.06, 0.9)` with a short transition.
- Bounce: `pointerup`, `pointercancel` and `pointerleave` remove `is-squash` and add `is-bounce`. A CSS keyframe `mm-push-bounce` overshoots 0.94 -> 1.04 -> 1 over `ui.marble.pushBounceMs` (new key, 260). `is-bounce` is removed after that delay through `clock`.
- Ripple: each accepted shot appends `<span class="mm-push-ripple" data-qa="marble-push-ripple">` inside the push button. It is a gold ring that scales from 0.6 to 1.9 and fades over `ui.marble.pushRippleMs` (new key, 480), then is removed through `clock`.
- No ripple on a disabled or in-flight tap. Ripples are cleared on dispose.
- Reduced Motion: no squash transform, no bounce, no ripple.
- Tests:
  - pointerdown adds `is-squash` and pointerup swaps it to `is-bounce`, which clears after `pushBounceMs`;
  - an accepted shot adds exactly one ripple, removed after `pushRippleMs`;
  - a disabled tap and an in-flight tap add none;
  - `clock.pending() === 0` after dispose.

All new numbers go into `config/balance.json` `ui.marble` (typed and validated as `int+` in `src/core/balance.ts`, and asserted positive in `tests/core/marbleBalance.test.ts`) or into `marbleLayout.ts`. Add the 3 coin-burst images to `MARBLE_ASSETS` (`coinBurst1..3`) so `preloadMarbleAssets` picks them up.

Commit: `feat(marble): seamless gate exit, coin burst, PUSH squash and ripple (MM-R4/R8/R22)`. After the review, the lead checks the motion visually and agy watches the gate exit closely before the owner looks again.
