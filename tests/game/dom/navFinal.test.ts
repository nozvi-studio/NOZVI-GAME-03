// @vitest-environment happy-dom
// NAV-R5 / NAV-R10 / NAV-R1 final-review fixes: stable Marble layout under busy, no mascot rig on Shop, sheet busy, locale refresh.
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { createUiBridge } from '../../../src/game/dom/bridge';
import type { LoopHooks, MetaHeroSlot, PhaserPort, ScreenCtx, ScreenId } from '../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../src/game/dom/uiHost';
import { marbleScreen } from '../../../src/game/dom/screens/marbleScreen';
import { settingsScreen } from '../../../src/game/dom/screens/settingsScreen';
import { setLocale } from '../../../src/game/i18n';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

vi.mock('../../../src/game/audio/engine', () => ({ getAudioEngine: () => ({ dispatch: vi.fn(), setVolumes: vi.fn() }) }));
afterEach(() => { setLocale('en'); document.documentElement.lang = 'en'; });

const hooks = (): LoopHooks => ({ sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardActive: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() } as unknown as LoopHooks);

function setup(opts: { reduced?: boolean } = {}) {
  const root = document.createElement('div');
  root.id = 'ui-root';
  document.body.appendChild(root);
  const host = createUiHost(root, hooks(), { reduceMotion: () => opts.reduced === true });
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 7, now: () => 0 });
  session.debugAddMarbles();
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const startScene = vi.fn();
  const slots: (MetaHeroSlot | null)[] = [];
  const metaHero = { setSlot: (s: MetaHeroSlot | null) => { slots.push(s); return true; }, play: vi.fn(), isLive: () => true, load: vi.fn(), setContext: vi.fn() };
  const port: PhaserPort = { ensureSkins: (_s: unknown, d: () => void) => d(), startScene, metaHero } as unknown as PhaserPort;
  const clock = new FakeClock();
  const stub = (id: string) => (el: HTMLElement) => { el.innerHTML = id; };
  const screens = Object.fromEntries((['home', 'characters', 'loadout', 'results'] as ScreenId[]).map(id => [id, stub(id)]));
  const bridge = createUiBridge({
    host, root, session, balance, synth, t, port, activeSkin: () => 'snake', debug: true, clock,
    screens: { ...screens, marble: (el: HTMLElement, ctx: ScreenCtx) => marbleScreen(el, ctx), settings: (el: HTMLElement, ctx: ScreenCtx) => settingsScreen(el, ctx) } as never,
  });
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)!;
  return { root, bridge, session, clock, q, slots, startScene };
}

describe('NAV-R10 the Marble layout does not change at PUSH / landing', () => {
  it('NAV-R10 the dock-screen layout class stays on through PUSH, the flight and the landing while the dock layer hides and returns', () => {
    const { bridge, root, clock, q } = setup();
    bridge.open('marble');
    expect([root.classList.contains('d4-nav-screen'), root.classList.contains('d4-nav-on')]).toEqual([true, true]);
    q('marble-push').click();
    expect([root.classList.contains('d4-nav-screen'), root.classList.contains('d4-nav-on'), q('nav-layer').hidden]).toEqual([true, false, true]);
    clock.advance(100);
    expect(root.classList.contains('d4-nav-screen')).toBe(true);
    clock.advance(20000);
    expect(root.classList.contains('d4-nav-screen')).toBe(true);
  });

  it('NAV-R10 the class clears when the screen closes (a run) and on Results', () => {
    const { bridge, root } = setup();
    const tok = bridge.open('marble');
    bridge.close(tok);
    expect(root.classList.contains('d4-nav-screen')).toBe(false);
    bridge.open('results');
    expect(root.classList.contains('d4-nav-screen')).toBe(false);
  });

  it('NAV-R10 the layout rules key off d4-nav-screen; only the dock pills / chip hiding key off d4-nav-on; busy chips are out of flow', () => {
    const css = readFileSync('src/game/dom/styles/nav.css', 'utf8');
    const rules = css.split(/\r?\n/).filter(l => l.startsWith('#ui-root.d4-nav-on'));
    for (const r of rules) expect(r, r).toMatch(/mm-currencies > |chars-coins-wrap > \[data-qa="chars-coins"\]/);
    expect(css).toMatch(/#ui-root\.d4-nav-screen \.mm-currencies \{[^}]*position: absolute/);
    expect(css).toMatch(/#ui-root\.d4-nav-screen \.mm-mascot \{ visibility: hidden/);
    expect(css).toMatch(/--nav-pill-bottom: calc\(var\(--nav-pill-top\) \+ var\(--nav-pill-h\)\)/);
  });
});

describe('NAV-R5 no live mascot rig on the Shop tab', () => {
  it('NAV-R5 on a dock screen the slot reader returns a zero rect (MetaBgScene hides the rig), not the hidden slot rect', () => {
    const { bridge, root, slots } = setup();
    bridge.open('marble');
    const slot = slots.find(s => s !== null)!;
    const mascot = root.querySelector<HTMLElement>('[data-qa="marble-mascot-slot"]')!;
    vi.spyOn(mascot, 'getBoundingClientRect').mockReturnValue({ left: 200, top: 400, width: 100, height: 100 } as DOMRect);
    expect(slot.readRect()).toMatchObject({ width: 0, height: 0 });
  });

  it('NAV-R5 outside a dock screen the reader still returns the real slot rect', () => {
    const { bridge } = setup();
    const mounted = document.createElement('div');
    document.body.appendChild(mounted); // not inside #ui-root.d4-nav-screen
    const slots: (MetaHeroSlot | null)[] = [];
    const b = Object.assign(Object.create(bridge), { metaHero: { setSlot: (s: MetaHeroSlot | null) => { slots.push(s); return true; }, play: vi.fn(), isLive: () => true, load: vi.fn(), setContext: vi.fn() } });
    const cleanup = marbleScreen(mounted, { bridge: b, debug: false, clock: new FakeClock() });
    const mascot = mounted.querySelector<HTMLElement>('[data-qa="marble-mascot-slot"]')!;
    vi.spyOn(mascot, 'getBoundingClientRect').mockReturnValue({ left: 1, top: 2, width: 100, height: 100 } as DOMRect);
    expect(slots.find(s => s !== null)!.readRect()).toMatchObject({ width: 100, height: 100 });
    if (typeof cleanup === 'function') cleanup();
  });
});

describe('NAV-R5 / MM-R63 / MM-R65 the reveal keeps the mascot and the hero slot on the Shop tab', () => {
  afterEach(() => { document.body.innerHTML = ''; }); // the reveal overlay must not leak into later document-wide queries
  const openSkinReveal = () => {
    const ctx = setup();
    ctx.bridge.open('marble');
    const mascot = ctx.root.querySelector<HTMLElement>('[data-qa="marble-mascot-slot"]')!;
    vi.spyOn(mascot, 'getBoundingClientRect').mockReturnValue({ left: 200, top: 400, width: 100, height: 100 } as DOMRect);
    ctx.session.debugForceNext({ kind: 'mystery', outcome: 'skin' });
    ctx.q('marble-push').click();
    for (let i = 0; i < 400 && !ctx.root.querySelector('[data-qa="marble-reveal"]'); i++) ctx.clock.advance(16);
    return { ...ctx, mascot };
  };

  it('MM-R63 NAV-R5 while a reveal is open the slot reader returns the real rect, the screen is is-revealing and the hole vars are set', () => {
    const { root, slots } = openSkinReveal();
    expect(root.querySelector('[data-qa="marble-reveal"]')).not.toBeNull();
    expect(root.querySelector('.mm-screen')!.classList.contains('is-revealing')).toBe(true);
    expect(slots.filter(s => s !== null)[0]!.readRect()).toMatchObject({ width: 100, height: 100 });
    expect((root.querySelector('[data-qa="marble-reveal"]') as HTMLElement).style.getPropertyValue('--mm-hole-w')).not.toBe('');
  });

  it('MM-R63 NAV-R5 the new skin hero slot gets its real rect on Equip, and the zero rect returns when the reveal closes', () => {
    const { root, slots, clock, q } = openSkinReveal();
    for (let i = 0; i < 80; i++) { q('marble-reveal-egg-btn')?.click(); clock.advance(100); } // taps, BOOM, then the hint goes live
    expect(q('marble-reveal-equip')).not.toBeNull();
    q('marble-reveal-equip').click();
    const hero = slots.filter(s => s !== null).at(-1)!;
    expect(hero.readRect()).toMatchObject({ width: 100, height: 100 });
    for (let i = 0; i < 100 && root.querySelector('[data-qa="marble-reveal"]'); i++) {
      const ov = root.querySelector<HTMLElement>('[data-qa="marble-reveal"]')!;
      ov.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      ov.click();
      clock.advance(600);
    }
    expect(root.querySelector('[data-qa="marble-reveal"]')).toBeNull();
    expect(root.querySelector('.mm-screen')!.classList.contains('is-revealing')).toBe(false);
    expect(hero.readRect()).toMatchObject({ width: 0, height: 0 });
  });

  it('MM-R63 the mascot is made visible while is-revealing (CSS) and stays laid out', () => {
    const css = readFileSync('src/game/dom/styles/nav.css', 'utf8');
    expect(css).toMatch(/#ui-root\.d4-nav-screen \.mm-screen\.is-revealing \.mm-mascot \{ visibility: visible/);
  });
});

describe('NAV-R5 the dock pill row names coins and marbles only', () => {
  it('NAV-R5 aria-label is "<coins>, <marbles>" without the Shop word', () => {
    const { bridge, q } = setup();
    bridge.open('marble');
    const label = q('nav-pills').getAttribute('aria-label')!;
    expect(label).not.toMatch(/Shop/);
    expect(label).toMatch(/, \d+ marbles?$/);
  });
});

describe('NAV-R10 the odds and debug sheets hide the dock', () => {
  it('NAV-R10 the odds sheet hides the dock while open and shows it again on close', () => {
    const { bridge, q } = setup();
    bridge.open('marble');
    expect(q('nav-layer').hidden).toBe(false);
    q('marble-info').click();
    expect(q('nav-layer').hidden).toBe(true);
    q('marble-odds-close').click();
    expect(q('nav-layer').hidden).toBe(false);
  });

  it('NAV-R10 the debug sheet hides the dock while open and shows it again on close', () => {
    const { bridge, q, root } = setup();
    bridge.open('marble');
    q('marble-debug-open').click();
    expect(q('nav-layer').hidden).toBe(true);
    expect(root.querySelector('.mm-debug')).not.toBeNull();
    const close = [...root.querySelectorAll<HTMLElement>('.mm-debug button')].find(b => /close/i.test(b.textContent ?? '') || /close/i.test(b.dataset.qa ?? ''));
    expect(close, 'debug sheet close button').toBeDefined();
    close!.click();
    expect(q('nav-layer').hidden).toBe(false);
  });

  it('NAV-R10 busy composes: closing a sheet during a shot keeps the dock hidden', () => {
    const { bridge, q, clock } = setup();
    bridge.open('marble');
    q('marble-push').click();
    q('marble-info').click();
    expect(q('nav-layer').hidden).toBe(true);
    q('marble-odds-close').click();
    expect(q('nav-layer').hidden).toBe(true);
    clock.advance(20000);
    const reveal = document.querySelector('[data-qa="marble-reveal"]');
    expect(q('nav-layer').hidden).toBe(reveal !== null);
  });
});

describe('NAV-R1 the dock follows a Settings language change', () => {
  it('NAV-R1 choosing Deutsch relabels the dock tabs, the locked Shop aria and the pill group', () => {
    const { bridge, q } = setup();
    bridge.open('settings');
    expect(q('nav-settings').querySelector('.d4-nav-lbl')!.textContent).toBe('Settings');
    const select = q('settings-language') as unknown as HTMLSelectElement;
    select.value = 'de';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    expect(q('nav-settings').querySelector('.d4-nav-lbl')!.textContent).toBe('Optionen');
    expect(q('nav-pills').getAttribute('aria-label')).not.toMatch(/coins,/);
  });
});

describe('NAV-R12 Esc on the Settings tab goes Home', () => {
  it('NAV-R12 Esc on the Settings tab starts Home', () => {
    const { bridge, startScene } = setup();
    bridge.open('settings');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(startScene).toHaveBeenCalledWith('Home');
  });
});
