# In-run HUD: merged top bar + skill row above the board — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the in-run HUD with one top row (Pause | LV cap + mango progress bar that also shows short messages | fixed Score), a skill row above the board (slot tiles + centre-out energy bar), an empty bottom area, and double-tap left/right halves to fire skills.

**Architecture:** Pure models (`src/game/hud/*Model.ts`, `barMessages.ts`, `src/game/input/doubleTap.ts`) hold every rule and are unit-tested; thin Phaser views (`HudTop`, new `SkillRow`, slimmed `BottomGroup`, new `SlowmoTint`) draw them; `HudScene` wires sim events to the models. The old banner strip, bottom chip, skill pills, tooltip bubble, round skill buttons and bottom energy bar are deleted.

**Tech Stack:** TypeScript strict, Phaser 3, Vitest (+ `tests/support/scene.ts` harness), headless Chrome via `tools/qa/shot.mjs`.

**Spec:** `docs/superpowers/specs/2026-11-30-hud-topbar-merge-design.md` (HUD-TOP-R1..R13, HUD-SKILL-R1..R8). Look reference: `docs/design/mockups/d4/hud-topbar-merge.html` (variant g) and `docs/design/mockups/d4/hud-skillrow-top.html`. Decision record: `docs/DECISIONS.md` 2026-11-30 entries.

## Global Constraints

- All repo text in English. No magic numbers: tuning in `config/balance.json` (+ `src/core/balance.ts` SPEC), layout px in `D3_RUN` (`src/game/hud/d3HudLayout.ts`), colours in `src/game/uiTokens.ts`.
- No game rule or balance change: energy pool max stays 100 (MEC-006); the per-half cap is display-only (HUD-SKILL-R2).
- `src/core/` and `src/meta/` stay Phaser-free; new pure modules under `src/game/hud/` and `src/game/input/` import no Phaser.
- Requirement ID in every new test name and a one-line comment at each main implementing function (`// HUD-TOP-R6 ...`).
- Text contrast >= 4.5:1; never white text on the gold fill; warnings/readiness never rely on colour alone; Reduce Motion: no bounce/pulse, instant text swaps.
- Bar texts: one line, no ellipsis, at most `BAR_TEXT_MAX = 20` characters after placeholder fill (worst case). All new strings are provisional (owner batch).
- Tests while working: `npx vitest run <file> --configLoader native --pool threads --maxWorkers 2`. Before each commit: `npm test` then `npm run typecheck` (sequentially), both green.
- Before editing an existing symbol run `node .gitnexus/run.cjs impact <symbol>` (or MCP `impact`) and update every caller listed.
- Branch `feat/hud-topbar-skillrow` from `version/v0.3.1`; Conventional Commits; each commit adds a CHANGELOG `[Unreleased]` line. Merge `--no-ff` into `version/v0.3.1` only after Task 10 and owner check.
- Windows: `git checkout/commit` and `npm` need the sandbox bypass; never run Chrome QA and the full suite at the same time.

---

### Task 1: New in-run layout (HUD-TOP-R1, R13, HUD-SKILL-R1, R8)

**Files:**
- Modify: `src/game/hud/d3HudLayout.ts` (replace `D3_RUN`, `D3HudLayout`, `boardRect`, `d3HudLayout`; keep `D4_RUN`, `debugRects`, `hintPlacement`; delete `badgeRectForSlot`, `badgeRects`)
- Rewrite: `tests/game/d3HudLayout.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface R { x: number; y: number; w: number; h: number }
  export interface D3HudLayout {
    board: R; pause: R; levelBar: R; score: R;
    skillRow: R; skills: readonly [R, R]; energy: { bar: R; chip: R };
    playArea: R;            // HUD-SKILL-R4 double-tap area: board top to canvas bottom, full width
    hint: R | null;         // null when the D-pad is on
    dpad: { up: R; left: R; right: R; down: R } | null;
  }
  export function boardRect(hm: number): { x: number; y: number; size: number };
  export function d3HudLayout(hm: number, dpad: boolean): D3HudLayout;
  ```
  All values are 360-wide design px (`d3()` converts to canvas px).

- [ ] **Step 1: Write the failing tests** (replace the whole file)

```ts
import { expect, it } from 'vitest';
import { boardRect, d3HudLayout, debugRects, type R } from '../../src/game/hud/d3HudLayout';

const HM = [640, 700, 780, 800];
const overlap = (a: R, b: R) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const rects = (l: ReturnType<typeof d3HudLayout>): [string, R][] => {
  const out: [string, R][] = [['board', l.board], ['pause', l.pause], ['levelBar', l.levelBar], ['score', l.score],
    ['skillA', l.skills[0]], ['skillB', l.skills[1]], ['energyBar', l.energy.bar]];
  if (l.hint) out.push(['hint', l.hint]);
  if (l.dpad) for (const k of ['up', 'left', 'right', 'down'] as const) out.push([k, l.dpad[k]]);
  return out;
};

it('HUD-TOP-R1 top row: pause 48 at x12, level bar 188x40 from x68, fixed score pill 84 wide at the right edge', () => {
  const l = d3HudLayout(640, false);
  expect(l.pause).toEqual({ x: 12, y: 12, w: 48, h: 48 });
  expect(l.levelBar).toEqual({ x: 68, y: 16, w: 188, h: 40 });
  expect(l.score).toEqual({ x: 264, y: 16, w: 84, h: 40 });
});
it('HUD-SKILL-R1 skill row: 48 px tiles at the board edges, energy bar between them, centre chip', () => {
  const l = d3HudLayout(640, false);
  expect(l.skillRow).toEqual({ x: 10, y: 68, w: 340, h: 48 });
  expect(l.skills[0]).toEqual({ x: 10, y: 68, w: 48, h: 48 });
  expect(l.skills[1]).toEqual({ x: 302, y: 68, w: 48, h: 48 });
  expect(l.energy.bar).toEqual({ x: 66, y: 82, w: 228, h: 20 });
  expect(l.energy.chip).toEqual({ x: 158, y: 80, w: 44, h: 24 });
});
it('HUD-TOP-R13 board is 340x340 under the skill row at 640 and 780, D-pad on and off', () => {
  expect(boardRect(640)).toEqual({ x: 10, y: 124, size: 340 });
  expect(boardRect(780)).toEqual({ x: 10, y: 194, size: 340 });
  for (const hm of HM) for (const dpad of [false, true]) expect(d3HudLayout(hm, dpad).board.w).toBe(340);
});
it('HUD-SKILL-R8 on taller canvases the whole group moves down (top offset 0 at 640, 70 at 780)', () => {
  expect(d3HudLayout(640, false).pause.y).toBe(12);
  expect(d3HudLayout(780, false).pause.y).toBe(82);
  expect(d3HudLayout(780, false).board.y - d3HudLayout(640, false).board.y).toBe(70);
});
it('HUD-SKILL-R4 play area spans the full width from the board top to the canvas bottom', () => {
  for (const hm of HM) { const l = d3HudLayout(hm, false); expect(l.playArea).toEqual({ x: 0, y: l.board.y, w: 360, h: hm - l.board.y }); }
});
it('HUD-TOP-R12 steer hint sits under the board; D-pad mode has no hint and keys centred at the bottom', () => {
  const l = d3HudLayout(640, false);
  expect(l.hint).toEqual({ x: 100, y: l.board.y + 340 + 28, w: 160, h: 20 });
  const d = d3HudLayout(640, true);
  expect(d.hint).toBeNull();
  expect(d.dpad!.up.x + 25).toBe(180); expect(d.dpad!.left.x + 25).toBe(126); expect(d.dpad!.right.x + 25).toBe(234);
  expect(d.dpad!.down.y + 50).toBe(640 - 12);
});
it('HUD-TOP-R13 every rect is inside the canvas and nothing overlaps, D-pad on and off', () => {
  for (const hm of HM) for (const dpad of [false, true]) {
    const rs = rects(d3HudLayout(hm, dpad));
    for (const [k, r] of rs) { expect(r.x, k).toBeGreaterThanOrEqual(0); expect(r.x + r.w, k).toBeLessThanOrEqual(360); expect(r.y, k).toBeGreaterThanOrEqual(0); expect(r.y + r.h, `${hm} ${dpad} ${k}`).toBeLessThanOrEqual(hm); }
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) expect(overlap(rs[i]![1], rs[j]![1]), `${hm} ${dpad} ${rs[i]![0]}/${rs[j]![0]}`).toBe(false);
  }
});
it('D3-R8 tap targets (pause, skill tiles, D-pad keys) are at least 48 px', () => {
  for (const hm of HM) for (const dpad of [false, true]) {
    const l = d3HudLayout(hm, dpad);
    for (const r of [l.pause, l.skills[0], l.skills[1], ...(l.dpad ? [l.dpad.up, l.dpad.left, l.dpad.right, l.dpad.down] : [])]) { expect(r.w).toBeGreaterThanOrEqual(48); expect(r.h).toBeGreaterThanOrEqual(48); }
  }
});
it('MEC-003-R21 debug "+1" / "Key" on the bottom edge overlap no HUD rect', () => {
  for (const hm of [640, 780]) for (const dpad of [false, true]) {
    const l = d3HudLayout(hm, dpad), d = debugRects(hm);
    for (const b of [d.next, d.key]) for (const [name, r] of rects(l)) expect(overlap(b, r), `${hm} ${dpad} ${name}`).toBe(false);
  }
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run tests/game/d3HudLayout.test.ts --configLoader native --pool threads --maxWorkers 2`
Expected: FAIL (`levelBar` / `skillRow` / `playArea` undefined, board y 148).

- [ ] **Step 3: Implement** — replace the top of `src/game/hud/d3HudLayout.ts` up to (not including) `badgeRectForSlot` with:

```ts
// HUD-TOP-R1/R13 + HUD-SKILL-R1/R8 in-run layout in D3 board px (360 wide). Pure, no Phaser.
export const D3_RUN = {
  short: { h: 640, top: 0 }, tall: { h: 780, top: 70 },
  side: 10, boardSize: 340, boardGap: 8,
  pause: { x: 12, y: 12, d: 48 },
  levelBar: { x: 68, y: 16, w: 188, h: 40, capW: 58, capLabelFont: 10, capFont: 22, font: 16, scrimH: 26, scrimPadX: 8, mangoIcon: 16, msgIcon: 20, msgGap: 6 },
  score: { right: 12, y: 16, w: 84, h: 40, icon: 22, font: 17, padX: 12, gap: 6 },
  skillRow: { y: 68, h: 48, tile: 48, gap: 8, barH: 20, chipW: 44, chipH: 24, chipFont: 14, costFont: 12, icon: 30, ring: 4, radius: 12, tagH: 16, tagFont: 10 },
  bottom: { pad: 12, hintDy: 28 },
  hint: { x: 100, w: 160, h: 20, font: 14, shadowY: 2 },
  dpad: { key: 50, dx: 54, upDy: 0, midDy: 46, downDy: 92, block: 142 },
  debug: { nextW: 52, keyW: 64, h: 24, side: 10, bottom: 4 },
} as const;

// D4-P5-R1/R2 flat Duolingo Modern in-run metrics (360-wide board px).
export const D4_RUN = {
  board: { radius: 14, lip: 4, stroke: 5 },
  top: { pause: 48, pauseLip: 4, pillH: 40, pillLip: 4, pillFont: 20, pillPadX: 18, border: 2, bar: { h: 20, radius: 10 } },
  skill: { lip: 4, badgeFont: 14, badgeBorder: 2 },
} as const;

export interface R { x: number; y: number; w: number; h: number }
export interface D3HudLayout {
  board: R; pause: R; levelBar: R; score: R;
  skillRow: R; skills: readonly [R, R]; energy: { bar: R; chip: R };
  playArea: R; hint: R | null;
  dpad: { up: R; left: R; right: R; down: R } | null;
}
const W = 360;
// MEC-003-R21 ?debug=1 only: "+1" bottom left, "Key" bottom right, on the canvas bottom edge.
export function debugRects(hm: number): { next: R; key: R } {
  const G = D3_RUN.debug, y = hm - G.bottom - G.h;
  return { next: { x: G.side, y, w: G.nextW, h: G.h }, key: { x: W - G.side - G.keyW, y, w: G.keyW, h: G.h } };
}
const topOff = (hm: number): number => { const D = D3_RUN; return Math.round(D.short.top + (D.tall.top - D.short.top) * (hm - D.short.h) / (D.tall.h - D.short.h)); };
// HUD-SKILL-R1/R8 board rect: under the skill row; the whole top group shifts down on taller canvases.
export function boardRect(hm: number): { x: number; y: number; size: number } {
  const D = D3_RUN, y = topOff(hm) + D.skillRow.y + D.skillRow.h + D.boardGap;
  const need = D.boardGap + D.dpad.block + D.bottom.pad;
  const size = Math.min(D.boardSize, hm - y - need);
  return { x: (W - size) / 2, y, size };
}
// HUD-TOP-R1/R13 + HUD-SKILL-R1 every in-run rect for a canvas `hm` board px tall, D-pad on or off.
export function d3HudLayout(hm: number, dpad: boolean): D3HudLayout {
  const D = D3_RUN, T = topOff(hm), b = boardRect(hm), be = b.y + b.size, K = D.skillRow;
  const rowY = T + K.y, barX = D.side + K.tile + K.gap, barW = W - 2 * barX;
  const P = D.dpad, top = hm - D.bottom.pad - P.block;
  const key = (cx: number, y: number): R => ({ x: cx - P.key / 2, y, w: P.key, h: P.key });
  return {
    board: { x: b.x, y: b.y, w: b.size, h: b.size },
    pause: { x: D.pause.x, y: T + D.pause.y, w: D.pause.d, h: D.pause.d },
    levelBar: { x: D.levelBar.x, y: T + D.levelBar.y, w: D.levelBar.w, h: D.levelBar.h },
    score: { x: W - D.score.right - D.score.w, y: T + D.score.y, w: D.score.w, h: D.score.h },
    skillRow: { x: D.side, y: rowY, w: W - 2 * D.side, h: K.h },
    skills: [{ x: D.side, y: rowY, w: K.tile, h: K.tile }, { x: W - D.side - K.tile, y: rowY, w: K.tile, h: K.tile }],
    energy: {
      bar: { x: barX, y: rowY + (K.h - K.barH) / 2, w: barW, h: K.barH },
      chip: { x: (W - K.chipW) / 2, y: rowY + (K.h - K.chipH) / 2, w: K.chipW, h: K.chipH },
    },
    playArea: { x: 0, y: b.y, w: W, h: hm - b.y },
    hint: dpad ? null : { x: D.hint.x, y: be + D.bottom.hintDy, w: D.hint.w, h: D.hint.h },
    dpad: dpad ? { up: key(W / 2, top + P.upDy), left: key(W / 2 - P.dx, top + P.midDy), right: key(W / 2 + P.dx, top + P.midDy), down: key(W / 2, top + P.downDy) } : null,
  };
}
```

Delete `badgeRectForSlot` and `badgeRects`. Keep `hintPlacement` unchanged (callers will pass `[]` as badges, Task 7).

- [ ] **Step 4: Run the layout tests** — same command. Expected: PASS.

- [ ] **Step 5: Do not commit yet.** Callers (`HudTop`, `SkillButtons`, `BottomGroup`, `BannerLayer`, `hudLayout.ts`, `HudScene`) break until Tasks 6–8; this task is committed together with Task 8. Record in the task report which callers fail `npm run typecheck`.

---

### Task 2: Top bar state machine (HUD-TOP-R5, R6, R7)

**Files:**
- Create: `src/game/hud/topBarModel.ts`
- Create: `tests/game/topBarModel.test.ts`
- Modify: `config/balance.json` (`ui.topBar`), `src/core/balance.ts` (type + SPEC)

**Interfaces:**
- Consumes: `SimEvent` from `src/core`.
- Produces:
  ```ts
  export type BarTone = 'gold' | 'cyan' | 'mint' | 'warn';
  export type BarIcon = 'up' | 'star' | 'biome' | 'flag' | 'warn' | 'bolt';
  export interface BarMsg { text: string; icon: BarIcon; tone: BarTone }
  export type BarStep = { kind: 'fill'; ms: number } | { kind: 'msg'; msg: BarMsg; ms: number } | { kind: 'drain'; ms: number };
  export interface TopBarState { steps: readonly BarStep[]; leftMs: number }
  export type BarMode = { mode: 'progress' } | { mode: 'full' } | { mode: 'message'; msg: BarMsg } | { mode: 'drain'; k: number };
  export const IDLE_BAR: TopBarState;
  export function barEnqueue(s: TopBarState, steps: readonly BarStep[], max: number): TopBarState;
  export function barTick(s: TopBarState, dtMs: number): TopBarState;
  export function barMode(s: TopBarState): BarMode;
  export function eatCancelsBar(events: readonly SimEvent[]): boolean;
  ```
  Balance: `ui.topBar: { fillMs: number; msgMs: number; drainMs: number; queueMax: number }` = `{ "fillMs": 450, "msgMs": 1000, "drainMs": 350, "queueMax": 8 }`.

- [ ] **Step 1: Write the failing tests**

```ts
import { expect, it } from 'vitest';
import { barEnqueue, barMode, barTick, eatCancelsBar, IDLE_BAR, type BarStep } from '../../src/game/hud/topBarModel';

const msg = (text: string): BarStep => ({ kind: 'msg', msg: { text, icon: 'up', tone: 'gold' }, ms: 1000 });
const seq: BarStep[] = [{ kind: 'fill', ms: 450 }, msg('Level 12!'), msg('Mint Frost'), { kind: 'drain', ms: 350 }];

it('HUD-TOP-R6 idle bar shows progress; a level-up runs fill -> messages -> drain -> progress', () => {
  expect(barMode(IDLE_BAR)).toEqual({ mode: 'progress' });
  let s = barEnqueue(IDLE_BAR, seq, 8);
  expect(barMode(s)).toEqual({ mode: 'full' });
  s = barTick(s, 450); expect(barMode(s)).toEqual({ mode: 'message', msg: { text: 'Level 12!', icon: 'up', tone: 'gold' } });
  s = barTick(s, 1000); expect(barMode(s)).toMatchObject({ mode: 'message', msg: { text: 'Mint Frost' } });
  s = barTick(s, 1000); expect(barMode(s)).toEqual({ mode: 'drain', k: 0 });
  s = barTick(s, 175); expect(barMode(s)).toEqual({ mode: 'drain', k: 0.5 });
  s = barTick(s, 175); expect(barMode(s)).toEqual({ mode: 'progress' });
});
it('HUD-TOP-R5 a large dt skips across several steps; extra time is dropped when idle', () => {
  const s = barTick(barEnqueue(IDLE_BAR, seq, 8), 2000);
  expect(barMode(s)).toMatchObject({ mode: 'drain' });
  expect(barTick(s, 99_999)).toEqual(IDLE_BAR);
});
it('HUD-TOP-R5 enqueue appends behind a running sequence and caps the queue', () => {
  let s = barEnqueue(IDLE_BAR, [msg('A')], 8);
  s = barTick(s, 400);
  s = barEnqueue(s, [msg('B'), msg('C')], 2);
  expect(s.steps.length).toBe(2);
  expect(barMode(s)).toMatchObject({ msg: { text: 'A' } });
  expect(s.leftMs).toBe(600);
});
it('HUD-TOP-R7 eating cancels a showing message, but not the eat that caused the level-up', () => {
  const ate = { type: 'ate', x: 1, y: 1, golden: false, points: 1, progressGain: 1, source: 'mango' } as const;
  const lvl = { type: 'levelUp', level: 2, biome: 1, challenge: false, biomeChanged: false, clearedLevelTimeMs: 1 } as const;
  expect(eatCancelsBar([ate])).toBe(true);
  expect(eatCancelsBar([ate, lvl])).toBe(false);
  expect(eatCancelsBar([lvl])).toBe(false);
  expect(eatCancelsBar([])).toBe(false);
});
```

- [ ] **Step 2: Run to verify it fails** — `npx vitest run tests/game/topBarModel.test.ts --configLoader native --pool threads --maxWorkers 2`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement `src/game/hud/topBarModel.ts`**

```ts
import type { SimEvent } from '../../core';

export type BarTone = 'gold' | 'cyan' | 'mint' | 'warn';
export type BarIcon = 'up' | 'star' | 'biome' | 'flag' | 'warn' | 'bolt';
export interface BarMsg { text: string; icon: BarIcon; tone: BarTone }
export type BarStep = { kind: 'fill'; ms: number } | { kind: 'msg'; msg: BarMsg; ms: number } | { kind: 'drain'; ms: number };
export interface TopBarState { steps: readonly BarStep[]; leftMs: number }
export type BarMode = { mode: 'progress' } | { mode: 'full' } | { mode: 'message'; msg: BarMsg } | { mode: 'drain'; k: number };
export const IDLE_BAR: TopBarState = { steps: [], leftMs: 0 };

// HUD-TOP-R5 queued bar steps, shown one at a time; a running step is never reset.
export function barEnqueue(s: TopBarState, steps: readonly BarStep[], max: number): TopBarState {
  const all = [...s.steps, ...steps].slice(0, max);
  if (all.length === 0) return IDLE_BAR;
  return { steps: all, leftMs: s.steps.length ? s.leftMs : all[0]!.ms };
}
// HUD-TOP-R6 advances by dtMs across as many steps as needed.
export function barTick(s: TopBarState, dtMs: number): TopBarState {
  let steps = s.steps, left = s.leftMs - dtMs;
  while (steps.length && left <= 0) {
    steps = steps.slice(1);
    if (!steps.length) return IDLE_BAR;
    left += steps[0]!.ms;
  }
  return steps.length ? { steps, leftMs: left } : IDLE_BAR;
}
export function barMode(s: TopBarState): BarMode {
  const st = s.steps[0];
  if (!st) return { mode: 'progress' };
  if (st.kind === 'fill') return { mode: 'full' };
  if (st.kind === 'msg') return { mode: 'message', msg: st.msg };
  return { mode: 'drain', k: Math.min(1, Math.max(0, 1 - s.leftMs / st.ms)) };
}
// HUD-TOP-R7 an eat cancels the bar queue, except in the batch whose eat completed the level.
export function eatCancelsBar(events: readonly SimEvent[]): boolean {
  return events.some(e => e.type === 'ate') && !events.some(e => e.type === 'levelUp');
}
```

Add to `config/balance.json` under `ui` (next to `"bannerMs"`): `"topBar": {"fillMs": 450, "msgMs": 1000, "drainMs": 350, "queueMax": 8},`. In `src/core/balance.ts` add to `Balance['ui']`: `/** HUD-TOP-R6 merged top bar timings. */ topBar: { fillMs: number; msgMs: number; drainMs: number; queueMax: number };` and to SPEC `ui`: `topBar: { fillMs: 'int+', msgMs: 'int+', drainMs: 'int+', queueMax: 'int+' },`.

- [ ] **Step 4: Run tests** — the task file plus `npx vitest run tests/core/balance --configLoader native --pool threads --maxWorkers 2` (balance validation). Expected: PASS.

- [ ] **Step 5: Commit** (pure module, independent of the broken callers is not possible on one branch — so stage only, commit with Task 8). Mark the step done when tests pass.

---

### Task 3: Bar message texts and builders (HUD-TOP-R6, R8)

**Files:**
- Create: `src/game/hud/barMessages.ts`
- Modify: `src/game/text.ts` (add `bar.*` keys)
- Create: `tests/game/barMessages.test.ts`

**Interfaces:**
- Consumes: `BarStep`, `BarMsg` (Task 2); `LevelUpEvent` = `Extract<SimEvent, { type: 'levelUp' }>`; `t` from `src/game/text.ts`; `biomeName` from `src/game/hudText.ts`.
- Produces:
  ```ts
  export const BAR_TEXT_MAX = 20;
  export function levelUpSteps(e: LevelUpEvent, ctx: { shrunkTo: number | null; newCheckpoint: number | null }, b: Balance, t: T): BarStep[];
  export function msgStep(msg: BarMsg, b: Balance): BarStep;
  export function incomingMsg(family: 'fence' | 'maze' | 'terrain', t: T): BarMsg;
  export function tipMsg(key: 'orb' | 'doubleTap' | 'slotNew' | 'stolen' | 'skillNext', t: T): BarMsg;
  export function skillNewMsg(skill: SkillId, t: T): BarMsg;
  export function rejectMsg(reason: 'energy' | 'active' | 'noTarget', cost: number, t: T): BarMsg;
  export function terrainMsg(name: string, t: T): BarMsg;
  export function runStartSteps(lines: readonly string[], b: Balance): BarStep[];   // challenge line at run start
  ```

- [ ] **Step 1: Add the strings** to the table in `src/game/text.ts` (all `// HUD-TOP-R8 provisional`):

```ts
  'bar.levelUp': 'Level {n}!', 'bar.shrinks': 'Shrunk to {n}', 'bar.checkpoint': 'Next run: L{level}',
  'bar.challenge.5': 'Rock rain!', 'bar.challenge.10': 'Fence field!', 'bar.challenge.15': 'Thin ice!',
  'bar.challenge.20': 'Avalanche!', 'bar.challenge.25': 'Pet chaos!', 'bar.challenge.30': 'Final storm!',
  'bar.incoming.fence': 'Fence incoming', 'bar.incoming.maze': 'Maze incoming', 'bar.incoming.terrain': 'Ground shaking!',
  'bar.tip.orb': 'Orb = skill fuel!', 'bar.tip.doubleTap': 'Double-tap = skill', 'bar.tip.slotNew': '2nd skill slot!',
  'bar.tip.stolen': 'Bird stole a mango!', 'bar.tip.skillNext': 'New skill next run',
  'bar.skillNew': '{skill} unlocked!', 'bar.terrain': 'Map: {name}',
  'bar.reject.energy': 'Need {cost} energy', 'bar.reject.active': 'Already on!', 'bar.reject.noTarget': 'Too short to snip',
```

plus one `bar.new.<key>` for every existing `banner.new.<key>` (same keys), e.g.:

```ts
  'bar.new.rock': 'Rocks incoming', 'bar.new.rottenRock': 'Rotten = rock!', 'bar.new.fence': 'Fences ahead',
  'bar.new.terrain': 'Rising ground', 'bar.new.maze': 'Hedge mazes', 'bar.new.mud': 'Mud slows you',
  'bar.new.ice': 'Ice slides you', 'bar.new.coconut': 'Coconuts roll!', 'bar.new.gate': 'Gates open/close',
  'bar.new.spike': 'Spikes pop up!', 'bar.new.npc': 'Pets on patrol', 'bar.new.bird': 'Bird wants mango!',
  'bar.new.bomb': 'Bombs! Avoid +', 'bar.new.shrink': 'Board shrinks!',
```

(If `src/game/text.ts` has more `banner.new.*` keys than listed, add a `bar.new.*` for each, <= 20 chars.)

- [ ] **Step 2: Write the failing tests**

```ts
import { expect, it } from 'vitest';
import terrain from '../../config/terrain.json';
import { BAR_TEXT_MAX, levelUpSteps, rejectMsg, skillNewMsg, tipMsg } from '../../src/game/hud/barMessages';
import { TEXT_TABLE, t } from '../../src/game/text';   // use the exported table name in text.ts
import { loadBalance } from '../support/balance';

const b = loadBalance();
const worst = { n: 30, level: 30, cost: 80, skill: 'Mango Rain', name: '' };
const terrainNames: string[] = JSON.stringify(terrain).match(/"name"\s*:\s*"([^"]+)"/g)?.map(m => m.split('"')[3]!) ?? [];

it('HUD-TOP-R8 every bar string fits BAR_TEXT_MAX characters in the worst case, no ellipsis', () => {
  const keys = Object.keys(TEXT_TABLE).filter(k => k.startsWith('bar.'));
  expect(keys.length).toBeGreaterThan(20);
  for (const k of keys) {
    const names = k === 'bar.terrain' ? terrainNames : [''];
    for (const name of names) { const s = t(k, { ...worst, name }); expect(s.length, `${k} "${s}"`).toBeLessThanOrEqual(BAR_TEXT_MAX); expect(s).not.toContain('…'); }
  }
});
it('HUD-TOP-R8 every hazard intro has a short bar text', () => {
  for (const k of Object.keys(TEXT_TABLE).filter(k => k.startsWith('banner.new.'))) expect(TEXT_TABLE, k).toHaveProperty(k.replace('banner.', 'bar.'));
});
it('HUD-TOP-R6 level-up: fill, Level n!, challenge, biome, shrink, checkpoint, hazard intro, then drain', () => {
  const e = { type: 'levelUp', level: 10, biome: 3, challenge: true, biomeChanged: true, unlocked: 'fence', clearedLevelTimeMs: 1 } as const;
  const steps = levelUpSteps(e, { shrunkTo: 5, newCheckpoint: 10 }, b, t);
  expect(steps.map(s => s.kind)).toEqual(['fill', 'msg', 'msg', 'msg', 'msg', 'msg', 'msg', 'drain']);
  expect(steps[0]).toEqual({ kind: 'fill', ms: b.ui.topBar.fillMs });
  expect(steps[1]).toEqual({ kind: 'msg', msg: { text: 'Level 10!', icon: 'up', tone: 'gold' }, ms: b.ui.topBar.msgMs });
  expect(steps.at(-1)).toEqual({ kind: 'drain', ms: b.ui.topBar.drainMs });
  const plain = levelUpSteps({ ...e, challenge: false, biomeChanged: false, unlocked: undefined }, { shrunkTo: null, newCheckpoint: null }, b, t);
  expect(plain.map(s => s.kind)).toEqual(['fill', 'msg', 'drain']);
});
it('HUD-TOP-R8 messages carry an icon (never colour alone)', () => {
  expect(rejectMsg('energy', 40, t)).toEqual({ text: 'Need 40 energy', icon: 'bolt', tone: 'warn' });
  expect(tipMsg('orb', t).icon).toBe('bolt');
  expect(skillNewMsg('shield', t)).toEqual({ text: 'Shield unlocked!', icon: 'star', tone: 'cyan' });
});
```

(Adjust the `TEXT_TABLE` import to whatever the string table is exported as in `src/game/text.ts`; if it is not exported, export it.)

- [ ] **Step 3: Run to verify it fails** — `npx vitest run tests/game/barMessages.test.ts --configLoader native --pool threads --maxWorkers 2`. Expected: FAIL (module not found).

- [ ] **Step 4: Implement `src/game/hud/barMessages.ts`**

```ts
import type { Balance, SimEvent, SkillId } from '../../core';
import { biomeName } from '../hudText';
import type { T } from './hudModel';
import type { BarMsg, BarStep } from './topBarModel';

export const BAR_TEXT_MAX = 20;
type LevelUpEvent = Extract<SimEvent, { type: 'levelUp' }>;
const m = (text: string, icon: BarMsg['icon'], tone: BarMsg['tone']): BarMsg => ({ text, icon, tone });
export const msgStep = (msg: BarMsg, b: Balance): BarStep => ({ kind: 'msg', msg, ms: b.ui.topBar.msgMs });

// HUD-TOP-R6 level-up sequence inside the bar (replaces the banner band queue).
export function levelUpSteps(e: LevelUpEvent, ctx: { shrunkTo: number | null; newCheckpoint: number | null }, b: Balance, t: T): BarStep[] {
  const T0 = b.ui.topBar, out: BarStep[] = [{ kind: 'fill', ms: T0.fillMs }, msgStep(m(t('bar.levelUp', { n: e.level }), 'up', 'gold'), b)];
  if (e.challenge) out.push(msgStep(m(t(`bar.challenge.${e.level}`), 'star', 'gold'), b));
  if (e.biomeChanged) out.push(msgStep(m(biomeName(e.biome, t), 'biome', 'cyan'), b));
  if (ctx.shrunkTo !== null) out.push(msgStep(m(t('bar.shrinks', { n: ctx.shrunkTo }), 'up', 'cyan'), b));
  if (ctx.newCheckpoint !== null) out.push(msgStep(m(t('bar.checkpoint', { level: ctx.newCheckpoint }), 'flag', 'mint'), b));
  if (e.unlocked) out.push(msgStep(m(t(`bar.new.${e.unlocked}`), 'warn', 'warn'), b));
  out.push({ kind: 'drain', ms: T0.drainMs });
  return out;
}
export const incomingMsg = (family: 'fence' | 'maze' | 'terrain', t: T): BarMsg => m(t(`bar.incoming.${family}`), 'warn', 'warn');
export const tipMsg = (key: 'orb' | 'doubleTap' | 'slotNew' | 'stolen' | 'skillNext', t: T): BarMsg => m(t(`bar.tip.${key}`), key === 'stolen' ? 'warn' : 'bolt', key === 'stolen' ? 'warn' : 'cyan');
export const skillNewMsg = (skill: SkillId, t: T): BarMsg => m(t('bar.skillNew', { skill: t(`skill.${skill}.name`) }), 'star', 'cyan');
export const rejectMsg = (reason: 'energy' | 'active' | 'noTarget', cost: number, t: T): BarMsg => m(t(`bar.reject.${reason}`, { cost }), 'bolt', 'warn');
export const terrainMsg = (name: string, t: T): BarMsg => m(t('bar.terrain', { name }), 'biome', 'cyan');
// MEC-003 §8 run-start challenge line, shown after the countdown "go".
export const runStartSteps = (lines: readonly string[], b: Balance): BarStep[] => lines.map(text => msgStep(m(text, 'star', 'gold'), b));
```

If a terrain template name makes `bar.terrain` exceed 20 characters, change `'bar.terrain'` to `'{name}'` (icon `biome` already says "map") and re-run.

- [ ] **Step 5: Run tests** — Expected: PASS. Stage; commit with Task 8.

---

### Task 4: Skill row model (HUD-SKILL-R2, R3, R5, R6, HUD-TOP-R10)

**Files:**
- Create: `src/game/hud/skillRowModel.ts`
- Create: `tests/game/skillRowModel.test.ts`

**Interfaces:**
- Consumes: `SkillView` from `src/game/hud/hudModel.ts` (`{ slot, id, cost, state: 'off'|'ready'|'active', ring, charge }`), `Balance`.
- Produces:
  ```ts
  export type SlotCell = { kind: 'skill'; view: SkillView; isNew: boolean } | { kind: 'locked'; unlockLevel: number | null };
  export interface SkillRowView { visible: boolean; energy: number; cells: readonly [SlotCell, SlotCell]; halves: readonly [number | null, number | null]; single: 0 | 1 | null }
  export function skillRowView(level: number, energy: number, skills: readonly [SkillView | null, SkillView | null], newSlots: ReadonlySet<0 | 1>, b: Balance): SkillRowView;
  export function doubleTapSlot(side: 0 | 1, row: SkillRowView): 0 | 1;
  export interface NewTags { slots: ReadonlyMap<0 | 1, number> }   // slot -> level until which the NEW tag shows
  export const NO_NEW_TAGS: NewTags;
  export function newTagsOnUnlock(s: NewTags, slot: 0 | 1, level: number): NewTags;
  export function newTagsOnCast(s: NewTags, slot: 0 | 1): NewTags;
  export function newTagsAt(s: NewTags, level: number): ReadonlySet<0 | 1>;
  ```

- [ ] **Step 1: Write the failing tests**

```ts
import { expect, it } from 'vitest';
import { doubleTapSlot, newTagsAt, newTagsOnCast, newTagsOnUnlock, NO_NEW_TAGS, skillRowView } from '../../src/game/hud/skillRowModel';
import type { SkillView } from '../../src/game/hud/hudModel';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const sk = (slot: 0 | 1, id: SkillView['id'], cost: number, state: SkillView['state'] = 'off'): SkillView => ({ slot, id, cost, state, ring: null, charge: 0, leftMs: 0 });   // leftMs added in Task 6
const none = new Set<0 | 1>();

it('HUD-SKILL-R2 each half = min(1, energy / cost of that side), display-only cap', () => {
  const v = skillRowView(11, 30, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30, 'ready')], none, b);
  expect(v.halves).toEqual([0.75, 1]);
  expect(skillRowView(11, 100, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30)], none, b).halves).toEqual([1, 1]);
  expect(v.energy).toBe(30);
});
it('HUD-SKILL-R5 one skill: the other cell is a locked socket with its unlock level, its half is null, single = that slot', () => {
  const v = skillRowView(4, 20, [sk(0, 'slowmo', 40), null], none, b);
  expect(v.cells[1]).toEqual({ kind: 'locked', unlockLevel: b.loadout.secondSlotLevel });
  expect(v.halves).toEqual([0.5, null]);
  expect(v.single).toBe(0);
});
it('HUD-SKILL-R6 L1 hides the row; from orbFromLevel the row shows two locked sockets', () => {
  expect(skillRowView(1, 0, [null, null], none, b).visible).toBe(false);
  const v = skillRowView(b.energy.orbFromLevel, 15, [null, null], none, b);
  expect(v.visible).toBe(true);
  expect(v.cells).toEqual([{ kind: 'locked', unlockLevel: b.skills[b.loadout.order[0]!].unlockLevel }, { kind: 'locked', unlockLevel: b.loadout.secondSlotLevel }]);
});
it('HUD-SKILL-R5 an empty slot already past its unlock level shows no level label', () => {
  expect(skillRowView(12, 0, [sk(0, 'slowmo', 40), null], none, b).cells[1]).toEqual({ kind: 'locked', unlockLevel: null });
});
it('HUD-SKILL-R4/R5 double-tap side -> slot: own skill, else the single skill, else the side (denied later)', () => {
  const two = skillRowView(11, 0, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30)], none, b);
  expect(doubleTapSlot(0, two)).toBe(0); expect(doubleTapSlot(1, two)).toBe(1);
  const one = skillRowView(4, 0, [sk(0, 'slowmo', 40), null], none, b);
  expect(doubleTapSlot(1, one)).toBe(0);
  const zero = skillRowView(2, 0, [null, null], none, b);
  expect(doubleTapSlot(1, zero)).toBe(1);
});
it('HUD-TOP-R10 NEW tag: shown from unlock through the next level, cleared by the first cast', () => {
  let s = newTagsOnUnlock(NO_NEW_TAGS, 1, 6);
  expect([...newTagsAt(s, 6)]).toEqual([1]); expect([...newTagsAt(s, 7)]).toEqual([1]); expect([...newTagsAt(s, 8)]).toEqual([]);
  s = newTagsOnCast(s, 1); expect([...newTagsAt(s, 6)]).toEqual([]);
  const v = skillRowView(6, 0, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30)], new Set([1 as const]), b);
  expect(v.cells[1]).toMatchObject({ kind: 'skill', isNew: true });
});
```

- [ ] **Step 2: Run to verify it fails** — `npx vitest run tests/game/skillRowModel.test.ts --configLoader native --pool threads --maxWorkers 2`. Expected: FAIL.

- [ ] **Step 3: Implement `src/game/hud/skillRowModel.ts`**

```ts
import type { Balance } from '../../core';
import type { SkillView } from './hudModel';

export type SlotCell = { kind: 'skill'; view: SkillView; isNew: boolean } | { kind: 'locked'; unlockLevel: number | null };
export interface SkillRowView { visible: boolean; energy: number; cells: readonly [SlotCell, SlotCell]; halves: readonly [number | null, number | null]; single: 0 | 1 | null }
const half = (energy: number, k: SkillView | null): number | null => (k ? (k.cost > 0 ? Math.min(1, Math.max(0, energy / k.cost)) : 1) : null);

// HUD-SKILL-R1..R6 everything the skill row shows, as plain data.
export function skillRowView(level: number, energy: number, skills: readonly [SkillView | null, SkillView | null], newSlots: ReadonlySet<0 | 1>, b: Balance): SkillRowView {
  const firstUnlock = b.skills[b.loadout.order[0]!].unlockLevel;
  const unlockAt = [firstUnlock, b.loadout.secondSlotLevel] as const;
  const cell = (slot: 0 | 1): SlotCell => {
    const k = skills[slot];
    if (k) return { kind: 'skill', view: k, isNew: newSlots.has(slot) };
    return { kind: 'locked', unlockLevel: level < unlockAt[slot] ? unlockAt[slot] : null };
  };
  const has = [skills[0] !== null, skills[1] !== null] as const;
  return {
    visible: level >= b.energy.orbFromLevel || has[0] || has[1],
    energy,
    cells: [cell(0), cell(1)],
    halves: [half(energy, skills[0]), half(energy, skills[1])],
    single: has[0] && !has[1] ? 0 : has[1] && !has[0] ? 1 : null,
  };
}
// HUD-SKILL-R4/R5 which slot a double-tap on a screen half fires.
export function doubleTapSlot(side: 0 | 1, row: SkillRowView): 0 | 1 {
  if (row.cells[side].kind === 'skill') return side;
  return row.single ?? side;
}

export interface NewTags { slots: ReadonlyMap<0 | 1, number> }
export const NO_NEW_TAGS: NewTags = { slots: new Map() };
// HUD-TOP-R10 NEW tag lifetime: from the unlock level through the next level, or until the first cast.
export function newTagsOnUnlock(s: NewTags, slot: 0 | 1, level: number): NewTags { const m = new Map(s.slots); m.set(slot, level + 1); return { slots: m }; }
export function newTagsOnCast(s: NewTags, slot: 0 | 1): NewTags { if (!s.slots.has(slot)) return s; const m = new Map(s.slots); m.delete(slot); return { slots: m }; }
export function newTagsAt(s: NewTags, level: number): ReadonlySet<0 | 1> { return new Set([...s.slots].filter(([, until]) => level <= until).map(([slot]) => slot)); }
```

- [ ] **Step 4: Run tests** — Expected: PASS. Stage; commit with Task 8.

---

### Task 5: Double-tap halves input (HUD-SKILL-R4)

**Files:**
- Create: `src/game/input/doubleTap.ts` (restore from commit `6a54db4`, header comment changed)
- Create: `tests/game/doubleTap.test.ts` (restore from `6a54db4`, IDs renamed)
- Modify: `src/game/input/swipe.ts`, `src/game/scenes/GameScene.ts`
- Modify: `config/balance.json` (`ui.doubleTap`), `src/core/balance.ts`

**Interfaces:**
- Produces:
  ```ts
  // doubleTap.ts
  export interface DoubleTapCfg { windowMs: number; tapMaxMs: number; tapMaxMovePx: number; maxGapPx: number; deadZonePx: number }
  export interface DoubleTap { down(x: number, y: number, t: number): void; up(x: number, y: number, t: number, mid: number): 0 | 1 | null; cancel(): void }
  export function createDoubleTap(cfg: DoubleTapCfg): DoubleTap;
  // swipe.ts
  export interface SwipeOptions { tapZones?: readonly Phaser.GameObjects.Zone[]; onDoubleTap?: (side: 0 | 1) => void }
  export function bindSwipe(scene: GameScene, boardZone: Phaser.GameObjects.Zone, opts?: SwipeOptions): void;
  // GameScene emits on its own events: 'skill-doubletap' (side: 0 | 1)
  ```
  Balance: `ui.doubleTap: { windowMs: 280, tapMaxMs: 200, tapMaxMovePx: 12, maxGapPx: 48, deadZonePx: 0, turnGuardMs: 150 }`.

- [ ] **Step 1: Restore the pure detector and its tests**

Run: `git show 6a54db4:src/game/input/doubleTap.ts > src/game/input/doubleTap.ts` and `git show 6a54db4:tests/game/doubleTap.test.ts > tests/game/doubleTap.test.ts`.
In `doubleTap.ts` change the first comment line to `// HUD-SKILL-R4 pure double-tap detector: left half of the screen = side 0, right half = side 1.` In the test file replace `PAD-PROTO`/`PAD-R2` with `HUD-SKILL-R4` in names.

- [ ] **Step 2: Run** — `npx vitest run tests/game/doubleTap.test.ts --configLoader native --pool threads --maxWorkers 2`. Expected: PASS (6 tests).

- [ ] **Step 3: Balance** — add under `ui` in `config/balance.json`: `"doubleTap": {"windowMs": 280, "tapMaxMs": 200, "tapMaxMovePx": 12, "maxGapPx": 48, "deadZonePx": 0, "turnGuardMs": 150},`; in `src/core/balance.ts` add the type `/** HUD-SKILL-R4 double-tap halves (CSS px, ms). */ doubleTap: { windowMs: number; tapMaxMs: number; tapMaxMovePx: number; maxGapPx: number; deadZonePx: number; turnGuardMs: number };` and SPEC `doubleTap: { windowMs: 'int+', tapMaxMs: 'int+', tapMaxMovePx: 'num+', maxGapPx: 'num+', deadZonePx: 'num0', turnGuardMs: 'int0' },`.

- [ ] **Step 4: Wire `swipe.ts`** — replace the file body with:

```ts
import Phaser from 'phaser';
import { BOARD } from '../layout';
import type { GameScene } from '../scenes/GameScene';
import { createDoubleTap } from './doubleTap';
import { swipeDir, swipePoint, swipeThreshold } from './swipeMath';

/** HUD-SKILL-R4 extra zones that only feed taps (never start a swipe) and the double-tap hook. */
export interface SwipeOptions { tapZones?: readonly Phaser.GameObjects.Zone[]; onDoubleTap?: (side: 0 | 1) => void }
type Pt = { x: number; y: number };

// GDD-13 one board-started pointer drives chained swipes in CSS pixels; HUD-SKILL-R4 releases also feed the double-tap detector.
export function bindSwipe(scene: GameScene, boardZone: Phaser.GameObjects.Zone, opts: SwipeOptions = {}): void {
  let anchor: Pt | null = null;
  let pointerId: number | null = null;
  let touchId: number | null = null;
  let tapId: number | null = null; let tapTouch: number | null = null;
  let lastTurnAt = -Infinity;
  const cfg = scene.balance.ui.doubleTap;
  const taps = opts.onDoubleTap ? createDoubleTap(cfg) : null;
  const now = (): number => performance.now();
  const midX = (): number => { const r = scene.game.canvas.getBoundingClientRect(); return r.left + r.width / 2; };
  const tapDown = (pointer: Phaser.Input.Pointer): void => {
    if (!taps || tapId !== null) return;
    const p = swipePoint(pointer.event, pointer.identifier); if (!p) return;
    tapId = pointer.id; tapTouch = 'changedTouches' in pointer.event ? pointer.identifier : null;
    taps.down(p.x, p.y, now());
  };
  const tapUp = (at: Pt | null): void => {
    if (tapId === null) return;
    tapId = null; tapTouch = null;
    if (!taps) return;
    if (!at) { taps.cancel(); return; }
    const t = now(), side = taps.up(at.x, at.y, t, midX());
    if (side !== null && t - lastTurnAt >= cfg.turnGuardMs) opts.onDoubleTap?.(side);
  };
  const down = (pointer: Phaser.Input.Pointer): void => {
    tapDown(pointer);
    if (pointerId !== null) return;
    anchor = swipePoint(pointer.event, pointer.identifier);
    if (anchor) { pointerId = pointer.id; touchId = 'changedTouches' in pointer.event ? pointer.identifier : null; }
  };
  const move = (pointer: Phaser.Input.Pointer): void => {
    if (!anchor || pointer.id !== pointerId) return;
    scene.trailPoint(pointer.x, pointer.y); // D3-R25
    const point = swipePoint(pointer.event, pointer.identifier);
    if (!point) return;
    const b = scene.balance;
    const threshold = swipeThreshold(BOARD.size / scene.scale.displayScale.x, b.ui.swipeMinPx, b.ui.swipeBoardFactor);
    const dir = swipeDir(point.x - anchor.x, point.y - anchor.y, threshold);
    if (!dir) return;
    scene.turn(...dir);
    anchor = point; lastTurnAt = now();
    taps?.cancel(); // HUD-SKILL-R4 a swipe never completes a double-tap
  };
  const clear = (): void => { if (pointerId !== null) scene.trailEnd(); anchor = null; pointerId = null; touchId = null; };
  const up = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.id === tapId) tapUp(swipePoint(pointer.event, pointer.identifier));
    if (pointer.id === pointerId) clear();
  };
  // GDD-13 HUD scene capture may swallow Phaser pointerup; native releases still end the board swipe and the tap.
  const mouseUp = (e: MouseEvent): void => { if (tapTouch === null) tapUp({ x: e.clientX, y: e.clientY }); if (touchId === null) clear(); };
  const touchEnd = (event: TouchEvent): void => {
    for (let i = 0; i < event.changedTouches.length; i++) {
      const tch = event.changedTouches[i]!;
      if (tch.identifier === tapTouch) tapUp(event.type === 'touchcancel' ? null : { x: tch.clientX, y: tch.clientY });
      if (tch.identifier === touchId) clear();
    }
  };
  const cancel = (): void => { tapUp(null); clear(); };
  boardZone.on('pointerdown', down);
  for (const z of opts.tapZones ?? []) z.on('pointerdown', tapDown);
  scene.input.on('pointermove', move);
  scene.input.on('pointerup', up);
  scene.input.on('pointerupoutside', up);
  scene.game.canvas.addEventListener('pointercancel', cancel);
  window.addEventListener('mouseup', mouseUp, true);
  window.addEventListener('touchend', touchEnd, true);
  window.addEventListener('touchcancel', touchEnd, true);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    cancel();
    boardZone.off('pointerdown', down);
    for (const z of opts.tapZones ?? []) z.off('pointerdown', tapDown);
    scene.input.off('pointermove', move);
    scene.input.off('pointerup', up);
    scene.input.off('pointerupoutside', up);
    scene.game.canvas.removeEventListener('pointercancel', cancel);
    window.removeEventListener('mouseup', mouseUp, true);
    window.removeEventListener('touchend', touchEnd, true);
    window.removeEventListener('touchcancel', touchEnd, true);
  });
}
```

- [ ] **Step 5: Wire `GameScene.ts`** — where it does `bindSwipe(this, zone);` replace with:

```ts
    // HUD-SKILL-R4 taps below the board feed the double-tap detector only (swipes still start on the board). HUD objects
    // (Pause, skill tiles, D-pad keys) live in the Hud scene above and swallow their own taps (setGlobalTopOnly).
    const below = BOARD.y + BOARD.size;
    const tapZone = this.add.zone(0, below, this.scale.width, this.scale.height - below).setOrigin(0).setInteractive().setName('tap-zone');
    bindSwipe(this, zone, { tapZones: [tapZone], onDoubleTap: side => this.events.emit('skill-doubletap', side) });
```

- [ ] **Step 6: Run** — `npx vitest run tests/game/doubleTap.test.ts tests/game/swipe --configLoader native --pool threads --maxWorkers 2` (plus any test that imports `bindSwipe`; find with `grep -rl bindSwipe tests`). Expected: PASS. Stage; commit with Task 8.

---

### Task 6: HudTop view — merged bar + fixed score (HUD-TOP-R1..R6, R9)

**Files:**
- Modify: `src/game/hud/hudModel.ts` (HudView: add `level`, `challenge`, `maxed`; replace `chip` with `wait`; add `scoreLabel`)
- Rewrite: `src/game/hud/HudTop.ts`
- Modify: `src/game/uiTokens.ts` (`TOKENS.d4run.bar`)
- Modify: `tests/game/hudModel.test.ts`, `tests/game/hudViews.test.ts` (HudTop cases)

**Interfaces:**
- Consumes: `D3HudLayout.levelBar/score/pause` (Task 1), `BarMode` (Task 2).
- Produces:
  ```ts
  // hudModel.ts
  export interface SkillView { slot: 0 | 1; id: SkillId; cost: number; state: SkillState; ring: number | null; charge: number; leftMs: number }   // leftMs: active effect ms left, else 0
  export interface HudView {
    level: number; challenge: boolean; maxed: boolean; biomeName: string; quota: { done: string; total: string };
    score: string; scoreValue: number; energy: { text: string; fill: number };
    quotaFill: number; quotaLast: boolean;
    skills: readonly [SkillView | null, SkillView | null];
    wait: string | null;           // steer prompt while status is 'waiting', else null
  }
  export function hudView(s: HudSnap, b: Balance, t: T, wait?: { touch: boolean } | null): HudView;
  export function scoreLabel(n: number): string;   // HUD-TOP-R4: '9999', '10k', '12.4k'
  // HudTop.ts
  class HudTop { constructor(scene, l: D3HudLayout, onPause: () => void); place(l): void;
    apply(v: HudView, bar: BarMode, paused: boolean, pauseEnabled: boolean, storm?: boolean): void;
    tick(now: number): void; point(t: 'score' | 'levelBar'): Pt; bump(t: 'score' | 'levelBar', scale: number, ms: number): void; scoreText(): string }
  ```
  Tokens: `TOKENS.d4run.bar = { goldInk: '#4A2500', scrim: '#07242A', cyanTint: '#DDFBFF', cyanInk: '#072C31', mintTint: '#DFF7E8', mintInk: '#0B4A2A', warnTint: '#FFE6D9', warnInk: '#7A1E00', capChallenge: '#FFC800' }`.

- [ ] **Step 1: Failing model tests** — in `tests/game/hudModel.test.ts` replace chip/ramp/checkpoint expectations with:

```ts
it('HUD-TOP-R2/R3 hudView exposes level number, challenge flag and maxed; no chip (HUD-TOP-R12)', () => {
  const v = hudView({ ...snap, level: 15, challenge: true }, b, t);
  expect(v).toMatchObject({ level: 15, challenge: true, maxed: false, wait: null });
  expect('chip' in v).toBe(false);
  expect(hudView({ ...snap, level: b.level.maxLevel }, b, t)).toMatchObject({ maxed: true, quotaFill: 1 });
});
it('HUD-TOP-R12 wait prompt only while waiting', () => {
  expect(hudView(snap, b, t, { touch: true }).wait).toBe(t('hud.wait.touch'));
});
it('HUD-TOP-R4 scoreLabel: up to 4 digits as is, then one-decimal k', () => {
  expect(scoreLabel(9999)).toBe('9999'); expect(scoreLabel(10000)).toBe('10k'); expect(scoreLabel(12450)).toBe('12.4k'); expect(scoreLabel(100000)).toBe('100k');
});
```

(`snap` / `b` / `t` = the fixtures already used in that file.)

- [ ] **Step 2: Run** — `npx vitest run tests/game/hudModel.test.ts ...`. Expected: FAIL.

- [ ] **Step 3: Implement `hudModel.ts` changes** — new `hudView` signature (drop the `hint` parameter), return:

```ts
  const max = s.level >= b.level.maxLevel;
  return {
    level: s.level, challenge: s.challenge, maxed: max, biomeName: biomeName(s.biome, t),
    quota: max ? { done: t('hud.quotaMax'), total: '' } : { done: String(s.progress), total: `/${s.need}` },
    score: scoreLabel(s.score), scoreValue: s.score, energy: { text: String(s.energy), fill: clamp01(s.energy / s.energyMax) },
    quotaFill: max ? 1 : clamp01(s.progress / s.need), quotaLast: !max && s.need - s.progress === 1,
    skills: [skill(0), skill(1)],
    wait: wait ? t(wait.touch ? 'hud.wait.touch' : 'hud.wait.keys') : null,
  };
```

and add:

```ts
// HUD-TOP-R4 fixed-width score: 4 digits as is, then thousands with one decimal ("12.4k").
export function scoreLabel(n: number): string {
  if (n < 10000) return String(n);
  const k = Math.floor(n / 100) / 10;
  return `${Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)}k`;
}
```

In the `skill()` helper add `leftMs: k.active ? k.leftMs : 0` (HUD-TOP-R11 countdown seconds). Remove `levelTitle` usage from `hudView` (keep the `levelTitle` helper in `hudText.ts` if other callers use it; check with gitnexus `impact levelTitle`). `HudSnap` drops `rampActive | rampMangoesLeft | startLevel` only if no other user remains.

- [ ] **Step 4: Run** — Expected: PASS.

- [ ] **Step 5: Rewrite `HudTop.ts`** — keep the pause button block and `drawFlatPill` / `drawPause` exactly as today. Replace Level pill + mango row with the merged bar, and the score layout with a fixed rect:

```ts
// HUD-TOP-R1..R6 merged level/progress bar: flush "LV n" cap, gold fill, scrim label with mango icon; or one bar message.
private drawBar(v: HudView, mode: BarMode, shownFill: number): void {
  const L = D3_RUN.levelBar, r = this.l.levelBar, x = d3(r.x), y = d3(r.y), w = d3(r.w), h = d3(r.h), rad = h / 2;
  const T = TOKENS.d4run, B = T.bar, msg = mode.mode === 'message' ? mode.msg : null;
  const capW = msg ? 0 : d3(L.capW), trackX = x + capW, trackW = w - capW;
  const g = this.barG.clear();
  drawFlatPill(g, w, h, d3(D4_RUN.top.pillLip), d3(D4_RUN.top.border), toInt(T.hud.surface), toInt(T.hud.border), toInt(T.hud.lip), toInt(T.hud.innerLip));
  g.setPosition(x + w / 2, y + h / 2);
  const f = this.fillG.clear();
  if (msg) {
    const tint = msg.tone === 'gold' ? T.hud.mango : msg.tone === 'cyan' ? B.cyanTint : msg.tone === 'mint' ? B.mintTint : B.warnTint;
    f.fillStyle(toInt(tint), 1).fillRoundedRect(x + 2, y + 2, w - 4, h - 4, rad - 2);
  } else {
    const k = mode.mode === 'full' ? 1 : mode.mode === 'drain' ? 1 - mode.k * (1 - shownFill) : shownFill;
    f.fillStyle(toInt(T.hud.track), 1).fillRoundedRect(trackX, y + 2, trackW - 2, h - 4, { tl: 0, bl: 0, tr: rad - 2, br: rad - 2 });
    if (k > 0) f.fillStyle(toInt(T.hud.mango), 1).fillRoundedRect(trackX, y + 2, Math.max(d3(4), (trackW - 2) * k), h - 4, { tl: 0, bl: 0, tr: rad - 2, br: rad - 2 });
  }
  // cap: "LV" + number; gold with a star pip on challenge / max (ink stays dark: never white on gold)
  const gold = v.challenge || v.maxed;
  this.cap.setVisible(!msg);
  if (!msg) {
    const c = this.capG.clear();
    c.fillStyle(toInt(gold ? B.capChallenge : T.hud.surface), 1).fillRoundedRect(x + 2, y + 2, capW - 2, h - 4, { tl: rad - 2, bl: rad - 2, tr: 0, br: 0 });
    this.capLv.setColor(gold ? B.goldInk : T.hud.ink); this.capNum.setText(String(v.level)).setColor(gold ? B.goldInk : T.hud.ink);
    this.capStar.setVisible(gold);
  }
  // right label: scrim pill + mango icon + "n/N" (white on scrim) or "MAX" (gold ink on gold)
  const showLabel = !msg;
  this.label.setVisible(showLabel); this.labelIcon.setVisible(showLabel && !v.maxed); this.scrim.setVisible(showLabel && !v.maxed);
  if (showLabel) {
    if (v.maxed) this.label.setText(v.quota.done.toUpperCase()).setColor(B.goldInk).setPosition(trackX + trackW / 2, y + h / 2);
    else this.layoutLabel(`${v.quota.done}${v.quota.total}`, x + w, y + h / 2);
  }
  // message: icon + text centred on the whole bar
  this.msgIcon.setVisible(!!msg); this.msgText.setVisible(!!msg);
  if (msg) {
    const ink = msg.tone === 'gold' ? B.goldInk : msg.tone === 'cyan' ? B.cyanInk : msg.tone === 'mint' ? B.mintInk : B.warnInk;
    this.msgText.setText(msg.text).setColor(ink);
    this.msgIcon.setTexture(hudIconKey(msg.icon)).setDisplaySize(d3(L.msgIcon), d3(L.msgIcon)).setTint(toInt(ink));
    const total = d3(L.msgIcon) + d3(L.msgGap) + this.msgText.width, x0 = x + (w - total) / 2;
    this.msgIcon.setPosition(x0 + d3(L.msgIcon) / 2, y + h / 2); this.msgText.setPosition(x0 + d3(L.msgIcon) + d3(L.msgGap), y + h / 2);
  }
}
```

Implementation notes for the engineer (all required):
- Create in the constructor: `barG`, `fillG`, `capG` graphics; `cap` container with `capLv` (text "LV", `FONT_UI` 900, `d3(L.capLabelFont)`), `capNum` (`FONT_TITLE`, `d3(L.capFont)`), `capStar` (image `hudIconKey('star')`, 12 px, top-right of the cap); `scrim` graphics, `labelIcon` (image `hudIconKey('mango')`, `d3(L.mangoIcon)`), `label` (text `FONT_UI` 900 `d3(L.font)`, white `#FFFFFF`, name `quota-label`); `msgIcon` image and `msgText` (text `FONT_TITLE` `d3(L.font)`, name `bar-message`). Names `level` (on `capNum`) and `score` stay for existing probes.
- `layoutLabel(text, right, cy)`: text width + icon + 2*scrimPadX = scrim width, scrim height `d3(L.scrimH)`, `fillStyle(toInt(B.scrim), 0.88).fillRoundedRect(...)` right-aligned 4 px inside the bar end, icon then text.
- Keep the existing quota easing (`quotaEase`, `syncBars`) to produce `shownFill`; under `mode.mode === 'drain'` the drawn fill goes from 1 down to `shownFill`.
- HUD-TOP-R6 bounce: when `mode` changes to `message` and the tone is `gold`, `this.motion.snap(this.msgText, this.cfg.releaseOvershoot, this.cfg.tapUpMs)` unless `reduceMotion()`. HUD-TOP-R9 needs no new code: the existing `levelGlow` board juice (`src/game/juice/juiceMap.ts` case `levelUp`) is the board pulse; verify it in Task 10.
- Score: `layoutScore` uses the fixed rect `this.l.score` (x, w) — no per-digit width; text = `v.score` (already `scoreLabel`).
- `point('levelBar')` = centre of `l.levelBar`; `bump('levelBar')` snaps `label` + `labelIcon`.
- Delete `levelTitleChanged` usage; `hudMotion.levelTitleChanged` may be deleted if it has no other caller.

- [ ] **Step 6: Update `tests/game/hudViews.test.ts` HudTop cases** — replace the "shows level, biome, quota..." test with:

```ts
it('HUD-TOP-R2/R3 HudTop shows the LV cap number and n/N; HUD-TOP-R5 a message replaces both', () => {
  const h = sceneHarness(); const top = new HudTop(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {});
  const v = hudView(snap, b, t);
  top.apply(v, { mode: 'progress' }, false, true);
  expect(h.find('level').text).toBe(String(snap.level)); expect(h.find('quota-label').text).toBe(`${snap.progress}/${snap.need}`);
  top.apply(v, { mode: 'message', msg: { text: 'Level 12!', icon: 'up', tone: 'gold' } }, false, true);
  expect(h.find('bar-message').text).toBe('Level 12!'); expect(h.find('quota-label').visible).toBe(false);
});
```

Keep the pause-button tests; delete the "level ribbon text keeps its fixed white style" and "level title change slides in" tests (feature removed).

- [ ] **Step 7: Run** — `npx vitest run tests/game/hudModel.test.ts tests/game/hudViews.test.ts ...`. Expected: HudTop/hudModel cases PASS (SkillButtons/BannerLayer cases are handled in Tasks 7–8). Stage.

---

### Task 7: SkillRow view, slim BottomGroup, SlowmoTint (HUD-SKILL-R1..R7, HUD-TOP-R10, R11)

**Files:**
- Create: `src/game/hud/SkillRow.ts`, `src/game/hud/SlowmoTint.ts`
- Modify: `src/game/hud/gaugeGeometry.ts` (add `perimeterPath`)
- Modify: `src/game/hud/BottomGroup.ts` (keep only steer hint + finger)
- Delete: `src/game/hud/SkillButtons.ts`, `tests/game/skillButtons.test.ts`
- Create: `tests/game/skillRow.test.ts`, add case to `tests/game/hudViews.test.ts`

**Interfaces:**
- Consumes: `SkillRowView`, `SlotCell` (Task 4); `D3HudLayout.skills/energy/skillRow` (Task 1).
- Produces:
  ```ts
  // gaugeGeometry.ts — HUD-TOP-R11 countdown around a rounded tile, clockwise from top-centre
  export function perimeterPath(w: number, h: number, r: number, frac: number, steps?: number): { x: number; y: number }[];
  // SkillRow.ts
  class SkillRow {
    constructor(scene: Phaser.Scene, l: D3HudLayout, onUse: (slot: 0 | 1) => void, b: Balance, onDenied?: (slot: 0 | 1) => void);
    place(l: D3HudLayout): void; apply(row: SkillRowView): void; tick(now: number): void;
    point(slot: 0 | 1): Pt; energyPoint(): Pt; bumpEnergy(scale: number, ms: number): void;
    shake(slot: 0 | 1): void; cast(slot: 0 | 1): void;
  }
  // SlowmoTint.ts
  class SlowmoTint { constructor(scene: Phaser.Scene); set(on: boolean): void }
  // BottomGroup: constructor(scene, l); place(l); apply(v: HudView, storm?); setTouch(touch, reduced); tick(now)
  ```

- [ ] **Step 1: Failing geometry test** (`tests/game/skillRow.test.ts`)

```ts
import { expect, it } from 'vitest';
import { perimeterPath } from '../../src/game/hud/gaugeGeometry';

it('HUD-TOP-R11 perimeterPath starts at top-centre, runs clockwise, frac 1 closes the loop', () => {
  const full = perimeterPath(48, 48, 12, 1, 64);
  expect(full[0]).toEqual({ x: 0, y: -24 });
  expect(full.at(-1)!.x).toBeCloseTo(0); expect(full.at(-1)!.y).toBeCloseTo(-24);
  const quarter = perimeterPath(48, 48, 12, 0.25, 64);
  expect(quarter.at(-1)!.x).toBeGreaterThan(20);             // reached the right side
  expect(perimeterPath(48, 48, 12, 0, 64)).toEqual([{ x: 0, y: -24 }]);
});
```

- [ ] **Step 2: Run** — Expected: FAIL.

- [ ] **Step 3: Implement `perimeterPath`** (append to `gaugeGeometry.ts`)

```ts
// HUD-TOP-R11 points along a rounded rect perimeter (centre origin), clockwise from top-centre, covering `frac` of it.
export function perimeterPath(w: number, h: number, r: number, frac: number, steps = 64): { x: number; y: number }[] {
  const hw = w / 2, hh = h / 2, straightH = w - 2 * r, straightV = h - 2 * r, arc = Math.PI * r / 2;
  const total = 2 * straightH + 2 * straightV + 4 * arc, want = Math.max(0, Math.min(1, frac)) * total;
  const at = (d: number): { x: number; y: number } => {
    const segs: [number, (u: number) => { x: number; y: number }][] = [
      [straightH / 2, u => ({ x: u, y: -hh })],
      [arc, u => { const a = -Math.PI / 2 + u / r; return { x: hw - r + r * Math.cos(a), y: -hh + r + r * Math.sin(a) }; }],
      [straightV, u => ({ x: hw, y: -hh + r + u })],
      [arc, u => { const a = u / r; return { x: hw - r + r * Math.cos(a), y: hh - r + r * Math.sin(a) }; }],
      [straightH, u => ({ x: hw - r - u, y: hh })],
      [arc, u => { const a = Math.PI / 2 + u / r; return { x: -hw + r + r * Math.cos(a), y: hh - r + r * Math.sin(a) }; }],
      [straightV, u => ({ x: -hw, y: hh - r - u })],
      [arc, u => { const a = Math.PI + u / r; return { x: -hw + r + r * Math.cos(a), y: -hh + r + r * Math.sin(a) }; }],
      [straightH / 2, u => ({ x: -hw + r + u, y: -hh })],
    ];
    for (const [len, f] of segs) { if (d <= len) return f(d); d -= len; }
    return { x: 0, y: -hh };
  };
  const out = [at(0)];
  if (want <= 0) return out;
  const n = Math.max(1, Math.ceil(steps * want / total));
  for (let i = 1; i <= n; i++) out.push(at(want * i / n));
  return out;
}
```

- [ ] **Step 4: Run** — Expected: PASS.

- [ ] **Step 5: Implement `SkillRow.ts`** — required behaviour (write it with the same patterns as today's `SkillButtons.ts`: per-slot container named `skill-${slot}` with `setInteractive`, `pointerdown` → `e?.stopPropagation()`, locked → `onDenied(slot)` else `onUse(slot)`; `motion.ease` for the energy fill like `BottomGroup.apply` did; `denied()` / `tapBurst()` from `../ui/touchFx` for `shake` / `cast`):
  - Root container `skill-row`; `setVisible(row.visible)`.
  - Tile (48×48, radius `K.radius`, 4 px lip as `D4_RUN.skill.lip`):
    - `skill` + state `ready`: face = `TOKENS.d4run.skill.byId[id].face`, cyan rim `TOKENS.d4run.badge.ready` 2.5 px, icon alpha 1, cost chip **filled** `badge.ready` with ink text.
    - `skill` + `off`: face `skill.off`, rim `hud.border`, icon alpha 0.52, cost chip **hollow** (stroke only, text `hud.labelLight`) — the non-colour cue (hollow vs filled + icon brightness).
    - `skill` + `active`: like ready plus the countdown: `perimeterPath(d3(48)+8, d3(48)+8, d3(K.radius)+4, view.ring ?? 1)` stroked `K.ring` px in `hud.surface`; the cost chip is replaced by a timer chip `${Math.ceil(view.leftMs / 1000)}s` (`SkillView.leftMs`, Task 6), name `skill-${slot}-timer`.
    - `locked`: no face fill, stroke `hud.border` alpha 0.35, lock icon (`drawIcon(g, 'lock', ...)`), and text `L{unlockLevel}` under it when `unlockLevel !== null` (name `skill-${slot}-unlock`).
    - `isNew`: red tag `TOKENS.d4run.bar` … use `#C81E1E` (add `newTag: '#C81E1E'` to `TOKENS.d4run.bar`), white "NEW" 10 px, top-right corner of the tile (name `skill-${slot}-new`); gold rim.
    - Cost chip text = `String(view.cost)`; name `skill-${slot}-cost`.
  - Energy bar (`l.energy.bar`): dark track pill (`energy.track`, border `energy.trackBorder`). Half length `hl = (bar.w - chip.w) / 2` (design px). Left fill: rect from `chip.x - hl * k0` to `chip.x`; right fill: from `chip.x + chip.w` to `chip.x + chip.w + hl * k1`. Fill colour `energy.fill`; a half that is `null` draws the track only at alpha 0.35; a half equal to 1 gets a 1.5 px white inner highlight (second cue). Each half eases with `motion.ease` (`easeMsFor` from `hudMotion`).
  - Centre chip (`l.energy.chip`): dark pill `bar.scrim`, bolt icon 12 px + `String(row.energy)` white `FONT_UI` 900 `K.chipFont`, name `energy`.
  - `energyPoint()` = chip centre (juice `energyBar` target); `bumpEnergy` snaps the chip text + bolt.
  - `apply()` is called every frame: cache a key per slot and for the bar (same pattern as `SkillButtons.paint`) so nothing redraws when unchanged.
  - Ready edge: reuse `skillReadyEdge` + `motion.release` (pop) / alpha dip from `SkillButtons.draw`, skipped under Reduce Motion (the motion helper already handles it).

- [ ] **Step 6: Implement `SlowmoTint.ts`** — move `drawTint()` and the `tint` graphics from `BannerLayer.ts` unchanged (`setName('slowmo-tint')`), expose `set(on)`.

- [ ] **Step 7: Slim `BottomGroup.ts`** — delete the energy icon/text/bar, the chip (`chipBox`, `drawChip`, `plantFlag`, `point`, `bump`, `syncCue`) and their imports; `syncHint` uses `v.wait`; `placeHint` calls `hintPlacement(this.l, hintW, FINGER, [], this.cfg.d3.hintTravelPx)`.

- [ ] **Step 8: Harness tests** — add to `tests/game/hudViews.test.ts` (replacing the SkillButtons cases):

```ts
it('HUD-SKILL-R3/R5 SkillRow: ready tile filled chip, off tile hollow chip, locked socket shows L6; tap fires or is denied', () => {
  const h = sceneHarness(); const used: number[] = [], denied: number[] = [];
  const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), s => used.push(s), b, s => denied.push(s));
  const v = skillRowView(4, 20, [{ slot: 0, id: 'slowmo', cost: 40, state: 'off', ring: null, charge: 0.5, leftMs: 0 }, null], new Set(), b);
  row.apply(v);
  expect(h.find('energy').text).toBe('20');
  expect(h.find('skill-0-cost').text).toBe('40');
  expect(h.find('skill-1-unlock').text).toBe(`L${b.loadout.secondSlotLevel}`);
  h.find('skill-0').emit('pointerdown'); h.find('skill-1').emit('pointerdown');
  expect(used).toEqual([0]); expect(denied).toEqual([1]);
});
it('HUD-SKILL-R6 SkillRow hides at L1', () => {
  const h = sceneHarness(); const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {}, b);
  row.apply(skillRowView(1, 0, [null, null], new Set(), b));
  expect(h.find('skill-row').visible).toBe(false);
});
it('HUD-TOP-R10/R11 NEW tag and active countdown label', () => {
  const h = sceneHarness(); const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {}, b);
  row.apply(skillRowView(11, 10, [null, { slot: 1, id: 'shield', cost: 50, state: 'active', ring: 0.6, charge: 0.2, leftMs: 3000 }], new Set([1 as const]), b));
  expect(h.find('skill-1-new').visible).toBe(true);
  expect(h.find('skill-1-timer').text).toBe('3s');
});
```

Port the four `MOT-4-R11` tests from the deleted `skillButtons.test.ts` to `tests/game/skillRow.test.ts`, constructing `SkillRow` and calling `apply(skillRowView(...))` instead of `SkillButtons.apply`.

- [ ] **Step 9: Run** — `npx vitest run tests/game/skillRow.test.ts tests/game/hudViews.test.ts ...`. Expected: PASS for SkillRow/HudTop/BottomGroup cases. Stage.

---

### Task 8: HudScene wiring, deletions, test clean-up, first commit (HUD-TOP-R5..R8, R12, HUD-SKILL-R4, R7)

**Files:**
- Modify: `src/game/scenes/HudScene.ts`
- Delete: `src/game/hud/BannerLayer.ts`, `src/game/hud/bannerQueue.ts`, `tests/game/bannerQueue.test.ts`, `tests/game/hudChip.test.ts`
- Modify: `src/game/hud/banners.ts` (delete `levelUpBanners`, `bannerStrip`, `skillPills`, `skillTip`, `clipLine` and types if unused → delete the file if empty), `src/game/hud/hudLayout.ts` (delete `bannerStripRect`, `stripRows`, `skillTipPlacement`, `STRIP_MOCK`; delete the file if empty)
- Modify every test that fails because of removed fields: start with `tests/game/hud.test.ts`, `hudBanners.test.ts`, `hudLayout.test.ts`, `hudOverlay.test.ts`, `d4RunHud.test.ts`, `charactersLayout.test.ts`, `loadoutLayout.test.ts`, `resultsLayout.test.ts`, `tests/meta/runLog.test.ts` (find all with `npm run typecheck` + `npm test`).

**Interfaces:**
- Consumes: everything from Tasks 1–7; `GameScene` event `'skill-doubletap'` (Task 5).

- [ ] **Step 1: Wire HudScene** — replace the views and event handling:

```ts
// fields
private top!: HudTop; private bottom!: BottomGroup; private row!: SkillRow; private tint!: SlowmoTint;
private bar: TopBarState = IDLE_BAR; private newTags: NewTags = NO_NEW_TAGS; private lastRow: SkillRowView | null = null;
private doubleTapTipShown = false; private lastTime = 0;

// create(): after HudTop
this.bottom = new BottomGroup(this, d3l); this.bottom.setTouch(this.touch, reduceMotion());
this.row = new SkillRow(this, d3l, slot => this.useSkill(slot), this.balance, slot => this.skillDenied(slot));
this.tint = new SlowmoTint(this);
const dbl = (side: 0 | 1): void => { if (this.lastRow) this.fireFromDoubleTap(doubleTapSlot(side, this.lastRow)); };   // HUD-SKILL-R4
this.gameScene.events.on('skill-doubletap', dbl);
this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.gameScene.events.off('skill-doubletap', dbl));
// hud adapter for JuicePlayer
const hud = { point: (t: HudTarget) => t === 'energyBar' ? this.row.energyPoint() : this.top.point(t), skillPoint: (s: 0 | 1) => this.row.point(s),
  bump: (t: HudTarget, k: number, ms: number) => { if (t === 'energyBar') this.row.bumpEnergy(k, ms); else this.top.bump(t, k, ms); },
  plantFlag: (_level: number, _ms: number) => {} };   // HUD-TOP-R12 no chip: the checkpoint is a bar message

private fireFromDoubleTap(slot: 0 | 1): void {
  const cell = this.lastRow?.cells[slot];
  if (!cell || cell.kind === 'locked') this.skillDenied(slot); else this.useSkill(slot);
}
private say(steps: readonly BarStep[]): void { this.bar = barEnqueue(this.bar, steps, this.balance.ui.topBar.queueMax); }
private sayMsg(msg: BarMsg): void { this.say([msgStep(msg, this.balance)]); }
```

Event mapping in `onEvents` (replace every `this.banners.*` call):

```ts
if (eatCancelsBar(events)) this.bar = IDLE_BAR;                                   // HUD-TOP-R7
...
case 'terrainChanged': if (e.newTemplate) this.sayMsg(terrainMsg(e.name, t)); break;
case 'hazardIncoming': if (e.family === 'fence' || e.family === 'maze' || e.family === 'terrain') this.sayMsg(incomingMsg(e.family, t)); break;
case 'orbSpawned': if (!this.orbTipShown && this.bestLevelAtStart < 2) { this.orbTipShown = true; this.sayMsg(tipMsg('orb', t)); } break;
case 'skillUsed': this.row.cast(e.slot); this.newTags = newTagsOnCast(this.newTags, e.slot); break;
case 'skillRejected': if (e.reason === 'empty') break; this.row.shake(e.slot);
  this.sayMsg(rejectMsg(e.reason, e.skill ? this.balance.skills[e.skill].cost : 0, t)); break;
case 'skillUnlocked': {
  const s = this.gameScene.snapshot();
  if (e.slot !== null && s) this.newTags = newTagsOnUnlock(this.newTags, e.slot, s.level);
  this.sayMsg(e.slot === null ? tipMsg('skillNext', t) : skillNewMsg(e.skill, t));
  if (e.slot !== null && !this.doubleTapTipShown) { this.doubleTapTipShown = true; this.sayMsg(tipMsg('doubleTap', t)); }   // HUD-SKILL-R7
  break;
}
case 'slotUnlocked': this.sayMsg(tipMsg('slotNew', t)); break;
case 'mangoStolen': this.sayMsg(tipMsg('stolen', t)); break;
```

`onLevelUp`: replace `this.banners.show(levelUpBanners(...))` with `this.bar = IDLE_BAR; this.say(levelUpSteps(e, { shrunkTo: this.shrunkTo, newCheckpoint }, this.balance, t));` and drop the `tip.checkpoint` tip (the checkpoint message covers it).
`flushRunStart`: `this.say(runStartSteps(this.startBanner, this.balance))`.
`newRun` / `onOver` / SHUTDOWN: `this.bar = IDLE_BAR` instead of `this.banners.hide()`.
`doubleTapTipShown` is initialised in `create()` to `this.bestLevelAtStart >= this.balance.skills[this.balance.loadout.order[0]!].unlockLevel` (players who already unlocked a skill in an earlier run do not get the tip again).

`update(time)`: `const dt = this.lastTime ? Math.min(time - this.lastTime, this.balance.flow.maxFrameDeltaMs) : 0; this.lastTime = time; if (this.gameScene.flow.status !== 'paused') this.bar = barTick(this.bar, dt);` then `refresh()` and ticks (`this.bottom.tick`, `this.top.tick`, `this.row.tick`).

`refresh()`:

```ts
const status = this.gameScene.flow.status, v = hudView(s, this.balance, t, status === 'waiting' ? { touch: this.touch } : null);
const storm = s.biome === 6;
this.top.apply(v, barMode(this.bar), status === 'paused', status !== 'ready' && status !== 'over', storm);
this.bottom.apply(v, storm);
this.lastRow = skillRowView(s.level, s.energy, v.skills, newTagsAt(this.newTags, s.level), this.balance);
this.row.apply(this.lastRow);
this.tint.set(s.slowmo !== null);
```

`applySettings()` D-pad branch: `this.row.place(l); this.bottom.place(l); this.top.place(l);`. `readHint()` stays (Pause uses `homeView(...).hint` directly). Remove imports of `BannerLayer`, `SkillButtons`, `levelUpBanners`, `skillPills`, `skillTip`, `incomingBanner` (if unused).

- [ ] **Step 2: Delete dead modules** listed under Files; `grep -rn "BannerLayer\|bannerQueue\|bannerStripRect\|skillTipPlacement\|SkillButtons\|levelUpBanners\|skillPills\|skillTip\b" src tests` must return nothing.

- [ ] **Step 3: Typecheck** — `npm run typecheck`. Fix every error (callers of removed `D3HudLayout` fields, `HudView.chip`, `hudView` signature).

- [ ] **Step 4: Full suite** — `npm test`. For each failing test: if it asserts removed behaviour (banner strip, chip, pills, tooltip bubble, round buttons, old board y 148/185), delete or rewrite it to the new requirement IDs; if it asserts unrelated behaviour, fix the code. List every deleted test name in the task report.

- [ ] **Step 5: Commit** (Tasks 1–8 together)

```bash
git add -A src tests config
git commit -m "feat(hud): merged top bar, skill row above the board, double-tap halves (HUD-TOP-R1..R13, HUD-SKILL-R1..R8)"
```

(Add the CHANGELOG line first: `- feat(hud): merged top bar (LV cap + mango progress + bar messages, fixed score), skill row above the board with centre-out energy, double-tap left/right halves fire skills; banner band, status chip, skill pills, tooltip bubble and bottom skill buttons removed (HUD-TOP-R1..R13, HUD-SKILL-R1..R8).`)

---

### Task 9: Docs (spec sync, GDD, MEC, CODEMAP)

**Files:**
- Modify: `docs/GDD.md` §3 (controls: double-tap halves + tile tap + keys) and §10 (HUD layout), `docs/specs/mechanics/MEC-001-snake.md` (length reset: no "Fresh start!" banner; bar sequence), `MEC-003-levels-biomes.md` §8 (level-up presentation = bar steps), `MEC-006-energy-skills.md` §8 (energy shown in the skill row, centre-out halves, display-only cap), `MEC-007-loadout.md` §8 (skill unlock = NEW tag + bar message; double-tap), `docs/CODEMAP.md` (hud module rows: add `topBarModel`, `barMessages`, `skillRowModel`, `SkillRow`, `SlowmoTint`, `input/doubleTap`; remove deleted files), `docs/design/hud-redesign-brief.md` (status line: superseded by HUD-TOP spec), `docs/superpowers/specs/2026-11-30-hud-topbar-merge-design.md` (HUD-SKILL-R3: "hollow cost chip" instead of "dashed" if implemented hollow; status "Implemented").

- [ ] **Step 1:** Edit each doc section (only the presentation/controls sentences; no rule numbers change). Every edit references the requirement IDs.
- [ ] **Step 2:** `grep -rn "banner band\|Fresh start\|Warming up\|status chip" docs/GDD.md docs/specs` → only historical/changelog mentions remain.
- [ ] **Step 3:** CHANGELOG line `- docs: GDD §3/§10, MEC-001/003/006/007 and CODEMAP synced with HUD-TOP / HUD-SKILL.`; commit `docs: sync GDD, MEC specs and CODEMAP with the new in-run HUD`.

---

### Task 10: Visual QA and owner check (HUD-TOP-R9, R13, HUD-SKILL-R8)

**Files:**
- Modify: `docs/PLAYTEST.md` (new entry), `docs/STATUS.md`
- Screenshots: `tmp/qa/hud-top/` (not committed)

- [ ] **Step 1:** `npm run dev` in the background; capture with `tools/qa/shot.mjs` at `size:360,640` and `size:360,780` (DPR 2): run start (L1, row hidden), `?debug=1&level=4` (one skill), `?debug=1&level=11` (two skills; use `eval:` to give energy if needed), a level-up (tap `+1` debug button) captured at +200 ms / +900 ms / +2000 ms / +3000 ms, a biome change (`level=5` then `+1`), `level=30` (MAX), D-pad on (seed `localStorage` settings `dpad: true`), Pause. Example: `node tools/qa/shot.mjs size:360,640,2 "go:http://localhost:5173/?debug=1&level=11" wait:4000 shot:tmp/qa/hud-top/L11-640.png`.
- [ ] **Step 2:** Look at every screenshot. Check: no overlaps; bar text readable; never white on gold; board 340 at both sizes; at 780 the free space under the board is not one huge empty band (tune `D3_RUN.tall.top` if needed, re-run Task 1 tests after updating their expected numbers); the level-up board glow is visible (HUD-TOP-R9). Read the browser console for errors (`eval:` hook or DevTools) — must be none.
- [ ] **Step 3:** Double-tap manual check on a phone or Chrome device emulation: two quick taps on the left half of the board fire slot 1; on the right half slot 2; a fast swipe never fires; taps on the skill tiles still fire; D-pad keys never count as taps.
- [ ] **Step 4:** PLAYTEST entry (date, branch, sizes, what was captured, open issues). STATUS: "HUD-TOP implemented on `feat/hud-topbar-skillrow`, awaiting owner device check". Commit `docs: HUD-TOP visual QA`.
- [ ] **Step 5:** Ask the owner to test on a device. After approval: `git checkout version/v0.3.1 && git merge --no-ff feat/hud-topbar-skillrow`, then refresh GitNexus in the background.
