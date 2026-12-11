# Marble machine S2 - static DOM screen - Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Project override (AGENTS.md / worker-roles): Codex implements via `codex-task.sh`, Claude verifies.

**Goal:** A navigable Marble screen: cabinet layers, top row (back, marbles, coins, odds `i`), PUSH button states, odds sheet, mascot slot, and a single shot that resolves through `session.shoot()` with a placeholder landing (pocket lights up, chips update, result line). No physics replay yet.

**Architecture:** Pure view model `src/game/flow/marbleView.ts` (button state, odds rows, percent-of-canvas helper). DOM screen `src/game/dom/screens/marbleScreen.ts` placed on the existing D4 host (`ScreenId` `marble`), thin `MarbleScene` shim through `phaserPort`. Board art is positioned in percent of the 1019 x 1544 cabinet canvas from `marbleLayout.ts`, the single source shared with the sim. Assets are copied once to `public/marble/` (the game never reads `docs/design/`).

**Tech Stack:** TypeScript strict, DOM (happy-dom tests), Phaser 3 only in the scene shim, Vitest (Windows: `--configLoader native --pool threads --maxWorkers 2`).

**Spec:** `docs/superpowers/specs/2026-12-10-marble-machine-design.md` (MM-R1..R8, R13, R30; slice S2 in §6). Later slices: S3 replay + launch lane (needs the owner-approved lane v2), S4 reveal / auto-fire / Reduce Motion / Redmi 12 gate.

## Global Constraints
- English only in repo text; player-facing strings go through `t()` in `src/game/text.ts` (provisional wording, marked `// MEC-010 provisional`).
- No magic numbers: canvas size, pocket rects, peg and bumper positions come from `marbleLayout.ts`; durations from `balance.ui.marble` (added in Task 3).
- DOM only, no Phaser in `src/game/dom/` and `src/game/flow/`; the marble sprite moves by `transform` only (nothing animates yet in S2).
- Slot odds GDD §8.2 (owner 2026-12-11): `10 / 25 / Mystery / 25 / 10` coins, weights 300/175/50/175/300 of 1000; no percentages on the slots, odds only inside the `i` sheet (MM-R1, MM-R6).
- Mystery rarity roll is Common 70 / Rare 25 until the first Epic skin ships; duplicate coins 25 / 100 (Epic 200 later) - DECISIONS 2026-12-11. The odds sheet prints what `session.marbleModel()` returns, so it follows the config.
- MM-R13: state is already saved when `shoot()` returns; the screen only displays it.
- Entry to the screen in S2 is **debug only** (`?debug=1`, Home button), because marbles come from MEC-009 which is not built (`debugAddMarbles` is the only source). The Results/Home staged unlock arrives with MEC-009.
- Requirement IDs (`MM-R..`, `MEC-010-..`) in test names and a one-line comment at each main function.
- Branch: `feat/marble-screen` from `version/v0.4` (worktree). Commit per task, Conventional Commits, do not push.
- Test scope while working: run only the file you touched; full `npm test` + `npm run typecheck` only in Task 6.

## Decisions this plan takes (owner may override before Task 2)
- **D1 Frame source = `v1/cut2/frame-top2.png`** (the frame `marbleLayout.ts` / `geometry.json` were measured on; MM-R22). The lane-v2 experiment in `v1/cut/` only matters for S3 (lane, plunger) and is not needed by S2.
- **D2 Backdrop and sprites** from `v1/codex/backdrop.png` and `v1/cut/sprites-agy/` (peg, peg-lit, bumper idle/hit, capsule-closed, marble).
- **D3 Cabinet image optimisation** (frame is 1.1 MB PNG): ship as is in S2, measure on the Redmi 12 in S4; WebP only if that gate fails.

## Blast radius (GitNexus, to re-run at task start)
- `UiBridge` / `ScreenId` (`src/game/dom/uiBridge.ts`): adding `goMarble()` breaks every test that builds a `UiBridge` literal (`tests/game/dom/*.test.ts`, e.g. `settingsScreen.test.ts`). Task 5 fixes them (typecheck lists them).
- `createPhaserPort` screens map (`src/game/scenes/phaserPort.ts`) and `src/game/main.ts` scene list: additive.
- `homeScreen.ts`: one new debug-only button; `tests/game/dom/homeScreen.test.ts` must stay green.
- `Session`, `marbleLayout.ts`: read only.

## File structure
- Create `src/game/flow/marbleView.ts` - pure view model and `toPct`.
- Create `src/game/dom/screens/marbleScreen.ts` - DOM screen.
- Create `src/game/dom/styles/marble.css` - screen styles (imported where the other D4 CSS files are).
- Create `src/game/marble/marbleAssets.ts` - asset file names and URL helper.
- Create `src/game/scenes/MarbleScene.ts` - thin shim.
- Create `public/marble/*` - copied art.
- Modify `src/game/text.ts`, `config/balance.json` + `src/core/balance.ts` (`ui.marble`), `src/game/dom/uiBridge.ts`, `src/game/dom/bridge.ts`, `src/game/scenes/phaserPort.ts`, `src/game/main.ts`, `src/game/dom/screens/homeScreen.ts`, `docs/CODEMAP.md`, `CHANGELOG.md`, `docs/STATUS.md`.
- Tests: `tests/game/marbleView.test.ts`, `tests/game/marbleAssets.test.ts`, `tests/game/dom/marbleScreen.test.ts`; update `tests/game/dom/*` bridge literals.

---

### Task 1: Pure view model `marbleView`

**Files:**
- Create: `src/game/flow/marbleView.ts`
- Test: `tests/game/marbleView.test.ts`

**Interfaces:**
- Consumes: `MarbleModel` from `src/session` (`{ marbles, coins, equipped, odds: OddsRow[], rarityOdds, pityLimit }`).
- Produces: `pushState(m, firing)`, `oddsSheetRows(m)`, `fmtPercent(p)`, `toPct(v, total)`, types `PushState`, `OddsSheetRow`.

- [ ] **Step 1: Write the failing test** `tests/game/marbleView.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { oddsSheetRows, pushState, fmtPercent, toPct } from '../../src/game/flow/marbleView';
import { loadBalance } from '../support/balance';
import { oddsTable, rarityOdds } from '../../src/meta';
import type { MarbleModel } from '../../src/session';

const model = (marbles: number): MarbleModel => {
  const cfg = loadBalance().marbleMachine;
  return { marbles, coins: 0, equipped: 'snake', odds: oddsTable(cfg), rarityOdds: rarityOdds(cfg), pityLimit: cfg.pityLimit };
};

describe('MM-R4 push state', () => {
  it('MM-R4 disabled at 0 marbles, pressed while firing, otherwise idle', () => {
    expect(pushState(model(0), false)).toBe('disabled');
    expect(pushState(model(3), false)).toBe('idle');
    expect(pushState(model(3), true)).toBe('pressed');
    expect(pushState(model(0), true)).toBe('disabled');
  });
});

describe('MM-R6 odds sheet rows follow the config', () => {
  it('MM-R6 rows are GDD 30 / 17.5 / 5 / 17.5 / 30 and sum to 100', () => {
    const rows = oddsSheetRows(model(1));
    expect(rows.map(r => r.percent)).toEqual(['30%', '17.5%', '5%', '17.5%', '30%']);
    expect(rows.map(r => r.kind)).toEqual(['coins', 'coins', 'mystery', 'coins', 'coins']);
    expect(rows.map(r => r.amount)).toEqual([10, 25, 0, 25, 10]);
  });
  it('MM-R6 formats percentages without trailing zeros', () => {
    expect(fmtPercent(30)).toBe('30%');
    expect(fmtPercent(17.5)).toBe('17.5%');
    expect(fmtPercent(73.68421)).toBe('73.7%');
  });
});

describe('MM-R3 percent of canvas', () => {
  it('MM-R3 toPct converts canvas px to a CSS percentage', () => {
    expect(toPct(509.5, 1019)).toBe('50%');
    expect(toPct(0, 1544)).toBe('0%');
  });
});
```

- [ ] **Step 2: Run it, expect FAIL** (`Cannot find module`): `npx vitest run tests/game/marbleView.test.ts --configLoader native --pool threads --maxWorkers 2`

- [ ] **Step 3: Implement** `src/game/flow/marbleView.ts`

```ts
// MM-R4 / MM-R6 / MM-R3 marble screen view model. Pure: no Phaser, no DOM.
import type { MarbleSlotKind } from '../../meta';
import type { MarbleModel } from '../../session';

export type PushState = 'idle' | 'pressed' | 'disabled';
export interface OddsSheetRow { slot: number; kind: MarbleSlotKind; amount: number; percent: string }

const PERCENT_DECIMALS = 1;

// MM-R4 the button is disabled with no marbles, pressed while a shot is being fired.
export function pushState(m: MarbleModel, firing: boolean): PushState {
  if (m.marbles < 1) return 'disabled';
  return firing ? 'pressed' : 'idle';
}

export const fmtPercent = (p: number): string => `${Number(p.toFixed(PERCENT_DECIMALS))}%`;

// MM-R6 rows come from the session's odds table (derived from the same config the roll uses).
export const oddsSheetRows = (m: MarbleModel): OddsSheetRow[] =>
  m.odds.map(o => ({ slot: o.slot, kind: o.kind, amount: o.amount, percent: fmtPercent(o.percent) }));

// MM-R3 canvas px -> CSS percent so layers scale with the machine width.
export const toPct = (v: number, total: number): string => `${Number((v / total * 100).toFixed(3))}%`;
```

- [ ] **Step 4: Run, expect PASS** (same command).
- [ ] **Step 5: Commit** `git add tests/game/marbleView.test.ts src/game/flow/marbleView.ts && git commit -m "feat(marble): pure marble screen view model (MM-R3, R4, R6)"`

---

### Task 2: Assets, URL helper, strings

**Files:**
- Create: `public/marble/` (copies), `src/game/marble/marbleAssets.ts`
- Modify: `src/game/text.ts` (next to `'home.characters'`, line ~159)
- Test: `tests/game/marbleAssets.test.ts`

**Interfaces:**
- Produces: `MARBLE_ASSETS` (`frame`, `backdrop`, `push`, `pushPressed`, `peg`, `pegLit`, `bumperMango`, `bumperMangoHit`, `bumperCoconut`, `bumperCoconutHit`, `capsule`, `marble`), `marbleAsset(name: keyof typeof MARBLE_ASSETS): string`.
- Strings: `marble.title`, `marble.back`, `marble.odds.title`, `marble.odds.coins`, `marble.odds.mystery`, `marble.odds.rarity`, `marble.odds.pity`, `marble.odds.close`, `marble.noMarbles`, `marble.push`, `marble.result.coins`, `marble.result.skin`, `marble.result.duplicate`, `home.marble`.

- [ ] **Step 1: Copy the art** (from the repo root; D1-D2)

```bash
mkdir -p public/marble
B=docs/design/marble-machine/v1
cp $B/cut2/frame-top2.png public/marble/frame.png
cp $B/codex/backdrop.png public/marble/backdrop.png
cp $B/cut/push-button.png public/marble/push.png
cp $B/cut/push-button-pressed.png public/marble/push-pressed.png
S=$B/cut/sprites-agy
cp $S/peg.png public/marble/peg.png; cp $S/peg-lit.png public/marble/peg-lit.png
cp $S/bumper-mango-idle.png public/marble/bumper-mango.png; cp $S/bumper-mango-hit.png public/marble/bumper-mango-hit.png
cp $S/bumper-coconut-idle.png public/marble/bumper-coconut.png; cp $S/bumper-coconut-hit.png public/marble/bumper-coconut-hit.png
cp $S/capsule-closed.png public/marble/capsule.png; cp $S/marble.png public/marble/marble.png
ls public/marble
```

Expected: 12 files. If a source file is missing, stop and ask the owner (do not substitute art).

- [ ] **Step 2: Write the failing test** `tests/game/marbleAssets.test.ts`

```ts
// @vitest-environment node
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MARBLE_ASSETS, marbleAsset } from '../../src/game/marble/marbleAssets';

describe('MM-R30 marble assets', () => {
  it('MM-R30 every declared asset exists under public/marble', () => {
    for (const file of Object.values(MARBLE_ASSETS)) expect(existsSync(`public/marble/${file}`), file).toBe(true);
  });
  it('MM-R30 marbleAsset prefixes the base url', () => {
    expect(marbleAsset('frame')).toMatch(/marble\/frame\.png$/);
  });
});
```

- [ ] **Step 3: Run, expect FAIL** (module missing).
- [ ] **Step 4: Implement** `src/game/marble/marbleAssets.ts`

```ts
// MM-R30 marble art published under public/marble (copied from docs/design/marble-machine/v1, owner decisions D1/D2).
export const MARBLE_ASSETS = {
  frame: 'frame.png', backdrop: 'backdrop.png', push: 'push.png', pushPressed: 'push-pressed.png',
  peg: 'peg.png', pegLit: 'peg-lit.png',
  bumperMango: 'bumper-mango.png', bumperMangoHit: 'bumper-mango-hit.png',
  bumperCoconut: 'bumper-coconut.png', bumperCoconutHit: 'bumper-coconut-hit.png',
  capsule: 'capsule.png', marble: 'marble.png',
} as const;

export const marbleAsset = (name: keyof typeof MARBLE_ASSETS): string =>
  `${import.meta.env?.BASE_URL ?? '/'}marble/${MARBLE_ASSETS[name]}`;
```

- [ ] **Step 5: Add strings** in `src/game/text.ts` after the `'home.characters'` entry:

```ts
  'home.marble': 'Marble machine', 'marble.title': 'Marble machine', 'marble.back': 'Back', 'marble.push': 'PUSH', // MEC-010 provisional
  'marble.noMarbles': 'No marbles - play a run', 'marble.odds.title': 'Odds', 'marble.odds.close': 'Close', // MEC-010 provisional
  'marble.odds.coins': '{n} coins', 'marble.odds.mystery': 'Mystery skin', // MEC-010 provisional
  'marble.odds.rarity': 'Mystery skin rarity: Common {common}% · Rare {rare}%', // MEC-010 provisional
  'marble.odds.pity': 'A skin is guaranteed within {n} marbles.', // MEC-010 provisional
  'marble.result.coins': '+{n} coins', 'marble.result.skin': 'New skin: {name}', 'marble.result.duplicate': 'Duplicate skin: +{n} coins', // MEC-010 provisional
```

Run the existing text test (`npx vitest run tests/game/text.test.ts` if present) to confirm key style is accepted.

- [ ] **Step 6: Run `marbleAssets.test.ts`, expect PASS. Commit** `feat(marble): publish cabinet art to public/marble, helper and provisional strings (MM-R30)`

---

### Task 3: Balance keys `ui.marble`

**Files:**
- Modify: `config/balance.json` (`ui` block), `src/core/balance.ts` (interface and SPEC next to other `ui.*` entries)
- Test: `tests/core/marbleBalance.test.ts` (append)

**Interfaces:** Produces `balance.ui.marble = { landingLightMs: number; toastMs: number; minTapPx: number }`.

- [ ] **Step 1: Failing test** (append to `tests/core/marbleBalance.test.ts`)

```ts
it('MM-R4 ui.marble has the S2 timings and hit size', () => {
  const m = loadBalance().ui.marble;
  expect(m.landingLightMs).toBeGreaterThan(0);
  expect(m.toastMs).toBeGreaterThan(0);
  expect(m.minTapPx).toBeGreaterThanOrEqual(44);
});
```

- [ ] **Step 2: Run, expect FAIL** (`ui.marble` undefined).
- [ ] **Step 3:** add `"marble": { "landingLightMs": 900, "toastMs": 1600, "minTapPx": 44 }` to the `ui` block of `config/balance.json`; add `marble: { landingLightMs: number; toastMs: number; minTapPx: number }` to the `ui` interface and `marble: { landingLightMs: 'int1', toastMs: 'int1', minTapPx: 'int1' }` to its SPEC entry (use the exact spec-type names already used by neighbouring `ui` keys; `grep -n "msgMs" src/core/balance.ts` shows them).
- [ ] **Step 4: Run `tests/core/marbleBalance.test.ts`, expect PASS. Commit** `feat(marble): ui.marble balance keys (MM-R4)`

---

### Task 4: DOM screen `marbleScreen` + CSS

**Files:**
- Create: `src/game/dom/screens/marbleScreen.ts`, `src/game/dom/styles/marble.css`
- Modify: wherever the other D4 CSS files are imported (`grep -rn "screens.css" src index.html` shows the import; add `marble.css` beside it)
- Test: `tests/game/dom/marbleScreen.test.ts`

**Interfaces:**
- Consumes: `marbleModel()`, `shoot()`, `debugAddMarbles()` (Session); `pushState`, `oddsSheetRows`, `toPct` (Task 1); `marbleAsset` (Task 2); `balance.ui.marble` (Task 3); `MARBLE_LAYOUT`, `PEG_POSITIONS`, `BUMPERS`, `POCKET_RECTS`, `CANVAS_SIZE` from `src/game/marble/marbleLayout`; `el`, `roundIconBtn`, `coinPill` (`screenParts`); `scrim`, `sheet` (`overlayParts`); `bridge.metaHero`.
- Produces: `marbleScreen: ScreenRender`. `data-qa` hooks: `marble-back`, `marble-marbles`, `marble-coins`, `marble-info`, `marble-push`, `marble-pocket-0..4`, `marble-result`, `marble-toast`, `marble-odds-sheet`, `marble-odds-row-0..4`, `marble-odds-close`, `marble-mascot-slot`.

- [ ] **Step 1: Write the failing test** `tests/game/dom/marbleScreen.test.ts` (same harness as `settingsScreen.test.ts`: `// @vitest-environment happy-dom`, `createSession` with `memoryStore`, a `UiBridge` literal plus `goMarble: vi.fn()`):

```ts
// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { marbleScreen } from '../../../src/game/dom/screens/marbleScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

function mount(opts: { marbles?: number } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 7, now: () => 0 });
  if ((opts.marbles ?? 0) > 0) session.debugAddMarbles();
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const goHome = vi.fn();
  const setSlot = vi.fn(() => true); const play = vi.fn();
  const bridge: UiBridge = {
    session, balance, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    metaHero: { setSlot, play, isLive: () => true },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goHome, goMarble: vi.fn(),
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(), pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
  };
  const clock = new FakeClock();
  const cleanup = marbleScreen(root, { bridge, debug: true, clock }) || (() => {});
  return { root, session, synth, goHome, setSlot, play, clock, cleanup, balance };
}
const q = (r: HTMLElement, qa: string) => r.querySelector<HTMLElement>(`[data-qa="${qa}"]`);

describe('MM-R2 top row', () => {
  it('MM-R2 shows marbles and coins and Back goes Home', () => {
    const { root, goHome } = mount({ marbles: 1 });
    expect(q(root, 'marble-marbles')?.textContent).toContain('50');
    expect(q(root, 'marble-coins')).not.toBeNull();
    q(root, 'marble-back')?.click();
    expect(goHome).toHaveBeenCalledTimes(1);
  });
});

describe('MM-R7 pockets', () => {
  it('MM-R7 renders 5 icon-only pockets with no numbers', () => {
    const { root } = mount({ marbles: 1 });
    for (let i = 0; i < 5; i++) expect(q(root, `marble-pocket-${i}`)).not.toBeNull();
    expect(q(root, 'marble-pocket-0')?.textContent?.trim()).toBe('');
  });
});

describe('MM-R4 PUSH', () => {
  it('MM-R4 with 0 marbles the tap shows the toast and the denied reaction, state unchanged', () => {
    const { root, session, play } = mount({ marbles: 0 });
    expect(q(root, 'marble-push')?.getAttribute('aria-disabled')).toBe('true');
    q(root, 'marble-push')?.click();
    expect(q(root, 'marble-toast')?.textContent).toBe('No marbles - play a run');
    expect(play).toHaveBeenCalledWith('denied');
    expect(session.marbleModel().marbles).toBe(0);
  });
  it('MM-R4 / MM-R13 a tap spends one marble, saves first, lights one pocket and shows the result', () => {
    const { root, session, balance } = mount({ marbles: 1 });
    const before = session.marbleModel().marbles;
    q(root, 'marble-push')?.click();
    expect(session.marbleModel().marbles).toBe(before - balance.marbleMachine.shotCost);
    expect(root.querySelectorAll('.mm-pocket.is-lit').length).toBe(1);
    expect(q(root, 'marble-result')?.textContent).toMatch(/coins|skin/i);
  });
  it('MM-R4 landing light clears after ui.marble.landingLightMs', () => {
    const { root, clock, balance } = mount({ marbles: 1 });
    q(root, 'marble-push')?.click();
    clock.advance(balance.ui.marble.landingLightMs + 1);
    expect(root.querySelectorAll('.mm-pocket.is-lit').length).toBe(0);
  });
});

describe('MM-R6 odds sheet', () => {
  it('MM-R6 hidden until i is tapped, then lists the 5 config rows and the pity line, and closes', () => {
    const { root } = mount({ marbles: 1 });
    expect(q(root, 'marble-odds-sheet')).toBeNull();
    q(root, 'marble-info')?.click();
    expect(q(root, 'marble-odds-sheet')).not.toBeNull();
    expect(q(root, 'marble-odds-row-0')?.textContent).toContain('30%');
    expect(q(root, 'marble-odds-row-1')?.textContent).toContain('17.5%');
    expect(q(root, 'marble-odds-row-2')?.textContent).toContain('5%');
    expect(q(root, 'marble-odds-sheet')?.textContent).toContain('40 marbles');
    q(root, 'marble-odds-close')?.click();
    expect(q(root, 'marble-odds-sheet')).toBeNull();
  });
});

describe('MM-R5 mascot', () => {
  it('MM-R5 registers the equipped skin slot beside PUSH and celebrates on a win', () => {
    const { root, setSlot, play } = mount({ marbles: 1 });
    expect(setSlot).toHaveBeenCalled();
    q(root, 'marble-push')?.click();
    expect(play).toHaveBeenCalledWith('celebrate');
  });
});
```

Check `FakeClock` for its real advance method name (`tests/game/dom/fakeClock.ts`) and use that name.

- [ ] **Step 2: Run, expect FAIL** (module missing; also a type error on `goMarble` until Task 5, which is fine for vitest).
- [ ] **Step 3: Implement** `src/game/dom/screens/marbleScreen.ts`. Structure (write it fully, no stubs):

```ts
// MM-R1..R8 Marble machine DOM screen (S2 static: layers, top row, PUSH, odds sheet, mascot, placeholder landing). No Phaser.
import { isSkinId, type SkinId } from '../../art/skins';
import { oddsSheetRows, pushState, toPct } from '../../flow/marbleView';
import { BUMPERS, CANVAS_SIZE, PEG_POSITIONS, POCKET_RECTS, MARBLE_RADIUS } from '../../marble/marbleLayout';
import { marbleAsset } from '../../marble/marbleAssets';
import { icon } from '../icons';
import { scrim, sheet } from '../overlays/overlayParts';
import type { ScreenRender } from '../uiBridge';
import { coinPill, el, roundIconBtn } from './screenParts';

const { width: W, height: H } = CANVAS_SIZE;
const place = (node: HTMLElement, x: number, y: number, w: number, h: number): HTMLElement => {
  Object.assign(node.style, { left: toPct(x, W), top: toPct(y, H), width: toPct(w, W), height: toPct(h, H) });
  return node;
};

export const marbleScreen: ScreenRender = (root, ctx) => {
  const { bridge, clock } = ctx;
  const { session, synth, t, balance } = bridge;
  const cfg = balance?.ui.marble;
  // ... build: top row (back, marble chip [data-qa=marble-marbles], coinPill('marble-coins'), 'i' button [data-qa=marble-info]),
  // machine = el('div','mm-machine') with CSS aspect-ratio W/H; layers in MM-R3 order:
  //   backdrop <img>, pegs (PEG_POSITIONS -> place(img, x-r, y-r, 2r, 2r) with r = 12 from MARBLE_LAYOUT/peg radius constant),
  //   bumpers (BUMPERS center/radius), pockets (POCKET_RECTS -> div.mm-pocket [data-qa=marble-pocket-i] holding a coin/capsule icon, no text),
  //   frame <img>, PUSH button over MARBLE_LAYOUT.pushButtonCradle (img push / push-pressed, aria-disabled when state 'disabled'),
  //   mascot slot div [data-qa=marble-mascot-slot] beside PUSH, result line [data-qa=marble-result], toast [data-qa=marble-toast].
  // pushTap(): if pushState==='disabled' -> toast(t('marble.noMarbles')), synth.play('uiTap'), bridge.metaHero?.play('denied'); return.
  //   else r = session.shoot(); if (!r.ok) same as disabled; else light pocket r.slot for cfg.landingLightMs via clock,
  //   update marble chip + coin pill from session.marbleModel(), set result text from r.reward (coins / skin / duplicate),
  //   synth.play('uiTap'), bridge.metaHero?.play('celebrate').
  // info(): mount scrim + sheet('marble-odds-sheet') with rows [data-qa=marble-odds-row-i] from oddsSheetRows(model),
  //   rarity line and pity line via t('marble.odds.rarity'|'marble.odds.pity'), close button [data-qa=marble-odds-close].
  // mascot: skin = isSkinId(model.equipped) ? model.equipped : 'snake'; bridge.metaHero?.setSlot({ skin, readRect: () => slot.getBoundingClientRect() }).
  // cleanup: cancel pill, clear timers, bridge.metaHero?.setSlot(null).
};
```

The code comments above are the exact wiring; the implementer writes the bodies. Peg radius: read it from `MARBLE_LAYOUT` (grep `pegRadius` in `marbleLayout.ts`) rather than hard-coding 12. Timers use `ctx.clock` (same `MotionClock` API the other screens use; check `src/game/dom/clock.ts` for `after`/`setTimeout` name).

- [ ] **Step 4: CSS** `src/game/dom/styles/marble.css`: `.mm-screen` full height flex column; `.mm-machine { position: relative; width: min(100%, calc((100dvh - 96px) * 1019 / 1544)); aspect-ratio: 1019 / 1544; margin: 0 auto }`; every layer `position:absolute`, images `display:block; pointer-events:none`; `.mm-push { min-width: var(--mm-min-tap) }` where `--mm-min-tap` is set from `balance.ui.marble.minTapPx` in the screen; `.mm-pocket.is-lit { filter: brightness(1.6) }`; disabled push `opacity:.5`.
- [ ] **Step 5: Run `tests/game/dom/marbleScreen.test.ts`, expect PASS** (iterate until green).
- [ ] **Step 6: Commit** `feat(marble): static marble DOM screen with PUSH, odds sheet and mascot slot (MM-R1..R8)`

---

### Task 5: Navigation, scene shim, Home debug entry

**Files:**
- Create: `src/game/scenes/MarbleScene.ts`
- Modify: `src/game/dom/uiBridge.ts` (`ScreenId` add `'marble'`; `UiBridge` add `goMarble(): void`), `src/game/dom/bridge.ts` (`goMarble() { deps.port.startScene('Marble'); }`), `src/game/scenes/phaserPort.ts` (screens map `marble: marbleScreen`), `src/game/main.ts` (import and add `MarbleScene` to the scene list), `src/game/dom/screens/homeScreen.ts` (debug-only button), all `UiBridge` literals in tests.
- Test: `tests/game/dom/homeScreen.test.ts` (append), `tests/game/sceneShims.test.ts` (append), `tests/game/navGuard.test.ts` (must still pass).

- [ ] **Step 1: Failing tests.** Home: with `debug: true` a `[data-qa="home-marble"]` button exists and calls `bridge.goMarble()`; with `debug: false` it does not exist. Scene shim: `MarbleScene` opens `bridge.open('marble', { returnTo: 'Home' })` in `create` and closes the token on SHUTDOWN (mirror the Settings shim test).
- [ ] **Step 2: Run both files, expect FAIL.**
- [ ] **Step 3: Implement.** `MarbleScene` (same shape as `SettingsScene`, key `'Marble'`, calls `enter(this, [], {})` for the MOT-2-R3 guard, `bridge.open('marble', {})`). Home button: `roundIconBtn('star', 'home-marble', t('home.marble'), () => { synth.play('uiTap'); bridge.goMarble(); })`, appended next to the Characters button only when `ctx.debug`. `marbleScreen` Back already calls `bridge.goHome()`.
- [ ] **Step 4: Fix bridge literals.** Run `npm run typecheck`; add `goMarble: vi.fn()` to every `UiBridge` literal it lists (`grep -rln "goLoadout: vi.fn()" tests` finds them).
- [ ] **Step 5: Run the touched tests, expect PASS. Commit** `feat(marble): Marble scene, bridge.goMarble and debug-only Home entry (MM-R30)`

---

### Task 6: Docs, full verification, device-free smoke

**Files:** `docs/CODEMAP.md` (rows for `src/game/flow/marbleView.ts`, `dom/screens/marbleScreen.ts`, `scenes/MarbleScene.ts`, `public/marble/`, `marbleAssets.ts`; update `docs/README.md` only if a doc was added), `CHANGELOG.md` (`[Unreleased]` line), `docs/STATUS.md` (rewrite Now/Next/Last session; marble row: S2 done), spec `docs/superpowers/specs/2026-12-10-marble-machine-design.md` §6 (mark S2 done, note debug-only entry).

- [ ] **Step 1:** `node .gitnexus/run.cjs detect_changes` (or the MCP `detect_changes`) and confirm the scope matches the file list above; record one line in the verify report.
- [ ] **Step 2:** `npm test` then `npm run typecheck` (sequentially). `tests/core/fairness/fullTable.test.ts` may time out under load; rerun it alone, never run Chrome/bot/fuzz at the same time. Both must pass.
- [ ] **Step 3: Smoke** `npx vite`, open `http://localhost:5173/?debug=1`, Home -> Marble button -> screen renders, `i` opens odds (30 / 17.5 / 5 / 17.5 / 30, "A skin is guaranteed within 40 marbles."), PUSH with 0 marbles toasts and the mascot reacts. Use the debug grant to get marbles (add a `?debug=1` button or call `session.debugAddMarbles()` from the console), tap PUSH: one pocket lights, chips update, result line shows. No console errors.
- [ ] **Step 4:** Docs edits above, then `git commit -m "docs(marble): S2 CODEMAP rows, changelog, status"`.
- [ ] **Step 5:** Merge `feat/marble-screen` into `version/v0.4` with `git merge --no-ff` after the owner looks at the screen (S2 has no device gate; the Redmi 12 gate is S3/S4). Refresh the index in the background: `node .gitnexus/run.cjs analyze --index-only --workers 2`.

## Self-review (spec coverage)
- MM-R1 simplified layout, R2 top row, R3 layer stack (S2 layers; lane/plunger/lane marble/FX are S3), R4 PUSH states (hold auto-fire is S4), R5 mascot, R6 odds sheet, R7 pockets, R13 save-first (via `shoot()`), R30 code layout: covered by Tasks 1-5.
- Deferred on purpose: R8 capsule/skin card reveal (S4; S2 shows a text result), R20-R27 replay, sound, Reduce Motion skip (S4), staged Home/Results entry (MEC-009).
- Type names used across tasks: `pushState`, `oddsSheetRows`, `fmtPercent`, `toPct`, `marbleAsset`, `MARBLE_ASSETS`, `marbleScreen`, `goMarble`, `ui.marble.{landingLightMs,toastMs,minTapPx}`, `data-qa` hooks listed in Task 4.
- Open implementer lookups (not design gaps): the `FakeClock` advance method, the `MotionClock` timer method, the peg radius key in `MARBLE_LAYOUT`, and the exact `ui` SPEC type names; each task says where to look.
