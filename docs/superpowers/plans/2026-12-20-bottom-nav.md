# Bottom Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One persistent bottom dock (Shop / Skin / centre PLAY-or-house / Skill / Settings) plus a shared currency pill row, shown on Home and the four meta tabs, hidden in runs, overlays, Results and while the Marble machine shoots; the per-screen Back buttons, Home top-right buttons and Home PLAY bar go away.
**Architecture:** A pure model `src/game/flow/navModel.ts` maps `(screen, loadoutMode, marble busy, save flags, debug)` to a `NavState`. A static DOM component `src/game/dom/navDock.ts` is created once inside `createUiHost` (outside the per-screen mount / unmount) and updated in place; `createUiBridge` computes the state on every `open` / `close`, routes dock taps to the existing `go*` / `startRun` navigation, shows the locked-Shop toast, and owns the new Esc rules. Screens only drop their old controls and gain bottom padding through one CSS file keyed on a `d4-nav-on` class on `#ui-root`.
**Tech Stack:** TypeScript (strict), Phaser 3.90 (scene shims untouched except Loadout data), Vite, Vitest + happy-dom, plain CSS.
**Spec:** docs/superpowers/specs/2026-12-20-bottom-nav-design.md

## Global Constraints

- Read `AGENTS.md` first. All repo text in English (player-facing strings in the 10 locales excepted).
- Requirement IDs (`NAV-Rn`) in test names and a one-line comment at each main implementing function.
- `src/game/flow/navModel.ts` is pure: no DOM, no Phaser, no `dom/` imports.
- No magic numbers: dock sizes live as CSS custom properties (`--nav-*` in `nav.css`), the toast time in `config/balance.json` (`ui.nav.toastMs`).
- Windows Vitest while working: `npx vitest run --configLoader native --pool threads --maxWorkers 2 <paths>`; full `npm test` then `npm run typecheck` (sequentially) before each commit.
- Dev server only `npm run dev -- --port 5185 --strictPort`; never 5173. No `?debug=1` in owner-facing frames.
- No new dependency; never edit `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.github/`; no push.
- One heavy job at a time (7.7 GB RAM): no Chrome QA, fuzz or second worker in parallel.
- GitNexus first for code search (`node .gitnexus/run.cjs query|context|impact <one-word> -r NOZVI-GAME-03`); workers never run `gitnexus analyze`.
- Branch `feat/bottom-nav` is created from `version/v0.5` after `docs/bottom-nav` is merged: `git checkout version/v0.5 && git checkout -b feat/bottom-nav`.

## Blast radius (GitNexus impact, 2026-12-20)

| Symbol | Risk | Dependants | How the plan contains it |
|---|---|---|---|
| `createUiBridge` (`src/game/dom/bridge.ts`) | CRITICAL | 9 (1 direct: `phaserPort.ts`; 6 scene `create` flows) | Only additions: `open` / `close` / `goLoadout` gain nav side effects; every new `UiBridge` member is optional so the many test fakes of `UiBridge` still compile (Task 3) |
| `createHomeScreen` (`homeScreen.ts`) | CRITICAL | 19 (2 direct: `phaserPort.ts`, `homeScreen`; 6 scene flows) | Signature unchanged; only DOM removed + `setNavPlay` hook added (Task 4); `homeScreen.test.ts` rewritten for the removed hooks |
| `UiBridge` interface (`uiBridge.ts`) | MEDIUM | 24 (14 direct importers) | Three optional members (`refreshNav?`, `setNavBusy?`, `setNavPlay?`) and one optional parameter (`goLoadout(level?, fromResults?)`) |
| `createUiHost` (`uiHost.ts`) | LOW | 1 (`postBoot` in `main.ts`) | New required field `UiHost.dock`; only `createUiHost` builds a `UiHost`; two tests that count `root.children` are adjusted (Task 3) |
| `marbleScreen`, `loadoutScreen`, `charactersScreen`, `settingsScreen`, `resultsScreen` | LOW (0 dependants; registered by value in `phaserPort.ts`) | 0 | Each edited with its own screen test; Results changes one call (`goLoadout`) |
| `ScreenId` (type in `uiBridge.ts`) | not indexed (type alias; GitNexus `impact` returns "not found") | grep: `uiBridge.ts`, `bridge.ts`, `scenes/*` | Unchanged union; `navModel.ts` keeps its own `NavScreen` literal union (pure, no import) and `bridge.ts` assigns `ScreenId` to it, so a drift fails typecheck |
| `parseBalance` (adds `ui.nav.toastMs`) | MEDIUM (16 files, ~90 test call sites per the SKA-W1 run) | - | Additive field with a default in `config/balance.json`; `loadBalance` in tests reads the real file |

## File map

| File | Responsibility after the change |
|---|---|
| `src/game/flow/navModel.ts` (new) | Pure `navState(input)`: visibility matrix, active tab, centre state, Shop lock + badge, skin dot, pill numbers; `marbleBadge` |
| `src/game/dom/navIcons.ts` (new) | The six approved dock SVGs (cart, crown, gear, bolt, play, home), copied from the mockup |
| `src/game/dom/navDock.ts` (new) | `createNavDock(root)`: static layer with pill row, five slots, toast; `update` in place; taps via one handler |
| `src/game/dom/styles/nav.css` (new) | All dock / pill / padding rules, `--nav-*` tokens, `#ui-root.d4-nav-on` screen adjustments |
| `src/game/dom/uiHost.ts` | Owns the dock (`host.dock`), mounted once at creation; screen Esc skips events from inside a screen-level dialog |
| `src/game/dom/uiBridge.ts` | `UiBridge` gains `refreshNav?`, `setNavBusy?`, `setNavPlay?`; `goLoadout(level?, fromResults?)` |
| `src/game/dom/bridge.ts` | Computes `NavState` on open / close, routes dock taps, Shop-locked toast, Esc rules, asset preload moved from Home |
| `src/game/scenes/LoadoutScene.ts` | Carries `fromResults` from scene data to the screen params |
| `src/game/dom/screens/homeScreen.ts` | No top-right buttons, no PLAY bar; registers its PLAY action for the dock centre coin |
| `src/game/dom/screens/charactersScreen.ts`, `marbleScreen.ts`, `settingsScreen.ts` | No Back (overlay Settings keeps its own); spacer keeps header grids; marble reports busy; characters refreshes the dock |
| `src/game/dom/screens/loadoutScreen.ts` | Two modes: `tab` (no PLAY / Back, note, saves on every edit) and `fromResults` (unchanged) |
| `src/game/dom/screens/resultsScreen.ts` | Skills opens Loadout in `fromResults` mode |
| `config/balance.json`, `src/core/balance.ts` | `ui.nav.toastMs` |
| `src/game/i18n/en.ts` + `locales/*.ts` | New `nav.*` keys in all 10 locales |
| `tests/game/navModel.test.ts`, `tests/game/dom/navDock.test.ts`, `tests/game/dom/navWiring.test.ts` (new) | Model matrix, dock DOM, wiring / Esc / identity |
| `docs/CODEMAP.md`, `docs/STATUS.md`, `CHANGELOG.md`, `docs/GDD.md` 3 / 3b / 10.3, `docs/specs/mechanics/MEC-009*.md` | Task 5 |

Task split note: the suggested T1-T5 split fits the code (state, component, wiring, screens, gate). Screens come after the wiring, so Tasks 3 and 4 are separate commits; between them the dock shows over screens that still have Back buttons, which is harmless on a feature branch.

---

### Task 1: Pure navigation model

**Files:**
- Create: `src/game/flow/navModel.ts`
- Test: `tests/game/navModel.test.ts`

**Interfaces:**
- Consumes: nothing (pure). The skin-dot rule is `canAffordUnowned(m: SkinsModel)` in `src/game/flow/homeModel.ts` and the unlock rule is `m.marbleUnlocked || debug` from `homeScreen.ts` today; the caller (Task 3) evaluates them and passes booleans, so this module stays free of `session` imports. The badge rule (`> 99` -> `99+`, hidden at 0) is moved here from `homeScreen.ts` L97-99.
- Produces:
```ts
export type NavScreen = 'home' | 'characters' | 'loadout' | 'results' | 'settings' | 'marble';
export type NavTab = 'shop' | 'skin' | 'skill' | 'settings';
export type LoadoutMode = 'tab' | 'fromResults';
export interface NavInput {
  screen: NavScreen | null; // null: no menu screen mounted (run, Pause, countdown, Game Over, in-run Settings overlay)
  loadoutMode: LoadoutMode;
  marbleBusy: boolean; // Marble machine shooting or revealing
  marbleUnlocked: boolean;
  marbles: number;
  coins: number;
  skinAffordable: boolean;
  debug: boolean;
}
export interface NavState {
  visible: boolean;
  activeTab: NavTab | null;
  centre: 'play' | 'home';
  shopLocked: boolean;
  shopBadge: string | null;
  skinDot: boolean;
  coins: number;
  marbles: number;
}
export const NAV_HIDDEN: NavState;
export function marbleBadge(n: number): string | null;
export function navState(i: NavInput): NavState;
```

- [ ] **Step 1: Write the failing test** `tests/game/navModel.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { marbleBadge, NAV_HIDDEN, navState, type NavInput } from '../../src/game/flow/navModel';

const base: NavInput = {
  screen: 'home', loadoutMode: 'tab', marbleBusy: false, marbleUnlocked: true,
  marbles: 0, coins: 0, skinAffordable: false, debug: false,
};
const at = (o: Partial<NavInput>): NavInput => ({ ...base, ...o });

describe('NAV-R2 NAV-R10 NAV-R11 visibility matrix', () => {
  it.each([
    ['home', {}, true, null, 'play'],
    ['marble idle', { screen: 'marble' }, true, 'shop', 'home'],
    ['marble shooting or revealing', { screen: 'marble', marbleBusy: true }, false, null, 'home'],
    ['characters', { screen: 'characters' }, true, 'skin', 'home'],
    ['loadout tab mode', { screen: 'loadout', loadoutMode: 'tab' }, true, 'skill', 'home'],
    ['loadout from Results', { screen: 'loadout', loadoutMode: 'fromResults' }, false, null, 'home'],
    ['settings full screen', { screen: 'settings' }, true, 'settings', 'home'],
    ['results', { screen: 'results' }, false, null, 'home'],
    ['no screen (run, Pause, countdown, Game Over, in-run Settings)', { screen: null }, false, null, 'home'],
  ] as const)('NAV-R10 %s', (_name, over, visible, tab, centre) => {
    const s = navState(at(over as Partial<NavInput>));
    expect([s.visible, s.activeTab, s.centre]).toEqual([visible, tab, centre]);
  });

  it('NAV-R10 a hidden dock is exactly NAV_HIDDEN (no stale badge, dot or lock)', () => {
    expect(navState(at({ screen: 'results', marbles: 9, skinAffordable: true }))).toBe(NAV_HIDDEN);
    expect(NAV_HIDDEN.visible).toBe(false);
  });
});

describe('NAV-R5 NAV-R6 Shop badge and lock', () => {
  it.each([[0, null], [1, '1'], [46, '46'], [99, '99'], [100, '99+'], [4000, '99+']] as const)(
    'NAV-R5 marbleBadge(%i) is %s', (n, text) => { expect(marbleBadge(n)).toBe(text); });

  it('NAV-R5 the badge follows the marble count on an unlocked Shop', () => {
    expect(navState(at({ marbles: 46 })).shopBadge).toBe('46');
    expect(navState(at({ marbles: 0 })).shopBadge).toBeNull();
  });

  it('NAV-R6 Shop is locked before the first run ends and has no badge', () => {
    const s = navState(at({ marbleUnlocked: false, marbles: 3 }));
    expect([s.shopLocked, s.shopBadge]).toEqual([true, null]);
  });

  it('NAV-R6 ?debug=1 unlocks the Shop early, as Home did', () => {
    expect(navState(at({ marbleUnlocked: false, debug: true })).shopLocked).toBe(false);
  });

  it('NAV-R6 an unlocked save is never locked', () => {
    expect(navState(at({ marbleUnlocked: true })).shopLocked).toBe(false);
  });
});

describe('NAV-R7 NAV-R3 skin dot and pills', () => {
  it('NAV-R7 the Skin dot follows the affordable-skin flag on every visible screen', () => {
    for (const screen of ['home', 'marble', 'characters', 'loadout', 'settings'] as const) {
      expect(navState(at({ screen, skinAffordable: true })).skinDot).toBe(true);
      expect(navState(at({ screen, skinAffordable: false })).skinDot).toBe(false);
    }
  });

  it('NAV-R3 the pill row carries the coin and marble counts', () => {
    const s = navState(at({ coins: 1250, marbles: 46 }));
    expect([s.coins, s.marbles]).toEqual([1250, 46]);
  });
});
```

- [ ] **Step 2: Run** `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/navModel.test.ts` - expect FAIL (module not found).

- [ ] **Step 3: Implement** `src/game/flow/navModel.ts`:

```ts
// NAV-R15 pure bottom-dock model: which screens show the dock, the active tab, the centre coin, the Shop lock / badge and the Skin dot. No DOM, no Phaser.
export type NavScreen = 'home' | 'characters' | 'loadout' | 'results' | 'settings' | 'marble';
export type NavTab = 'shop' | 'skin' | 'skill' | 'settings';
export type LoadoutMode = 'tab' | 'fromResults';

export interface NavInput {
  /** null: no menu screen is mounted (run, Pause, countdown, Game Over card, in-run Settings overlay). */
  screen: NavScreen | null;
  loadoutMode: LoadoutMode;
  /** The Marble machine is shooting or revealing (PUSH until the reveal is dismissed). */
  marbleBusy: boolean;
  marbleUnlocked: boolean;
  marbles: number;
  coins: number;
  skinAffordable: boolean;
  debug: boolean;
}

export interface NavState {
  visible: boolean;
  activeTab: NavTab | null;
  centre: 'play' | 'home';
  shopLocked: boolean;
  shopBadge: string | null;
  skinDot: boolean;
  coins: number;
  marbles: number;
}

export const NAV_HIDDEN: NavState = {
  visible: false, activeTab: null, centre: 'home', shopLocked: false, shopBadge: null, skinDot: false, coins: 0, marbles: 0,
};

const TAB_OF: Partial<Record<NavScreen, NavTab>> = { marble: 'shop', characters: 'skin', loadout: 'skill', settings: 'settings' };

// NAV-R5 the Shop badge is the marble count: hidden at 0, "99+" above 99 (the rule Home's star button used, MEC-009-R6).
export function marbleBadge(n: number): string | null {
  if (n <= 0) return null;
  return n > 99 ? '99+' : String(n);
}

// NAV-R10 NAV-R15 the dock state for one screen: the visibility matrix of the spec in one place.
export function navState(i: NavInput): NavState {
  const screen = i.screen;
  if (screen === null || screen === 'results') return NAV_HIDDEN;
  if (screen === 'loadout' && i.loadoutMode === 'fromResults') return NAV_HIDDEN;
  if (screen === 'marble' && i.marbleBusy) return NAV_HIDDEN;
  const shopLocked = !i.marbleUnlocked && !i.debug; // NAV-R6 (?debug=1 unlocks, as MEC-009-R6 did)
  return {
    visible: true,
    activeTab: TAB_OF[screen] ?? null,
    centre: screen === 'home' ? 'play' : 'home', // NAV-R2
    shopLocked,
    shopBadge: shopLocked ? null : marbleBadge(i.marbles),
    skinDot: i.skinAffordable, // NAV-R7 same rule as the old Home dot (canAffordUnowned), evaluated by the caller
    coins: i.coins,
    marbles: i.marbles,
  };
}
```

- [ ] **Step 4: Run** the same command - expect PASS (all rows).

- [ ] **Step 5: Commit** (after full `npm test` then `npm run typecheck`):

```
git add src/game/flow/navModel.ts tests/game/navModel.test.ts
git commit -m "feat(nav): pure bottom-dock model (NAV-R2, R5..R7, R10, R15)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Dock component, CSS, icons and i18n

**Files:**
- Create: `src/game/dom/navIcons.ts`, `src/game/dom/navDock.ts`, `src/game/dom/styles/nav.css`
- Modify: `src/game/main.ts` (L2-L8 CSS imports: add `import './dom/styles/nav.css';` after the `mystic.css` line so it wins ties), `src/game/i18n/en.ts` (after L215 `"home.marbleAria.one"`), the nine files `src/game/i18n/locales/{de,es,fr,id,ja,ko,pt,vi,zh-Hans}.ts` (after L360 `"home.marbleAria.one"`)
- Test: `tests/game/dom/navDock.test.ts` (new); the existing `tests/game/i18n/parity.test.ts` (key + placeholder parity for all 10 locales, I18N-R4) is the locale coverage test and must stay green

**Interfaces:**
- Consumes: `NavState` (Task 1), `el` from `src/game/dom/screens/screenParts.ts`, `icon('lock')` from `src/game/dom/icons.ts`, `MotionClock` from `src/game/dom/clock.ts`.
- Produces:
```ts
export type NavSlot = 'shop' | 'skin' | 'centre' | 'skill' | 'settings';
export type NavText = (key: string, vars?: Record<string, string | number>) => string;
export interface NavDock {
  readonly el: HTMLElement; // the layer (pills + dock + toast)
  update(s: NavState, t: NavText): void;
  onTap(h: ((slot: NavSlot) => void) | null): void;
  /** Shows a status line above the dock; ms undefined keeps it until the next update() or toast(). */
  toast(message: string, ms?: number, clock?: MotionClock): void;
  dispose(): void;
}
export function createNavDock(root: HTMLElement): NavDock;
export const NAV_ICONS: { readonly cart: string; readonly crown: string; readonly gear: string; readonly bolt: string; readonly play: string; readonly home: string };
```
- QA hooks (NAV-R14): `nav-layer`, `nav-pills`, `nav-coins`, `nav-marbles`, `nav-dock`, `nav-shop`, `nav-shop-badge`, `nav-shop-lock`, `nav-skin`, `nav-skin-dot`, `nav-centre`, `nav-skill`, `nav-settings`, `nav-toast`.
- i18n keys (new, 10 locales): `nav.shop`, `nav.skin`, `nav.skill`, `nav.settings`, `nav.home`, `nav.shopLocked`, `nav.shopAria`, `nav.shopAria.one`, `nav.skillNote`. The Home centre label reuses `home.playBig` (spec allows it).

- [ ] **Step 1: Write the failing tests** `tests/game/dom/navDock.test.ts`:

```ts
// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { createNavDock } from '../../../src/game/dom/navDock';
import { navState, type NavInput } from '../../../src/game/flow/navModel';
import { t } from '../../../src/game/text';
import { FakeClock } from './fakeClock';

const base: NavInput = {
  screen: 'home', loadoutMode: 'tab', marbleBusy: false, marbleUnlocked: true,
  marbles: 46, coins: 1250, skinAffordable: true, debug: false,
};
const state = (o: Partial<NavInput> = {}) => navState({ ...base, ...o });
const mount = () => {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const dock = createNavDock(root);
  return { root, dock, q: (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)! };
};

describe('NAV-R1 NAV-R14 dock layout and hooks', () => {
  it('NAV-R14 builds five slots with stable hooks, hidden until the first update', () => {
    const { q, root } = mount();
    for (const qa of ['nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings']) expect(q(qa), qa).not.toBeNull();
    expect(q('nav-layer').hidden).toBe(true);
    expect(root.classList.contains('d4-nav-on')).toBe(false);
  });

  it('NAV-R1 labels are Shop, Skin, Skill, Settings; the centre coin has no label', () => {
    const { dock, q } = mount();
    dock.update(state(), t);
    expect([q('nav-shop'), q('nav-skin'), q('nav-skill'), q('nav-settings')].map(b => b.querySelector('.d4-nav-lbl')!.textContent))
      .toEqual(['Shop', 'Skin', 'Skill', 'Settings']);
    expect(q('nav-centre').textContent).toBe('');
    expect(q('nav-layer').hidden).toBe(false);
  });

  it('NAV-R1 the active tab carries the gold highlight and aria-current', () => {
    const { dock, q } = mount();
    dock.update(state({ screen: 'characters' }), t);
    expect(q('nav-skin').classList.contains('is-on')).toBe(true);
    expect(q('nav-skin').getAttribute('aria-current')).toBe('page');
    for (const qa of ['nav-shop', 'nav-skill', 'nav-settings']) expect(q(qa).classList.contains('is-on'), qa).toBe(false);
    dock.update(state({ screen: 'home' }), t);
    expect(q('nav-skin').classList.contains('is-on')).toBe(false);
    expect(q('nav-skin').hasAttribute('aria-current')).toBe(false);
  });
});

describe('NAV-R2 NAV-R16 centre coin', () => {
  it('NAV-R16 the centre label is PLAY on Home and Home elsewhere', () => {
    const { dock, q } = mount();
    dock.update(state({ screen: 'home' }), t);
    expect([q('nav-centre').dataset.mode, q('nav-centre').getAttribute('aria-label')]).toEqual(['play', 'PLAY']);
    dock.update(state({ screen: 'settings' }), t);
    expect([q('nav-centre').dataset.mode, q('nav-centre').getAttribute('aria-label')]).toEqual(['home', 'Home']);
  });
});

describe('NAV-R5 NAV-R6 NAV-R7 badges, lock, dot', () => {
  it.each([[46, '46', 'Shop, 46 marbles'], [1, '1', 'Shop, 1 marble'], [150, '99+', 'Shop, 150 marbles']] as const)(
    'NAV-R5 %i marbles -> badge %s and label "%s"', (marbles, text, label) => {
      const { dock, q } = mount();
      dock.update(state({ marbles }), t);
      expect(q('nav-shop-badge').textContent).toBe(text);
      expect(q('nav-shop-badge').hidden).toBe(false);
      expect(q('nav-shop').getAttribute('aria-label')).toBe(label);
    });

  it('NAV-R5 no marbles: badge hidden and the label is just Shop', () => {
    const { dock, q } = mount();
    dock.update(state({ marbles: 0 }), t);
    expect(q('nav-shop-badge').hidden).toBe(true);
    expect(q('nav-shop').getAttribute('aria-label')).toBe('Shop');
  });

  it('NAV-R6 a locked Shop is greyed with a lock, aria-disabled, and no badge', () => {
    const { dock, q } = mount();
    dock.update(state({ marbleUnlocked: false, marbles: 5 }), t);
    const shop = q('nav-shop');
    expect(shop.classList.contains('is-locked')).toBe(true);
    expect(shop.getAttribute('aria-disabled')).toBe('true');
    expect(shop.getAttribute('aria-label')).toBe('Play 1 run to unlock');
    expect(q('nav-shop-lock').hidden).toBe(false);
    expect(q('nav-shop-badge').hidden).toBe(true);
    dock.update(state({ marbleUnlocked: true }), t);
    expect(shop.classList.contains('is-locked')).toBe(false);
    expect(shop.hasAttribute('aria-disabled')).toBe(false);
    expect(q('nav-shop-lock').hidden).toBe(true);
  });

  it('NAV-R7 the red dot shows only while a skin is affordable', () => {
    const { dock, q } = mount();
    dock.update(state({ skinAffordable: true }), t);
    expect(q('nav-skin-dot').hidden).toBe(false);
    dock.update(state({ skinAffordable: false }), t);
    expect(q('nav-skin-dot').hidden).toBe(true);
  });
});

describe('NAV-R3 pills, NAV-R14 persistence, NAV-R10 hide', () => {
  it('NAV-R3 the pill row shows coins and marbles', () => {
    const { dock, q } = mount();
    dock.update(state({ coins: 1250, marbles: 46 }), t);
    expect([q('nav-coins').textContent, q('nav-marbles').textContent]).toEqual(['1250', '46']);
  });

  it('NAV-R14 update mutates in place: every slot node stays the same element', () => {
    const { dock, q } = mount();
    const before = ['nav-dock', 'nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings'].map(qa => q(qa));
    dock.update(state({ screen: 'home' }), t);
    dock.update(state({ screen: 'marble' }), t);
    dock.update(state({ screen: 'settings' }), t);
    expect(['nav-dock', 'nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings'].map(qa => q(qa))).toEqual(before);
    before.forEach((node, i) => expect(node).toBe(['nav-dock', 'nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings'].map(qa => q(qa))[i]));
  });

  it('NAV-R10 a hidden state hides the layer and clears the root class', () => {
    const { dock, q, root } = mount();
    dock.update(state(), t);
    expect(root.classList.contains('d4-nav-on')).toBe(true);
    dock.update(state({ screen: 'results' }), t);
    expect(q('nav-layer').hidden).toBe(true);
    expect(root.classList.contains('d4-nav-on')).toBe(false);
  });

  it('NAV-R16 the dock sets no inline sizes (sizes come from --nav-* tokens)', () => {
    const { dock, q } = mount();
    dock.update(state(), t);
    expect(q('nav-dock').getAttribute('style')).toBeNull();
  });
});

describe('NAV-R6 taps and toast', () => {
  it('NAV-R15 a tap reports its slot to the handler', () => {
    const { dock, q } = mount();
    const h = vi.fn();
    dock.onTap(h);
    dock.update(state(), t);
    for (const qa of ['nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings']) q(qa).click();
    expect(h.mock.calls.map(c => c[0])).toEqual(['shop', 'skin', 'centre', 'skill', 'settings']);
  });

  it('NAV-R6 the toast clears itself after its time', () => {
    const { dock, q } = mount();
    const clock = new FakeClock();
    dock.toast('Play 1 run to unlock', 1600, clock);
    expect(q('nav-toast').textContent).toBe('Play 1 run to unlock');
    clock.advance(1600);
    expect(q('nav-toast').textContent).toBe('');
    expect(clock.pending()).toBe(0);
  });

  it('NAV-R6 a second toast restarts the timer; update() clears a sticky toast', () => {
    const { dock, q } = mount();
    const clock = new FakeClock();
    dock.toast('a', 1000, clock);
    clock.advance(600);
    dock.toast('b', 1000, clock);
    clock.advance(600);
    expect(q('nav-toast').textContent).toBe('b');
    dock.toast('sticky');
    dock.update(state({ screen: 'characters' }), t);
    expect(q('nav-toast').textContent).toBe('');
  });
});
```

Add the nine `nav.*` keys to `en.ts` in the same step so the dock test labels resolve (the parity test then fails until every locale has them = the RED state for the locale part).

- [ ] **Step 2: Add the English keys** in `src/game/i18n/en.ts` directly after the `"home.marbleAria.one": "Marble machine, 1 marble",` line (L215; same file style, one entry per line, CRLF kept):

```ts
  "nav.shop": "Shop",
  "nav.skin": "Skin",
  "nav.skill": "Skill",
  "nav.settings": "Settings",
  "nav.home": "Home",
  "nav.shopLocked": "Play 1 run to unlock",
  "nav.shopAria": "Shop, {n} marbles",
  "nav.shopAria.one": "Shop, 1 marble",
  "nav.skillNote": "These skills go with you when you tap PLAY",
```

- [ ] **Step 3: Run** `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/dom/navDock.test.ts tests/game/i18n/parity.test.ts` - expect FAIL (`navDock` module missing; parity fails for the nine locales).

- [ ] **Step 4: Add the nine locale blocks.** In each `src/game/i18n/locales/<id>.ts`, use Edit with `old_string` = the existing `"home.marbleAria.one": ...,` line (L360, unique) and `new_string` = that line plus the block for that locale (translations are AI-provisional, I18N-R4; vi is reviewed by the owner later; labels kept short so they fit a ~60 px tab):

| key | de | es | fr |
|---|---|---|---|
| `nav.shop` | Shop | Tienda | Boutique |
| `nav.skin` | Skin | Aspecto | Skin |
| `nav.skill` | Skill | Poderes | Pouvoirs |
| `nav.settings` | Optionen | Ajustes | Réglages |
| `nav.home` | Start | Inicio | Accueil |
| `nav.shopLocked` | Spiele 1 Runde zum Freischalten | Juega 1 partida para desbloquear | Joue 1 partie pour débloquer |
| `nav.shopAria` | Shop, {n} Murmeln | Tienda, {n} canicas | Boutique, {n} billes |
| `nav.shopAria.one` | Shop, 1 Murmel | Tienda, 1 canica | Boutique, 1 bille |
| `nav.skillNote` | Diese Skills nimmst du mit, wenn du losspielst | Estas habilidades te acompañan cuando juegas | Ces pouvoirs t'accompagnent quand tu lances une partie |

| key | id | ja | ko |
|---|---|---|---|
| `nav.shop` | Toko | ショップ | 상점 |
| `nav.skin` | Skin | スキン | 스킨 |
| `nav.skill` | Skill | スキル | 스킬 |
| `nav.settings` | Atur | 設定 | 설정 |
| `nav.home` | Beranda | ホーム | 홈 |
| `nav.shopLocked` | Main 1 ronde untuk membuka | 1回プレイして解放 | 1판 플레이하면 열려요 |
| `nav.shopAria` | Toko, {n} kelereng | ショップ、ビー玉{n}個 | 상점, 구슬 {n}개 |
| `nav.shopAria.one` | Toko, 1 kelereng | ショップ、ビー玉1個 | 상점, 구슬 1개 |
| `nav.skillNote` | Skill ini ikut denganmu saat kamu mulai main | プレイを押すと、このスキルを持って出発します | 플레이를 누르면 이 스킬을 가지고 시작해요 |

| key | pt | vi | zh-Hans |
|---|---|---|---|
| `nav.shop` | Loja | Cửa hàng | 商店 |
| `nav.skin` | Skin | Skin | 皮肤 |
| `nav.skill` | Poderes | Kỹ năng | 技能 |
| `nav.settings` | Ajustes | Cài đặt | 设置 |
| `nav.home` | Início | Trang chủ | 主页 |
| `nav.shopLocked` | Jogue 1 partida para desbloquear | Chơi 1 ván để mở khóa | 玩 1 局即可解锁 |
| `nav.shopAria` | Loja, {n} bolinhas | Cửa hàng, {n} viên bi | 商店，{n} 颗弹珠 |
| `nav.shopAria.one` | Loja, 1 bolinha | Cửa hàng, 1 viên bi | 商店，1 颗弹珠 |
| `nav.skillNote` | Estes poderes vão com você quando você jogar | Các kỹ năng này sẽ đi cùng bạn khi bạn bấm CHƠI | 点击开始时会带上这些技能 |

Each entry is written as `  "nav.shop": "<value>",` (two-space indent, double quotes, trailing comma), the same shape as the surrounding lines.

- [ ] **Step 5: Implement the icons** `src/game/dom/navIcons.ts` (strings copied verbatim from `docs/design/mockups/d4/nav-tabs/inject.js` L5-L19; the dock is single-instance so the gradient ids stay):

```ts
// NAV-R1 the approved dock icons (owner 2026-12-20, mockup docs/design/mockups/d4/nav-tabs/inject.js): cart, crown, bolt (in a cyan chip), gear, centre PLAY and house.
export const NAV_ICONS = {
  cart: '<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="nv-cart" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFE45E"/><stop offset="55%" stop-color="#FFB800"/><stop offset="100%" stop-color="#E68600"/></linearGradient></defs>'
    + '<path d="M3.5 6.5h3.2c.9 0 1.6.6 1.8 1.4l.5 2.1" fill="none" stroke="#093E43" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<path d="M8.6 10h18.6c1.1 0 1.9 1 1.6 2.1l-1.9 7.6a2.4 2.4 0 0 1-2.3 1.8H12.4a2.4 2.4 0 0 1-2.3-1.9Z" fill="url(#nv-cart)" stroke="#093E43" stroke-width="2.4" stroke-linejoin="round"/>'
    + '<path d="M12 13.4h13.6" stroke="#FFF4B0" stroke-width="2" stroke-linecap="round" opacity=".85"/>'
    + '<circle cx="13.2" cy="26" r="2.6" fill="#2DD4CF" stroke="#093E43" stroke-width="2.2"/><circle cx="24" cy="26" r="2.6" fill="#2DD4CF" stroke="#093E43" stroke-width="2.2"/></svg>',
  crown: '<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="nv-cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFE45E"/><stop offset="55%" stop-color="#FFB800"/><stop offset="100%" stop-color="#E68600"/></linearGradient></defs><path d="M5.5 22.5L4.2 11.8c-.2-1.4 1.3-2.3 2.5-1.5l4.8 3.5L14.6 8c.6-1.2 2.2-1.2 2.8 0l3.1 5.8 4.8-3.5c1.2-.8 2.7.1 2.5 1.5l-1.3 10.7a2.5 2.5 0 0 1-2.5 2.2H8a2.5 2.5 0 0 1-2.5-2.2Z" fill="url(#nv-cr)" stroke="#093E43" stroke-width="2.4" stroke-linejoin="round"/><path d="M8.5 21.5h15" stroke="#FFF4B0" stroke-width="2" stroke-linecap="round" opacity=".8"/><circle cx="16" cy="17.2" r="2.1" fill="#2DD4CF" stroke="#093E43" stroke-width="1.6"/><circle cx="10.2" cy="18.2" r="1.4" fill="#FF6B8B"/><circle cx="21.8" cy="18.2" r="1.4" fill="#FF6B8B"/></svg>',
  gear: '<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="nv-gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5CEAE2"/><stop offset="60%" stop-color="#26B8B4"/><stop offset="100%" stop-color="#14858A"/></linearGradient></defs><path d="M13.3 4.6c.4-1.3 1.4-1.8 2.7-1.8s2.3.5 2.7 1.8l.4 1.5c.8.2 1.5.5 2.2.9l1.4-.7c1.2-.6 2.3-.3 3.2.6s1.2 2 .6 3.2l-.7 1.4c.4.7.7 1.4.9 2.2l1.5.4c1.3.4 1.8 1.4 1.8 2.7s-.5 2.3-1.8 2.7l-1.5.4c-.2.8-.5 1.5-.9 2.2l.7 1.4c.6 1.2.3 2.3-.6 3.2s-2 1.2-3.2.6l-1.4-.7c-.7.4-1.4.7-2.2.9l-.4 1.5c-.4 1.3-1.4 1.8-2.7 1.8s-2.3-.5-2.7-1.8l-.4-1.5c-.8-.2-1.5-.5-2.2-.9l-1.4.7c-1.2.6-2.3.3-3.2-.6s-1.2-2-.6-3.2l.7-1.4c-.4-.7-.7-1.4-.9-2.2l-1.5-.4C3.3 18.3 2.8 17.3 2.8 16s.5-2.3 1.8-2.7l1.5-.4c.2-.8.5-1.5.9-2.2l-.7-1.4c-.6-1.2-.3-2.3.6-3.2s2-1.2 3.2-.6l1.4.7c.7-.4 1.4-.7 2.2-.9Z" fill="url(#nv-gr)" stroke="#093E43" stroke-width="2.3" stroke-linejoin="round"/><circle cx="16" cy="16" r="4.6" fill="#E8FAF9" stroke="#093E43" stroke-width="2.3"/></svg>',
  bolt: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M16 3.5L6.5 15.5h6.5L11.5 24.5 21.5 12.5H15L16 3.5Z" fill="#FFFFFF" stroke="#006B8F" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  play: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M7 5.2L22.5 14 7 22.8c-1.3.7-2.8-.2-2.8-1.7V6.9C4.2 5.4 5.7 4.5 7 5.2Z" fill="#FFFFFF" stroke="#164400" stroke-width="2.8" stroke-linejoin="round"/></svg>',
  home: '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4.2 13.4L14 5l9.8 8.4V22a2 2 0 0 1-2 2h-4.6v-6h-6.4v6H6.2a2 2 0 0 1-2-2Z" fill="#FFFFFF" stroke="#164400" stroke-width="2.6" stroke-linejoin="round"/></svg>',
} as const;
```

- [ ] **Step 6: Implement the dock** `src/game/dom/navDock.ts`:

```ts
// NAV-R1 / NAV-R14 the persistent bottom dock: static DOM built once, then updated in place. No per-frame work (NAV-R16).
import type { NavState } from '../flow/navModel';
import type { MotionClock } from './clock';
import { icon } from './icons';
import { NAV_ICONS } from './navIcons';
import { el } from './screens/screenParts';

export type NavSlot = 'shop' | 'skin' | 'centre' | 'skill' | 'settings';
export type NavText = (key: string, vars?: Record<string, string | number>) => string;

export interface NavDock {
  readonly el: HTMLElement;
  update(s: NavState, t: NavText): void;
  onTap(h: ((slot: NavSlot) => void) | null): void;
  /** Shows a status line above the dock; ms undefined keeps it until the next update() or toast(). */
  toast(message: string, ms?: number, clock?: MotionClock): void;
  dispose(): void;
}

type TabSlot = Exclude<NavSlot, 'centre'>;

// NAV-R14 creates the dock once; UiHost appends it to #ui-root and never re-mounts it.
export function createNavDock(root: HTMLElement): NavDock {
  let handler: ((slot: NavSlot) => void) | null = null;
  let toastTimer: { clock: MotionClock; id: number } | null = null;
  let centreMode: 'play' | 'home' | null = null;

  const layer = el('div', 'd4-nav-layer', { 'data-qa': 'nav-layer' });
  layer.hidden = true;

  // NAV-R3 one shared pill row (coins + marbles) on every dock screen.
  const pills = el('div', 'd4-nav-pills', { 'data-qa': 'nav-pills' });
  const pill = (kind: 'coin' | 'mrb', qa: string): HTMLElement => {
    const num = el('span', 'd4-nav-pill-num', { 'data-qa': qa });
    const p = el('span', 'd4-nav-pill');
    p.append(el('i', `d4-nav-pill-ico is-${kind}`, { 'aria-hidden': 'true' }), num);
    pills.appendChild(p);
    return num;
  };
  const coinsNum = pill('coin', 'nav-coins');
  const marblesNum = pill('mrb', 'nav-marbles');

  const dock = el('nav', 'd4-nav', { 'data-qa': 'nav-dock' });
  const tab = (slot: TabSlot, iconHtml: string) => {
    const btn = el('button', 'd4-nav-tab', { type: 'button', 'data-qa': `nav-${slot}` });
    const ico = el('span', 'd4-nav-ico');
    ico.innerHTML = iconHtml;
    const lbl = el('span', 'd4-nav-lbl');
    btn.append(ico, lbl);
    btn.addEventListener('click', () => handler?.(slot));
    return { btn, ico, lbl };
  };
  const shop = tab('shop', NAV_ICONS.cart);
  const shopBadge = el('span', 'd4-nav-badge', { 'data-qa': 'nav-shop-badge', 'aria-hidden': 'true' });
  const shopLock = el('span', 'd4-nav-lock', { 'data-qa': 'nav-shop-lock', 'aria-hidden': 'true' });
  shopLock.innerHTML = icon('lock', { size: 16 });
  shopBadge.hidden = true;
  shopLock.hidden = true;
  shop.ico.append(shopBadge, shopLock);
  const skin = tab('skin', NAV_ICONS.crown);
  const skinDot = el('span', 'd4-nav-dot', { 'data-qa': 'nav-skin-dot', 'aria-hidden': 'true' });
  skinDot.hidden = true;
  skin.ico.appendChild(skinDot);
  const skill = tab('skill', `<span class="d4-nav-chip">${NAV_ICONS.bolt}</span>`);
  const settings = tab('settings', NAV_ICONS.gear);

  const centre = el('div', 'd4-nav-center');
  const play = el('button', 'd4-nav-play', { type: 'button', 'data-qa': 'nav-centre' });
  play.addEventListener('click', () => handler?.('centre'));
  centre.appendChild(play);

  dock.append(shop.btn, skin.btn, centre, skill.btn, settings.btn);
  const toastEl = el('div', 'd4-nav-toast', { 'data-qa': 'nav-toast', role: 'status' });
  layer.append(pills, toastEl, dock);
  root.appendChild(layer);

  const setText = (node: HTMLElement, text: string): void => { if (node.textContent !== text) node.textContent = text; };
  const clearToast = (): void => {
    if (toastTimer) toastTimer.clock.clearTimeout(toastTimer.id);
    toastTimer = null;
    toastEl.textContent = '';
  };

  return {
    el: layer,
    // NAV-R15 applies one NavState in place: visibility, active tab, centre coin, Shop lock / badge, Skin dot, pills, labels.
    update(s: NavState, t: NavText): void {
      clearToast();
      layer.hidden = !s.visible;
      root.classList.toggle('d4-nav-on', s.visible);
      if (!s.visible) return;
      setText(shop.lbl, t('nav.shop'));
      setText(skin.lbl, t('nav.skin'));
      setText(skill.lbl, t('nav.skill'));
      setText(settings.lbl, t('nav.settings'));
      const marbleAria = s.marbles === 1 ? t('nav.shopAria.one') : t('nav.shopAria', { n: s.marbles });
      shop.btn.classList.toggle('is-locked', s.shopLocked);
      if (s.shopLocked) shop.btn.setAttribute('aria-disabled', 'true'); else shop.btn.removeAttribute('aria-disabled');
      shop.btn.setAttribute('aria-label', s.shopLocked ? t('nav.shopLocked') : s.shopBadge === null ? t('nav.shop') : marbleAria);
      shopLock.hidden = !s.shopLocked;
      shopBadge.hidden = s.shopBadge === null;
      setText(shopBadge, s.shopBadge ?? '');
      skinDot.hidden = !s.skinDot;
      const active: Record<TabSlot, boolean> = {
        shop: s.activeTab === 'shop', skin: s.activeTab === 'skin', skill: s.activeTab === 'skill', settings: s.activeTab === 'settings',
      };
      for (const [slot, t2] of [['shop', shop], ['skin', skin], ['skill', skill], ['settings', settings]] as const) {
        t2.btn.classList.toggle('is-on', active[slot]);
        if (active[slot]) t2.btn.setAttribute('aria-current', 'page'); else t2.btn.removeAttribute('aria-current');
      }
      if (centreMode !== s.centre) {
        centreMode = s.centre;
        play.innerHTML = s.centre === 'play' ? NAV_ICONS.play : NAV_ICONS.home;
        play.dataset.mode = s.centre;
        play.classList.toggle('is-home', s.centre === 'home');
      }
      play.setAttribute('aria-label', s.centre === 'play' ? t('home.playBig') : t('nav.home'));
      setText(coinsNum, String(s.coins));
      setText(marblesNum, String(s.marbles));
    },
    onTap(h): void { handler = h; },
    // NAV-R6 the locked-Shop line; self-clears after `ms` on the injected clock.
    toast(message: string, ms?: number, clock?: MotionClock): void {
      clearToast();
      toastEl.textContent = message;
      if (ms !== undefined && clock) toastTimer = { clock, id: clock.setTimeout(() => { toastTimer = null; toastEl.textContent = ''; }, ms) };
    },
    dispose(): void {
      clearToast();
      handler = null;
      layer.remove();
      root.classList.remove('d4-nav-on');
    },
  };
}
```

- [ ] **Step 7: Implement the CSS** `src/game/dom/styles/nav.css` (values copied from `docs/design/mockups/d4/home-bottom-nav.html` `.A .dock` and `nav-tabs/inject.js`; the dock height is `padding-top 10 + 64 + max(22, safe-bottom)` = 96 design px at no inset):

```css
/* NAV-R1..R3 / NAV-R14 / NAV-R16 bottom dock + shared pill row. Sizes are tokens; the layer scales like every screen (360 px logical width). */
#ui-root {
  --nav-pad-top: 10px;
  --nav-pad-x: 8px;
  --nav-pad-bottom: max(22px, var(--safe-bottom, 0px)); /* NAV-R1 / SAFE-R1: 22 px gesture clearance, never under the system bar */
  --nav-content-h: 64px;
  --nav-dock-h: calc(var(--nav-pad-top) + var(--nav-content-h) + var(--nav-pad-bottom));
  --nav-centre-col: 104px;
  --nav-centre-size: 92px;
  --nav-pill-clear: 56px; /* header offset under the pill row */
  --nav-content-gap: 8px;
  --nav-ink: #0A3E44;
  --nav-icon-ink: #093E43;
  --nav-text: #0D3B42;
  --nav-surface-top: #FFFFFF;
  --nav-surface-bottom: #E6F7F5;
  --nav-on-top: #FFF5CC;
  --nav-on-bottom: #FFE9A0;
  --nav-on-ring: #F59F00;
  --nav-on-text: #8A4B00;
  --nav-chip-top: #18E8FF;
  --nav-chip-bottom: #0B9AD0;
  --nav-badge: #14B8E8;
  --nav-dot: #FF4D5E;
  --nav-green-top: #8AF21E;
  --nav-green: #5AC800;
  --nav-green-ink: #164400;
  --nav-green-shadow: #398A00;
  --nav-pill-bg: rgba(7, 44, 49, .78);
  --nav-pill-ring: rgba(92, 234, 226, .35);
}

.d4-nav-layer {
  position: absolute;
  left: 0;
  top: 0;
  z-index: 20;
  width: 360px;
  height: calc(var(--stage-h, 640px) / var(--stage-scale, 1));
  transform: scale(var(--stage-scale, 1));
  transform-origin: top left;
  pointer-events: none;
}
.d4-nav-layer[hidden] { display: none; }

.d4-nav {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: var(--nav-dock-h);
  padding: var(--nav-pad-top) var(--nav-pad-x) var(--nav-pad-bottom);
  background: linear-gradient(var(--nav-surface-top), var(--nav-surface-bottom));
  border-top: 3px solid var(--nav-ink);
  border-radius: 24px 24px 0 0;
  box-shadow: 0 -6px 0 rgba(7, 44, 49, .25);
  display: grid;
  grid-template-columns: 1fr 1fr var(--nav-centre-col) 1fr 1fr;
  align-items: end;
  pointer-events: auto;
  font-family: var(--font-display);
}

.d4-nav-tab {
  position: relative;
  appearance: none;
  border: 0;
  background: none;
  font: inherit;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 4px 0 2px;
  border-radius: 16px;
  color: var(--nav-text);
}
.d4-nav-tab:active { transform: translateY(2px); }
.reduced-motion .d4-nav-tab:active { transform: none; }
.d4-nav-tab.is-on { background: linear-gradient(var(--nav-on-top), var(--nav-on-bottom)); box-shadow: inset 0 0 0 2.5px var(--nav-on-ring); }
.d4-nav-tab.is-on .d4-nav-lbl { color: var(--nav-on-text); }
.d4-nav-tab.is-locked .d4-nav-ico svg,
.d4-nav-tab.is-locked .d4-nav-lbl { filter: grayscale(1); opacity: .55; }

.d4-nav-ico { position: relative; width: 40px; height: 40px; display: grid; place-items: center; }
.d4-nav-ico svg { width: 34px; height: 34px; }
.d4-nav-chip { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(var(--nav-chip-top), var(--nav-chip-bottom)); border: 2.5px solid var(--nav-ink); }
.d4-nav-chip svg { width: 24px; height: 24px; }
.d4-nav-lbl { font-size: 13px; letter-spacing: .3px; line-height: 1.1; color: var(--nav-text); }

.d4-nav-badge {
  position: absolute; top: -6px; right: -10px; min-width: 22px; height: 22px; padding: 0 5px; border-radius: 11px;
  background: var(--nav-badge); border: 2.5px solid var(--nav-ink); color: #fff;
  font: 900 12px/17px var(--font-ui); text-align: center;
}
.d4-nav-dot { position: absolute; top: -2px; right: -2px; width: 14px; height: 14px; border-radius: 50%; background: var(--nav-dot); border: 2.5px solid var(--nav-ink); }
.d4-nav-badge[hidden], .d4-nav-dot[hidden], .d4-nav-lock[hidden] { display: none; }
.d4-nav-lock { position: absolute; right: -4px; bottom: -2px; width: 20px; height: 20px; display: grid; place-items: center; border-radius: 50%; background: #fff; border: 2px solid var(--nav-ink); color: var(--nav-ink); }

.d4-nav-center { position: relative; height: 100%; }
.d4-nav-play {
  position: absolute; left: 50%; bottom: 4px; width: var(--nav-centre-size); height: var(--nav-centre-size);
  margin-left: calc(var(--nav-centre-size) / -2); padding: 0; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
  background: radial-gradient(circle at 50% 30%, var(--nav-green-top), var(--nav-green) 62%); border: 4px solid var(--nav-green-ink);
  box-shadow: 0 6px 0 var(--nav-green-shadow), 0 0 0 6px #fff, 0 0 0 9px var(--nav-ink);
}
.d4-nav-play:active { transform: translateY(2px); }
.reduced-motion .d4-nav-play:active { transform: none; }
.d4-nav-play svg { width: 44px; height: 44px; margin-left: 5px; }
.d4-nav-play.is-home svg { margin-left: 0; width: 42px; height: 42px; }

.d4-nav-pills { position: absolute; top: calc(var(--safe-top, 0px) + 22px); left: 14px; display: flex; gap: 8px; pointer-events: none; }
.d4-nav-pill {
  display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px 0 4px; border-radius: 17px;
  background: var(--nav-pill-bg); border: 2px solid var(--nav-pill-ring); font: 900 15px var(--font-ui); color: #fff;
}
.d4-nav-pill-ico { width: 28px; height: 28px; border-radius: 50%; display: block; }
.d4-nav-pill-ico.is-coin { background: radial-gradient(circle at 38% 34%, #FFF380, #FFD43B 52%, #F08C00); border: 2.5px solid #9A4800; }
.d4-nav-pill-ico.is-mrb { background: url(/marble/marble.png) center / 120% no-repeat; }

.d4-nav-toast {
  position: absolute; left: 24px; right: 24px; bottom: calc(var(--nav-dock-h) + 16px); text-align: center;
  padding: 8px 14px; border-radius: 16px; background: var(--nav-pill-bg); border: 2px solid var(--nav-pill-ring);
  font: 900 14px var(--font-ui); color: #fff; pointer-events: none;
}
.d4-nav-toast:empty { display: none; }

/* NAV-R1 / NAV-R15 screens clear the dock and the pill row while it is shown; the id selector beats every per-screen padding rule. */
#ui-root.d4-nav-on .d4-screen { padding-bottom: calc(var(--nav-dock-h) + var(--nav-content-gap)); }
#ui-root.d4-nav-on .mm-top,
#ui-root.d4-nav-on .d4-chars-top,
#ui-root.d4-nav-on .d4-loadout-header { margin-top: var(--nav-pill-clear); }
#ui-root.d4-nav-on .d4-settings-top { min-height: var(--nav-pill-clear); }
/* NAV-R3 the shared pills replace the per-screen currency chips while the dock is shown (the Marble chips return during a shot, NAV-R10). */
#ui-root.d4-nav-on .mm-currencies > .mm-marbles,
#ui-root.d4-nav-on .mm-currencies > [data-qa="marble-coins"] { display: none; }
#ui-root.d4-nav-on .d4-chars-coins-wrap > [data-qa="chars-coins"] { visibility: hidden; }
/* NAV-R5 no mascot corner on the Shop tab (visibility keeps the rig slot rect valid). */
#ui-root.d4-nav-on .mm-mascot { visibility: hidden; }
.d4-nav-spacer { display: block; width: 44px; height: 44px; }
.d4-loadout.is-tab .d4-nav-note {
  position: absolute; left: 0; right: 0; bottom: calc(var(--nav-dock-h) + 12px); margin: 0; text-align: center;
  font: 900 13px var(--font-ui); color: #DDF7F4; text-shadow: 0 2px 0 rgba(0, 0, 0, .3);
}
```

  And add `import './dom/styles/nav.css';` after `import './dom/styles/mystic.css';` in `src/game/main.ts`.

- [ ] **Step 8: Run** `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/dom/navDock.test.ts tests/game/i18n tests/game/dom/cssTokens.test.ts tests/game/dom/screensCss.test.ts` - expect PASS. If `noRawStrings.test.ts` flags the SVG text, nothing to do (SVG carries no letters); if it flags `navDock.ts`, the only literals are CSS class names and `data-qa` values.

- [ ] **Step 9: Commit** (after full `npm test` then `npm run typecheck`):

```
git add src/game/dom/navIcons.ts src/game/dom/navDock.ts src/game/dom/styles/nav.css src/game/main.ts src/game/i18n tests/game/dom/navDock.test.ts
git commit -m "feat(nav): dock component, styles and nav.* strings in 10 locales (NAV-R1, R3, R5..R7, R14, R16)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Persistent mount in UiHost and bridge wiring

**Files:**
- Modify: `src/game/dom/uiHost.ts` (interface L17-24; `createUiHost` L40; `onKeyDown` L106-112; return object L123-160), `src/game/dom/uiBridge.ts` (`UiBridge` L82-103), `src/game/dom/bridge.ts` (imports L1-13; state L30-35; `open` L105-123; `close` L124-126; `goLoadout` L147-150; return L195), `src/game/scenes/LoadoutScene.ts` (L5-L21), `config/balance.json` (L104 `"results": {"toastMs": 2500}` -> add `"nav": {"toastMs": 1600}` next to it), `src/core/balance.ts` (type L181-182, spec L396)
- Test: `tests/game/dom/navWiring.test.ts` (new); adjust `tests/game/dom/uiHost.test.ts` L113 and `tests/game/dom/overlays.test.ts` L65 (they count `root.children`); add one case to `tests/core/balance.test.ts`

**Interfaces:**
- Consumes: `createNavDock`, `NavDock`, `NavSlot` (Task 2); `navState`, `NAV_HIDDEN`, `NavInput`, `NavScreen`, `NavState` (Task 1); `canAffordUnowned` (`flow/homeModel.ts`); `preloadMarbleAssets` (`marble/marbleAssets.ts`, idempotent: `preloaded` flag).
- Produces:
```ts
// uiHost.ts
export interface UiHost { /* existing members */ readonly dock: NavDock }
// uiBridge.ts, UiBridge additions (all optional so existing test fakes compile)
refreshNav?(): void;                 // recompute the dock from the save (coins / marbles / skin dot / language changed)
setNavBusy?(busy: boolean): void;    // Marble machine shooting or revealing -> dock hidden, Esc inert
setNavPlay?(fn: (() => void) | null): void; // Home registers its PLAY action for the centre coin
goLoadout(level?: number, fromResults?: boolean): void;
// balance
ui.nav: { toastMs: number }
```
- Behaviour fixed by this task: `open(id, params)` sets the dock screen (`params.fromResults === true` only matters for `loadout`); `close(token)` hides the dock when it closed the active screen (order-safe: a stale token changes nothing); a dock tap on the already-active tab does nothing; Shop locked -> `nope` sound + toast `nav.shopLocked`, no navigation; centre on Home -> registered PLAY (fallback `startRun()`), elsewhere `goHome()`; Esc: characters / results / loadout / marble (not busy) -> `goHome()`, settings unchanged, Home none; the host skips the screen Esc when the event comes from inside an `aria-modal` dialog (odds sheet, reveal) because those handle their own Esc.

- [ ] **Step 1: Write the failing tests** `tests/game/dom/navWiring.test.ts`:

```ts
// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { createUiBridge } from '../../../src/game/dom/bridge';
import type { LoopHooks, PhaserPort, ScreenId } from '../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../src/game/dom/uiHost';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

const hooks = (): LoopHooks => ({ sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() });

function setup(opts: { debug?: boolean; marbleUnlocked?: boolean } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const host = createUiHost(root, hooks());
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, now: () => 0 });
  if (opts.marbleUnlocked) {
    const orig = session.homeModel.bind(session);
    session.homeModel = () => ({ ...orig(), marbleUnlocked: true, marbles: 7 });
  }
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const startScene = vi.fn();
  const port: PhaserPort = { ensureSkins: (_s, d) => d(), startScene };
  const clock = new FakeClock();
  const stub = (id: string) => (el: HTMLElement) => { el.innerHTML = `<p data-qa="s-${id}">${id}</p>`; };
  const screens = Object.fromEntries((['home', 'characters', 'loadout', 'results', 'settings', 'marble'] as ScreenId[]).map(id => [id, stub(id)]));
  const bridge = createUiBridge({ host, root, session, balance, synth, t, port, screens, activeSkin: () => 'snake', debug: opts.debug === true, clock });
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)!;
  const esc = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  return { root, host, bridge, session, synth, startScene, clock, q, esc };
}

describe('NAV-R14 persistent layer', () => {
  it('NAV-R14 the dock is mounted once and is the same node across tab switches and a run', () => {
    const { root, bridge, q } = setup({ debug: true });
    const first = q('nav-dock');
    bridge.open('home');
    bridge.open('characters');
    bridge.open('marble');
    bridge.open('settings');
    expect(q('nav-dock')).toBe(first);
    expect(root.querySelectorAll('[data-qa="nav-dock"]')).toHaveLength(1);
  });

  it('NAV-R14 the dock sits outside the per-screen mount (screen unmount never removes it)', () => {
    const { root, bridge, q } = setup();
    const tok = bridge.open('home');
    bridge.close(tok);
    expect(root.contains(q('nav-dock'))).toBe(true);
    expect(root.querySelector('[data-qa="ui-home"]')).toBeNull();
  });
});

describe('NAV-R10 NAV-R11 visibility follows the screen', () => {
  it('NAV-R10 shown on Home and the four tabs, hidden on Results and after the screen closes (a run)', () => {
    const { bridge, q } = setup();
    for (const id of ['home', 'characters', 'settings', 'marble', 'loadout'] as const) {
      bridge.open(id);
      expect([id, q('nav-layer').hidden]).toEqual([id, false]);
    }
    bridge.open('results');
    expect(q('nav-layer').hidden).toBe(true);
    const tok = bridge.open('home');
    expect(q('nav-layer').hidden).toBe(false);
    bridge.close(tok);
    expect(q('nav-layer').hidden).toBe(true);
  });

  it('NAV-R10 a stale close after the next open keeps the dock for the new screen', () => {
    const { bridge, q } = setup();
    const a = bridge.open('home');
    bridge.open('characters');
    expect(bridge.close(a)).toBe(false);
    expect(q('nav-layer').hidden).toBe(false);
    expect(q('nav-skin').getAttribute('aria-current')).toBe('page');
  });

  it('NAV-R11 Loadout from Results hides the dock; tab mode shows it with Skill active', () => {
    const { bridge, q } = setup();
    bridge.open('loadout', { fromResults: true });
    expect(q('nav-layer').hidden).toBe(true);
    bridge.open('loadout');
    expect(q('nav-layer').hidden).toBe(false);
    expect(q('nav-skill').getAttribute('aria-current')).toBe('page');
  });

  it('NAV-R10 the Marble machine hides the dock while busy and brings it back after', () => {
    const { bridge, q } = setup({ debug: true });
    bridge.open('marble');
    expect(q('nav-layer').hidden).toBe(false);
    bridge.setNavBusy?.(true);
    expect(q('nav-layer').hidden).toBe(true);
    bridge.setNavBusy?.(false);
    expect(q('nav-layer').hidden).toBe(false);
  });

  it('NAV-R3 NAV-R5 refreshNav re-reads coins, marbles and the skin dot from the save', () => {
    const { bridge, session, q } = setup({ debug: true });
    bridge.open('characters');
    expect(q('nav-coins').textContent).toBe('0');
    session.debugAddCoins();
    bridge.refreshNav?.();
    expect(q('nav-coins').textContent).toBe('500');
    expect(q('nav-skin-dot').hidden).toBe(false);
  });
});

describe('NAV-R15 tab taps use the existing navigation', () => {
  it('NAV-R15 Skin, Skill, Settings and Shop call goCharacters / goLoadout / goSettings / goMarble', () => {
    const { bridge, startScene, q, synth } = setup({ debug: true });
    bridge.open('home');
    q('nav-skin').click();
    q('nav-skill').click();
    q('nav-settings').click();
    q('nav-shop').click();
    expect(startScene.mock.calls).toEqual([
      ['Characters', { debug: true }],
      ['Loadout', { level: 1, debug: true }],
      ['Settings', { returnTo: 'Home' }],
      ['Marble'],
    ]);
    expect(synth.play).toHaveBeenCalledWith('uiTap');
  });

  it('NAV-R15 tapping the active tab does nothing', () => {
    const { bridge, startScene, q } = setup({ debug: true });
    bridge.open('characters');
    q('nav-skin').click();
    expect(startScene).not.toHaveBeenCalled();
  });

  it('NAV-R2 the centre coin runs the registered PLAY on Home, falls back to startRun, and goes Home elsewhere', () => {
    const { bridge, startScene, q } = setup();
    const play = vi.fn();
    bridge.setNavPlay?.(play);
    bridge.open('home');
    q('nav-centre').click();
    expect(play).toHaveBeenCalledTimes(1);
    bridge.setNavPlay?.(null);
    q('nav-centre').click();
    expect(startScene).toHaveBeenCalledWith('Game', { level: 1, source: 'home', debug: false });
    startScene.mockClear();
    bridge.open('settings');
    q('nav-centre').click();
    expect(startScene).toHaveBeenCalledWith('Home');
  });
});

describe('NAV-R6 locked Shop', () => {
  it('NAV-R6 a fresh save shows the Shop locked; a tap toasts and does not navigate', () => {
    const { bridge, startScene, q, clock } = setup();
    bridge.open('home');
    expect(q('nav-shop').classList.contains('is-locked')).toBe(true);
    q('nav-shop').click();
    expect(startScene).not.toHaveBeenCalled();
    expect(q('nav-toast').textContent).toBe('Play 1 run to unlock');
    clock.advance(loadBalance().ui.nav.toastMs);
    expect(q('nav-toast').textContent).toBe('');
  });

  it('NAV-R6 after the first run the Shop opens the Marble machine; ?debug=1 unlocks it early', () => {
    const unlocked = setup({ marbleUnlocked: true });
    unlocked.bridge.open('home');
    unlocked.q('nav-shop').click();
    expect(unlocked.startScene).toHaveBeenCalledWith('Marble');
    const dbg = setup({ debug: true });
    dbg.bridge.open('home');
    expect(dbg.q('nav-shop').classList.contains('is-locked')).toBe(false);
  });
});

describe('NAV-R12 Esc rules', () => {
  it.each(['characters', 'loadout', 'marble', 'results'] as const)('NAV-R12 Esc on %s goes Home', id => {
    const { bridge, startScene, esc } = setup({ debug: true });
    bridge.open(id);
    esc();
    expect(startScene).toHaveBeenCalledWith('Home');
  });

  it('NAV-R12 Esc on Home does nothing', () => {
    const { bridge, startScene, esc } = setup();
    bridge.open('home');
    esc();
    expect(startScene).not.toHaveBeenCalled();
  });

  it('NAV-R12 Esc is inert while the Marble machine shoots, and inside an aria-modal dialog of the screen', () => {
    const { bridge, startScene, esc, root } = setup({ debug: true });
    bridge.open('marble');
    bridge.setNavBusy?.(true);
    esc();
    bridge.setNavBusy?.(false);
    const dlg = document.createElement('div');
    dlg.setAttribute('aria-modal', 'true');
    const inner = document.createElement('button');
    dlg.appendChild(inner);
    root.querySelector('[data-qa="ui-marble"]')!.appendChild(dlg);
    inner.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(startScene).not.toHaveBeenCalled();
    esc();
    expect(startScene).toHaveBeenCalledWith('Home');
  });

  it('NAV-R12 goLoadout(level, true) passes fromResults only when set', () => {
    const { bridge, startScene } = setup();
    bridge.goLoadout(3);
    bridge.goLoadout(3, true);
    expect(startScene.mock.calls).toEqual([['Loadout', { level: 3, debug: false }], ['Loadout', { level: 3, debug: false, fromResults: true }]]);
  });
});
```

  In `tests/game/dom/uiHost.test.ts` L113 and `tests/game/dom/overlays.test.ts` L65 replace `expect(root.children.length).toBe(0);` with `expect(root.querySelectorAll('[data-ui-active], .d4-countdown-layer')).toHaveLength(0);` (the dock layer is now a permanent child). In `tests/core/balance.test.ts` add:

```ts
it('NAV-R6 ui.nav.toastMs is a positive integer', () => {
  expect(loadBalance().ui.nav.toastMs).toBe(1600);
  expect(() => loadBalance(j => { j.ui.nav.toastMs = 0; })).toThrow(/ui\.nav\.toastMs/);
});
```

- [ ] **Step 2: Run** `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/dom/navWiring.test.ts tests/core/balance.test.ts` - expect FAIL (no `host.dock`, no `ui.nav`).

- [ ] **Step 3: Balance.** `config/balance.json` L104: change `"results": {"toastMs": 2500},` to `"results": {"toastMs": 2500}, "nav": {"toastMs": 1600},`. `src/core/balance.ts`: after the `results: { toastMs: number };` type line (L182) add `/** NAV-R6 locked-Shop toast display time. */ nav: { toastMs: number };`; after `results: { toastMs: 'int+' },` (L396) add `nav: { toastMs: 'int+' },`.

- [ ] **Step 4: UiHost.** In `src/game/dom/uiHost.ts` add `import { createNavDock, type NavDock } from './navDock';`; add `readonly dock: NavDock;` to `UiHost`; in `createUiHost` create `const dock = createNavDock(root); // NAV-R14 one persistent dock, mounted here and never re-mounted` right after `let disposed = false;`; add `dock,` to the returned object and `dock.dispose();` inside `dispose()` after `unmountCurrent();`. Replace `onKeyDown` with:

```ts
  const onKeyDown = (e: KeyboardEvent): void => {
    if (!active || e.key !== 'Escape') return;
    // NAV-R12 a screen-level dialog (Marble odds sheet, reveal) handles its own Escape: the screen's Escape rule stays out of its way.
    if (active.spec.kind === 'screen' && (e.target as Element | null)?.closest?.('[aria-modal="true"]')) return;
    if (active.spec.onEscape) {
      e.preventDefault();
      active.spec.onEscape();
    }
  };
```

- [ ] **Step 5: UiBridge types.** In `src/game/dom/uiBridge.ts` change `goLoadout(level?: number): void;` to `goLoadout(level?: number, fromResults?: boolean): void;` and append inside `UiBridge` (after `quitToHome(): void;`):

```ts
  /** NAV-R3 / NAV-R7 recompute the persistent dock from the save (coins, marbles, skin dot) after a screen changed them. */
  refreshNav?(): void;
  /** NAV-R10 the Marble machine is shooting or revealing: hide the dock and ignore Esc until it reports false. */
  setNavBusy?(busy: boolean): void;
  /** NAV-R2 Home registers its PLAY action for the centre coin (null on unmount). */
  setNavPlay?(fn: (() => void) | null): void;
```

- [ ] **Step 6: Bridge.** In `src/game/dom/bridge.ts`:
  - Imports: change the `homeModel` import to `import { canAffordUnowned, homeView } from '../flow/homeModel';` and add `import { NAV_HIDDEN, navState, type NavInput, type NavScreen, type NavState } from '../flow/navModel';`, `import { preloadMarbleAssets } from '../marble/marbleAssets';`, `import type { NavSlot } from './navDock';`.
  - After `let countdownLayer: HTMLElement | null = null;` add the nav state and helpers:

```ts
  let navScreen: NavScreen | null = null;
  let navFromResults = false;
  let navBusy = false;
  let navPlay: (() => void) | null = null;
  let navCurrent: NavState = NAV_HIDDEN;

  // NAV-R15 recompute the dock from the active screen and the save, then update the one persistent dock in place.
  const applyNav = (): void => {
    const home = deps.session.homeModel();
    const skins = deps.session.skinsModel();
    const input: NavInput = {
      screen: navScreen, loadoutMode: navFromResults ? 'fromResults' : 'tab', marbleBusy: navBusy,
      marbleUnlocked: home.marbleUnlocked, marbles: home.marbles, coins: skins.coins,
      skinAffordable: canAffordUnowned(skins), debug: deps.debug,
    };
    navCurrent = navState(input);
    deps.host.dock.update(navCurrent, deps.t);
    if (navCurrent.visible && !navCurrent.shopLocked) preloadMarbleAssets(); // MM-R3 moved here from Home (MEC-009-R6)
  };
```

  - Replace the `open` Escape map and mount (L105-123) with:

```ts
    open(id: ScreenId, params?: Record<string, unknown>): symbol {
      const render = deps.screens[id];
      if (!render) throw new Error(`no screen: ${id}`);
      const ctx: ScreenCtx = { bridge, debug: deps.debug, clock: deps.clock, params };
      // NAV-R12 Back / Esc on a non-Home dock tab goes Home; the Marble machine ignores it while it shoots; Home has none.
      const onEscape = id === 'characters' || id === 'results' || id === 'loadout'
        ? () => bridge.goHome()
        : id === 'marble'
          ? () => { if (!navBusy) bridge.goHome(); }
          : id === 'settings'
            ? () => {
              const ret = typeof params?.returnTo === 'string' ? params.returnTo : 'Home';
              deps.port.startScene(ret as 'Home');
            }
            : undefined;
      navScreen = id;
      navFromResults = id === 'loadout' && params?.fromResults === true;
      navBusy = false;
      const token = deps.host.mount({
        id,
        kind: 'screen',
        render: el => render(el, ctx),
        onEscape,
      });
      applyNav();
      return token;
    },
    close(token: symbol): boolean {
      const closed = deps.host.close(token);
      if (closed) { // NAV-R10 the active screen went away (a run starts): hide the dock; a stale token changes nothing
        navScreen = null;
        navFromResults = false;
        navBusy = false;
        applyNav();
      }
      return closed;
    },
```

  - Replace `goLoadout` with:

```ts
    goLoadout(level?: number, fromResults = false): void {
      const lvl = level ?? deps.session.lastStartLevel() ?? homeView(deps.session.homeModel()).playLevel;
      deps.port.startScene('Loadout', { level: lvl, debug: deps.debug, ...(fromResults ? { fromResults: true } : {}) });
    },
```

  - Before the final `return bridge;` add the nav members and the tap handler:

```ts
  bridge.refreshNav = applyNav;
  bridge.setNavBusy = (busy: boolean): void => {
    if (navBusy === busy) return;
    navBusy = busy;
    applyNav();
  };
  bridge.setNavPlay = (fn: (() => void) | null): void => { navPlay = fn; };

  // NAV-R2 NAV-R6 NAV-R15 dock taps: lock toast, no-op on the active tab, otherwise the existing go* / startRun.
  deps.host.dock.onTap((slot: NavSlot): void => {
    if (slot === 'shop' && navCurrent.shopLocked) {
      deps.synth.play('nope');
      deps.host.dock.toast(deps.t('nav.shopLocked'), deps.balance?.ui.nav.toastMs, deps.clock);
      return;
    }
    if (slot !== 'centre' && navCurrent.activeTab === slot) return;
    deps.synth.play('uiTap');
    if (slot === 'shop') bridge.goMarble();
    else if (slot === 'skin') bridge.goCharacters();
    else if (slot === 'skill') bridge.goLoadout();
    else if (slot === 'settings') bridge.goSettings();
    else if (navCurrent.centre === 'play') (navPlay ?? (() => bridge.startRun()))();
    else bridge.goHome();
  });
```

  (`bridge` is declared `const bridge: UiBridge`; `refreshNav` etc. are optional members so the assignments type-check.)

- [ ] **Step 7: LoadoutScene.** In `src/game/scenes/LoadoutScene.ts` add `private fromResults = false;`, change `init` to `init(data?: { level?: number; debug?: boolean; fromResults?: boolean }): void { this.level = data?.level ?? 1; this.debug = data?.debug === true; this.fromResults = data?.fromResults === true; }` and the open call to `bridge.open('loadout', { level: this.level, debug: this.debug, fromResults: this.fromResults })`.

- [ ] **Step 8: Run** `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/dom/navWiring.test.ts tests/game/dom tests/game/sceneShims.test.ts tests/game/settingsScene.test.ts tests/core/balance.test.ts` - expect PASS. `tests/game/sceneShims.test.ts` or `bridge.test.ts` may assert the exact Loadout params: update those expectations to include `fromResults: false` only if a failure names them (the scene now always passes the key).

- [ ] **Step 9: Commit** (after full `npm test` then `npm run typecheck`; any hand-written `UiHost` fake that typecheck flags needs `dock: createNavDock(root)`):

```
git add src/game/dom src/game/scenes/LoadoutScene.ts src/core/balance.ts config/balance.json tests
git commit -m "feat(nav): persistent dock in UiHost, bridge wiring, locked-Shop toast, Esc rules (NAV-R2, R6, R10, R12, R14, R15)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Screen edits, shared pills and QA hooks

**Files:**
- Modify: `src/game/dom/screens/homeScreen.ts` (imports L2-L12; top-right block L73-104; actions L126-141), `charactersScreen.ts` (L28-33 back, L56 `top.append`, `render` L177-179), `marbleScreen.ts` (L77-83 back, L98 `top.append`, `updatePush` L258-263), `settingsScreen.ts` (L103, L145-146, L166, L176-177), `loadoutScreen.ts` (L40-80 header/footer/go, `render` change handlers L113-L145, return L168-L181), `resultsScreen.ts` (the `results-skills` button, `bridge.goLoadout()`), `tools/qa/localeSweep.sh` (L22-L25)
- Tests: rewrite or adjust `tests/game/dom/homeScreen.test.ts`, `charactersScreen.test.ts` (L115), `marbleScreen.test.ts` (L124), `settingsScreen.test.ts` (L94, L108 region), `loadoutScreen.test.ts` (L52-57), `resultsScreen.test.ts`
- Docs/CSS note: the now-unused `.d4-home-top-right` / `.d4-home-actions` rules in `mystic.css` and `screens.css` stay in place (harmless, listed in STATUS as dead CSS for a later cleanup); i18n keys `home.characters`, `home.settings`, `home.marbleAria*` stay because `resultsScreen.ts` still uses them (RES-V5) and `home.playBig` / `loadout.back` stay (Loadout, Settings overlay); `marble.back` is the only key that becomes unused (see Step 7).

**Interfaces:**
- Consumes: `bridge.setNavPlay?`, `bridge.setNavBusy?`, `bridge.refreshNav?`, `bridge.goLoadout(level?, fromResults?)` (Task 3); `d4-nav-spacer`, `d4-nav-note`, `.d4-loadout.is-tab` CSS (Task 2).
- Produces: screens without the removed controls; Loadout params `{ level?: number; debug?: boolean; fromResults?: boolean }` (`fromResults` -> keeps PLAY + Back, no note; otherwise tab mode saves on every edit via `session.confirmLoadout(edit.selection)`).

- [ ] **Step 1: Write the failing tests first.**

  `tests/game/dom/homeScreen.test.ts`: add `setNavPlay` to the fake bridge in `mountHome` (`setNavPlay: vi.fn()`, expose it in the return value as `setNavPlay`), delete the tests at L51-70 (`MEC-009-R6` debug button / hidden outside debug) and the `it.each` at L134-148 (their rules moved to `navModel.test.ts` / `navWiring.test.ts`), and replace the L95-106 test and the L108-128 focus test with:

```ts
  it('NAV-R4 Home has no top-right buttons and no PLAY bar; they live in the dock', () => {
    const { root, cleanup } = mountHome({ checkpoints: [5, 10], coins: 500, marbleUnlocked: true, marbles: 4 });
    for (const qa of ['home-characters', 'home-settings', 'home-marble', 'home-play', 'home-chars-dot', 'home-marble-badge']) {
      expect(root.querySelector(`[data-qa="${qa}"]`), qa).toBeNull();
    }
    expect(root.querySelector('[data-qa="hero-snake"]')).not.toBeNull();
    cleanup();
    root.remove();
  });

  it('NAV-R2 Home registers its PLAY action for the dock centre coin (highest checkpoint) and clears it on cleanup', () => {
    const { root, startRun, setNavPlay, cleanup } = mountHome({ checkpoints: [5, 10] });
    const fn = setNavPlay.mock.calls[0]![0] as () => void;
    fn();
    expect(startRun).toHaveBeenCalledWith(10, false);
    cleanup();
    expect(setNavPlay).toHaveBeenLastCalledWith(null);
    root.remove();
  });

  it('D4-P3-R3 NAV-R4 Enter/Space starts a run only when focus is not on a button; the debug export button stays in debug', () => {
    const { root, startRun, onInstallSummarize, cleanup } = mountHome({ debug: true, debugLevel: 12 });
    expect(onInstallSummarize).toHaveBeenCalledTimes(1);
    const exportBtn = root.querySelector<HTMLButtonElement>('[data-qa="home-export"]')!;
    expect(exportBtn).not.toBeNull();
    exportBtn.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(startRun).not.toHaveBeenCalled();
    exportBtn.blur();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(startRun).toHaveBeenCalledWith(12, true);
    cleanup();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
    expect(startRun).toHaveBeenCalledTimes(1);
    root.remove();
  });
```
  and in the `D4-P3-R2 shows wordmark...` test replace `expect(root.querySelector('[data-qa="home-play"]')).not.toBeNull();` with `expect(root.querySelector('[data-qa="home-play"]')).toBeNull(); // NAV-R4`.

  `charactersScreen.test.ts` L115-116 (the end of the equip test): replace the back click and `goHome` expectation with `expect(root.querySelector('[data-qa="chars-back"]')).toBeNull(); // NAV-R7`, and add (`mountChars(debug, extra)` already merges `extra` into the fake bridge):

```ts
  it('NAV-R7 NAV-R3 no Back button; the dock is refreshed on mount and again after a buy / preview change', () => {
    const refreshNav = vi.fn();
    const { root, session, cleanup } = mountChars(false, { refreshNav });
    expect(root.querySelector('[data-qa="chars-back"]')).toBeNull();
    expect(refreshNav).toHaveBeenCalled();
    const before = refreshNav.mock.calls.length;
    session.debugAddCoins();
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-pup"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    expect(refreshNav.mock.calls.length).toBeGreaterThan(before);
    cleanup();
    root.remove();
  });
```
  `marbleScreen.test.ts`: in `mount()` (L66-90) add `const setNavBusy = vi.fn();`, put `setNavBusy,` into the `bridge` literal and into the returned object. Replace the test at L120-126 with

```ts
describe('NAV-R5 top row', () => {
  it('MM-R2 NAV-R5 still shows marbles and coins (the dock hides them via CSS) and has no Back button', () => {
    const { root } = mount({ marbles: 1 });
    expect(q(root, 'marble-marbles')?.textContent).toContain('50');
    expect(q(root, 'marble-coins')).not.toBeNull();
    expect(q(root, 'marble-back')).toBeNull();
  });
});

describe('NAV-R10 marble busy', () => {
  it('NAV-R10 the screen reports busy from PUSH until a coin result has landed (the dock hides, then returns)', () => {
    const { root, session, clock, setNavBusy } = mount({ marbles: 1 });
    const real = session.shoot.bind(session);
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => {
      const r = real();
      return r.ok ? { ...r, reward: { kind: 'coins', amount: 10 } } : r;
    });
    expect(setNavBusy).toHaveBeenLastCalledWith(false);
    q(root, 'marble-push')?.click();
    expect(setNavBusy).toHaveBeenLastCalledWith(true);
    clock.advance(LAND_MS);
    expect(setNavBusy).toHaveBeenLastCalledWith(false);
  });
});
```
  (`land()` calls `updatePush()` for a coin result and `onClose` calls it after a reveal, so the same hook covers both.)
  `settingsScreen.test.ts`: the full-screen test (L100-115 `...Back goes Home`) becomes `...and has no Back button (NAV-R9)`: delete the `settings-back` click / `goHome` assertions and add `expect(root.querySelector('[data-qa="settings-back"]')).toBeNull();`; the overlay test and the language test at L94 (overlay) are unchanged (overlay keeps Back). `tests/game/settingsScene.test.ts` is the overlay path and is unchanged.
  `loadoutScreen.test.ts` L40-62: split into two tests. Tab mode (default params):

```ts
  it('NAV-R8 tab mode: no PLAY, no Back, a note, and every edit is saved at once', () => {
    const { root, confirmSpy, startRun, cleanup } = mountLoadout();
    expect(root.querySelector('[data-qa="loadout-play"]')).toBeNull();
    expect(root.querySelector('[data-qa="loadout-back"]')).toBeNull();
    expect(root.querySelector('.d4-loadout')!.classList.contains('is-tab')).toBe(true);
    expect(root.querySelector('[data-qa="loadout-note"]')!.textContent).toBe('These skills go with you when you tap PLAY');
    root.querySelector<HTMLButtonElement>('[data-qa="loadout-slot-1"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-qa="loadout-card-tailSnip"]')?.click();
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(startRun).not.toHaveBeenCalled();
    cleanup();
  });
```
  and `from Results` mode (`mountLoadout({ level: 5, fromResults: true })`): keeps the existing PLAY (`confirmSpy` once, `startRun(5, false, 'home')`) and Back (`goHome` once) assertions plus `expect(root.querySelector('[data-qa="loadout-note"]')).toBeNull()`. Change `mountLoadout()` (L11) to `mountLoadout(params: Record<string, unknown> = { level: 5 })` and pass `params` instead of the literal `{ level: 5 }` in the `loadoutScreen(root, { bridge, debug: false, clock, params })` call (L36); the existing test body becomes the `fromResults` test (`mountLoadout({ level: 5, fromResults: true })`), the tab-mode test above uses the default.
  `resultsScreen.test.ts`: where it clicks `results-skills`, assert `goLoadout` toHaveBeenCalledWith(undefined, true) (NAV-R11); the other Results buttons are unchanged.

- [ ] **Step 2: Run** `npx vitest run --configLoader native --pool threads --maxWorkers 2 tests/game/dom/homeScreen.test.ts tests/game/dom/charactersScreen.test.ts tests/game/dom/marbleScreen.test.ts tests/game/dom/settingsScreen.test.ts tests/game/dom/loadoutScreen.test.ts tests/game/dom/resultsScreen.test.ts` - expect FAIL on the new assertions only.

- [ ] **Step 3: Home** (`homeScreen.ts`). Delete the `topRight` block (L73-104: `charsBtn`, `settingsBtn`, the marble button, `top.appendChild(topRight)`), then the unused imports `preloadMarbleAssets`, `canAffordUnowned`, `mysticButtonIcon`, `mysticPlayIcon`, `ctaButton`, `roundIconBtn`, `isReducedMotion` (keep `homeView`, `staggerEnter`, `el`); delete the unused `m`, `skins`, `synth` destructures only if typecheck flags them. Replace the actions block (L126-141) with:

```ts
    const play = (): void => {
      const dbgLvl = deps.debugLevel
        ? deps.debugLevel()
        : (typeof location !== 'undefined' ? debugStartLevel(location.search, 30) : null);
      if (dbgLvl !== null) bridge.startRun(dbgLvl, true);
      else bridge.startRun(v.playLevel, false);
    };
    bridge.setNavPlay?.(play); // NAV-R2 the dock centre coin is the green PLAY on Home (same action as the removed PLAY bar)

    screen.append(top, wordmark, heroSection);
```
  and in the returned cleanup add `bridge.setNavPlay?.(null);` as its first line. Update the file header comment to `// D4-P3-R2 NAV-R4 simplified Home: logo + hero; PLAY and the meta buttons moved to the bottom dock. Pure: no Phaser.`

- [ ] **Step 4: Characters** (`charactersScreen.ts`). Replace L29-33 (`backBtn`) with `const spacer = el('span', 'd4-nav-spacer', { 'aria-hidden': 'true' }); // NAV-R7 no Back: the dock Skin tab is the way out, the spacer keeps the header grid`; change `top.append(backBtn, title, coinsWrap);` to `top.append(spacer, title, coinsWrap);`; drop the `roundIconBtn` / `mysticButtonIcon` imports if unused. At the end of `render` (after the `coins.set(v.coins, clock);` line's block, i.e. last statement of `render`) add `bridge.refreshNav?.(); // NAV-R3 / NAV-R7 the shared pills and the Skin dot follow buys and debug coins`.

- [ ] **Step 5: Marble** (`marbleScreen.ts`). Replace L78-83 with the same `spacer` (`el('span', 'd4-nav-spacer', { 'aria-hidden': 'true' })`) and `top.append(spacer, title, info, currencies);`; drop the now-unused `roundIconBtn` import. In `updatePush` after `const busy = ...;` add `bridge.setNavBusy?.(busy); // NAV-R10 the dock hides from PUSH until the reveal is dismissed`. The mascot slot (`mm-mascot`) is hidden by CSS while the dock shows (NAV-R5); no JS change.

- [ ] **Step 6: Settings** (`settingsScreen.ts`). Delete L103 (`backBtn.setAttribute('aria-label', t('loadout.back'));`, full mode only). Move `backBtn` creation (L145-146) into the overlay branch: delete those two lines at L145-146 and inside `if (entry.overlay) {` before `const header` add

```ts
    const backBtn = roundIconBtn('back', 'settings-back', t('loadout.back'), exit);
    backBtn.innerHTML = mysticButtonIcon('back');
```
  and replace L176-177 (`const top = el('div', 'd4-settings-top'); top.appendChild(backBtn);`) with `const top = el('div', 'd4-settings-top'); // NAV-R9 no Back: the dock is the way out; the empty row keeps the header clear of the pill row`.

- [ ] **Step 7: Loadout** (`loadoutScreen.ts`). After `const debugRun = ...` add `const fromResults = params?.fromResults === true; // NAV-R8 / NAV-R11 two modes`. Replace the header block (L40-62) so Back exists only in `fromResults` mode:

```ts
  const screen = el('div', `d4-screen d4-loadout d4-backdrop-pattern${fromResults ? '' : ' is-tab'}`);

  const header = el('header', 'd4-loadout-header');
  const leadSlot: HTMLElement = fromResults
    ? roundIconBtn('back', 'loadout-back', t('loadout.back'), () => {
      synth.play('uiTap');
      bridge.goHome();
    })
    : el('span', 'd4-nav-spacer', { 'aria-hidden': 'true' });
  if (fromResults) leadSlot.innerHTML = mysticButtonIcon('back');
```
  and replace each `backBtn` in the two `header.append(...)` calls with `leadSlot`. Replace the footer block (L63-76 `go`, `goBtn`, `footer`) with a version that builds PLAY only in `fromResults` mode and the note otherwise, and update `screen.append`:

```ts
  const go = (): void => {
    synth.play('uiGo');
    session.confirmLoadout(edit.selection);
    bridge.startRun(startLevel, debugRun, 'home');
  };
  let footer: HTMLElement | null = null;
  if (fromResults) {
    const goBtn = ctaButton('loadout-play', t('home.playBig'), 'green', go);
    goBtn.insertAdjacentHTML('afterbegin', mysticPlayIcon());
    goBtn.classList.add('d4-home-play', 'd4-loadout-play');
    if (!isReducedMotion(root)) goBtn.classList.add('is-idle');
    footer = el('footer', 'd4-loadout-footer');
    footer.appendChild(goBtn);
  }
  const note = fromResults ? null : el('p', 'd4-nav-note', { 'data-qa': 'loadout-note' });
  if (note) note.textContent = t('nav.skillNote');

  screen.append(header, slotsRow, grid);
  if (footer) screen.appendChild(footer);
  if (note) screen.appendChild(note);
```
  In both change handlers inside `render` (`tapSlot` and `tapCard` success branches, right after `edit = next;`) add `if (!fromResults) session.confirmLoadout(edit.selection); // NAV-R8 tab mode saves every change; the next PLAY from Home uses it`.

- [ ] **Step 8: Results** (`resultsScreen.ts`): change the Skills button callback to `() => bridge.goLoadout(undefined, true)` (NAV-R11; Home, Characters, Settings and Marble buttons keep their calls and land on the dock tab screens).

- [ ] **Step 9: Dead keys and QA recipes.** Run `grep -rn "marble\.back" src tests tools` : after Step 5 the key has no user; delete the `"marble.back"` line from `en.ts` and all nine locale files in the same commit only if grep shows no remaining use (the parity test keeps the 10 files aligned). Re-grep `home.characters|home.settings|home.marbleAria` : still used by `resultsScreen.ts`, keep. Update `tools/qa/localeSweep.sh` L22-L25: replace the home hooks and back hooks with dock hooks, e.g. `"$(CL nav-skin)" wait:3000 "shot:$D/chars.png" "eval:$OVER" "$(CL nav-centre)" wait:1500` for Characters, `nav-shop` for Marble, `nav-settings` for Settings (each returning with `nav-centre`, the house), and `"$(CL nav-centre)" wait:4500` (PLAY on Home) in place of `home-play`. Run `grep -rn "home-characters\|home-marble\|home-settings\|home-play\|chars-back\|marble-back\|settings-back\|loadout-back" tools tests src` to confirm the only remaining hits are the overlay Settings Back, the Loadout `fromResults` Back, and tests asserting absence.

- [ ] **Step 10: Run** the six screen test files from Step 2 plus `tests/game/i18n tests/game/dom` - expect PASS; run `npm run typecheck` and fix unused-import errors (`noUnusedLocals`).

- [ ] **Step 11: Visual smoke (lead or worker, not a gate).** `npm run dev -- --port 5185 --strictPort`, open 360x640 and 390x844 without `?debug=1`: confirm the Marble cabinet and the Characters EQUIPPED / BUY control clear the dock, headers clear the pill row, long German / French labels fit. If the cabinet is clipped, adjust only `#ui-root.d4-nav-on .mm-screen` padding or `--mm-*` sizes in `nav.css`; do not change the dock sizes.

- [ ] **Step 12: Commit** (after full `npm test` then `npm run typecheck`):

```
git add src tests tools
git commit -m "feat(nav): screens drop Back / top-right buttons / PLAY bar for the dock (NAV-R3..R5, R7..R9, R11)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Docs and verification gate (lead)

**Files:**
- Modify: `docs/CODEMAP.md` (the `src/game/dom/` row L34 and the `src/game/` flow row: add `flow/navModel.ts` + `dom/navDock.ts` / `styles/nav.css`), `docs/STATUS.md`, `CHANGELOG.md` (`## [Unreleased]`), `docs/GDD.md` (sections 3, 3b, 10.3: home = hero + dock, screen flow), `docs/specs/mechanics/MEC-009*.md` (R6 amended: entry is the dock Shop tab), `docs/DECISIONS.md` only if a choice below changed
- No code changes except fixes the gate finds.

- [ ] **Step 1: Docs.** CODEMAP: one row `src/game/flow/navModel.ts` (pure dock state, `NAV-R*`, tests `tests/game/navModel.test.ts`) and extend the `src/game/dom/` row with `navDock.ts` (persistent dock owned by `UiHost`), `navIcons.ts`, `styles/nav.css`; keep the file under ~80 lines. CHANGELOG `[Unreleased]`: one `feat(nav)` line. STATUS: rewrite Now / Next / Blockers / Last session (<= 60 lines), list the dead `.d4-home-top-right` / `.d4-home-actions` CSS and the locale review state (vi owner review pending) under Next. GDD 3 / 3b / 10.3 and MEC-009-R6 were already updated with the spec (commit e8137c6): only check they still match what was built; edit only if the build diverged.

- [ ] **Step 2: Real-frame capture** (one heavy job; dev server on port 5185 only, no `?debug=1`; `tools/qa/shot.mjs` as in `tools/qa/localeSweep.sh`). At 360x640 and 390x844 capture: Home; Skin, Skill, Settings and Shop tabs (unlocked save such as the sweep's `marbleUnlocked: true`, 46 marbles, 1250 coins); locked Shop on a fresh save plus the toast after tapping it; Results (no dock); in-run (no dock); Marble while shooting and during the reveal (no dock, chips visible); Loadout opened from Results (PLAY + Back, no dock). Save frames outside the repo (scratchpad).

- [ ] **Step 3: Independent visual review** against `docs/design/mockups/d4/home-bottom-nav.html` (direction A v1) and `docs/design/mockups/d4/nav-tabs/index.html`, given only the frames and the mockups (no author notes): dock height / padding, raised centre coin, gold active tab, badge / dot / lock, pill row, headers clear of the pills, cabinet and BUY control above the dock, label fit in every sweep locale (`tools/qa/localeSweep.sh`). Fix findings, re-capture.

- [ ] **Step 4: Redmi 12 fps note** (owner device, optional if not connected): Home, Characters and Marble idle >= 84 fps and no tab-switch frame longer than today's (NAV-R16; baseline `docs/TECH-ISSUES.md`, PLAYTEST 2026-12-19); record in `docs/PLAYTEST.md` or note "not measured" in STATUS.

- [ ] **Step 5: Scope check and gates.** `node .gitnexus/run.cjs detect_changes -s compare -b version/v0.5 -r NOZVI-GAME-03` (one line in the verify report: changed files match this plan's file map); full `npm test` then `npm run typecheck`.

- [ ] **Step 6: Commit and merge.** `git commit -m "docs(nav): CODEMAP, STATUS, CHANGELOG, GDD and MEC-009 for the bottom dock" ` (with the Co-Authored-By trailer), then `git checkout version/v0.5 && git merge --no-ff feat/bottom-nav`; refresh the index in the background: `node .gitnexus/run.cjs analyze --index-only --workers 2` (lead only).

---

## Spec coverage

| Requirement | Task |
|---|---|
| NAV-R1 Dock layout, sizes, icons, safe-bottom padding | 2 (component + `nav.css`), 4 Step 11 (visual), 5 (review) |
| NAV-R2 Centre coin PLAY / house | 1 (model), 2 (component), 3 (tap routing), 4 (Home registers PLAY) |
| NAV-R3 Shared currency pill row | 1 (pill numbers), 2 (pills + hiding per-screen chips), 3 (`refreshNav`), 4 (Characters refresh, chip CSS) |
| NAV-R4 Home loses top-right buttons and PLAY bar | 4 |
| NAV-R5 Shop tab: Marble machine, no Back / mascot, badge, aria | 1 (badge), 2 (badge + aria + mascot CSS), 3 (tap -> `goMarble`), 4 (no Back, spacer) |
| NAV-R6 Shop lock, toast, debug unlock | 1, 2, 3 (+ `ui.nav.toastMs`) |
| NAV-R7 Skin tab, dot, no Back | 1 (dot), 2 (dot), 4 (no Back, refresh after buy) |
| NAV-R8 Skill tab: no PLAY / Back, note, saved choice | 2 (`nav.skillNote`, note CSS), 4 (Loadout tab mode) |
| NAV-R9 Settings tab without Back, overlay unchanged | 4 |
| NAV-R10 Dock hidden in run / overlays / Results / marble busy | 1 (matrix), 3 (close + busy wiring), 4 (marble reports busy) |
| NAV-R11 Results unchanged; Skills opens Loadout fromResults | 1 (matrix), 3 (`fromResults` plumbing), 4 (Results button + Loadout mode) |
| NAV-R12 Back / Esc rules | 3 |
| NAV-R13 Unchanged flows (first run, loading, intro) | 3 (no scene or boot change; dock hidden until the first screen opens), 5 (frames) |
| NAV-R14 Persistent layer, stable hooks, same node | 2 (hooks, in-place update), 3 (mounted once in `UiHost`, identity tests) |
| NAV-R15 Model and wiring, screen padding | 1, 3, 4 (padding via `nav.css` id selector, Task 2) |
| NAV-R16 Budget and accessibility (static DOM, Reduce Motion, labels) | 2 (no inline sizes, `.reduced-motion`, aria labels), 5 (Redmi 12 note) |
