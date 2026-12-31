// @vitest-environment happy-dom
import { createLangPicker } from '../../../src/game/dom/screens/langPicker';
import { describe, expect, it, vi } from 'vitest';
import { createSession } from '../../../src/session';
import { createUiBridge } from '../../../src/game/dom/bridge';
import type { LoopHooks, PhaserPort, ScreenId } from '../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../src/game/dom/uiHost';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { grantCoins, openShop } from '../../support/grantCoins';
import { playerStore } from '../../support/playerStore';
import { FakeClock } from './fakeClock';

const hooks = (): LoopHooks => ({ sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() });

const stores = new WeakMap<object, ReturnType<typeof playerStore>>();
const grant = (session: Parameters<typeof grantCoins>[0]): void => grantCoins(session, stores.get(session)!);

function setup(opts: { shopOpen?: boolean; marbleUnlocked?: boolean } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const host = createUiHost(root, hooks());
  const balance = loadBalance();
  const store = playerStore(); // ONB-R4 an empty store is a new player, with Shop and Skill locked
  const session = createSession({ balance, store, newSeed: () => 1, today: () => 20_000, now: () => 0 });
  stores.set(session, store);
  if (opts.shopOpen) openShop(session, store);
  if (opts.marbleUnlocked) {
    const orig = session.homeModel.bind(session);
    session.homeModel = () => ({ ...orig(), marbleUnlocked: true, marbles: 7 });
  }
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const startScene = vi.fn();
  const warmMarble = vi.fn();
  const port: PhaserPort = { prepareRun: d => d(), startScene, warmMarble };
  const clock = new FakeClock();
  const stub = (id: string) => (el: HTMLElement) => { el.innerHTML = `<p data-qa="s-${id}">${id}</p>`; };
  const screens = Object.fromEntries((['home', 'characters', 'loadout', 'results', 'settings', 'marble'] as ScreenId[]).map(id => [id, stub(id)]));
  const bridge = createUiBridge({ host, root, session, balance, synth, t, port, screens, clock });
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)!;
  const esc = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  return { root, host, bridge, session, synth, startScene, warmMarble, clock, q, esc };
}

describe('ASSET-R11 marble art', () => {
  it('ASSET-R11 is asked for once the dock shows an open Shop tab, and not while the machine is locked', () => {
    const locked = setup();
    locked.bridge.open('home');
    expect(locked.warmMarble).not.toHaveBeenCalled();
    const open = setup({ marbleUnlocked: true });
    expect(open.warmMarble).not.toHaveBeenCalled();
    open.bridge.open('home');
    expect(open.warmMarble).toHaveBeenCalled();
  });
});

describe('ECO-R20 the date behind the screens', () => {
  it('ECO-R20 a screen that opens repairs days the clock had set forward', () => {
    const { bridge, session } = setup();
    const refreshDays = vi.spyOn(session, 'refreshDays');
    bridge.open('home');
    expect(refreshDays).toHaveBeenCalledTimes(1);
  });
  it('ECO-R20 back in front on another day the screen is drawn again; on the same day or while it is busy it stays', () => {
    const { bridge, session, q } = setup();
    const today = (state: 'open' | 'done') => {
      const real = session.giftModel();
      session.giftModel = () => ({ ...real, today: state });
    };
    today('done');
    bridge.open('home');
    const first = q('s-home');
    bridge.refreshDays!();
    expect(q('s-home')).toBe(first);
    today('open');
    bridge.setNavBusy!(true);
    bridge.refreshDays!();
    bridge.setNavBusy!(false);

    expect(q('s-home')).toBe(first);
    bridge.refreshDays!();
    expect(q('s-home')).not.toBe(first);
    expect(q('s-home').textContent).toBe('home');
  });
  it('ECO-R12 R20 a pack bought before midnight can be bought again on the next day: the screen is drawn again', () => {
    const { bridge, session, q } = setup();
    let day = 20_000, bought = 0;
    session.refreshDays = () => day;
    const real = session.skinsModel();
    session.skinsModel = () => ({ ...real, packs: { ...real.packs, rare: { ...real.packs.rare, today: bought === day } } });
    bridge.open('characters');
    const first = q('s-characters');
    bought = day; // bought on the open screen, then the app rests until tomorrow
    day++;
    bridge.refreshDays!();
    expect(q('s-characters')).not.toBe(first);
  });
  it('ECO-R20 during a run nothing is drawn', () => {
    const { root, bridge, session } = setup();
    bridge.close(bridge.open('home'));
    session.giftModel = () => ({ ...session.save(), today: 'done' }) as never;
    bridge.refreshDays!();
    expect(root.querySelector('[data-qa="s-home"]')).toBeNull();
  });
});

describe('NAV-R14 persistent layer', () => {
  it('NAV-R14 the dock is mounted once and is the same node across tab switches and a run', () => {
    const { root, bridge, q } = setup({ shopOpen: true });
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
    const { bridge, q } = setup({ shopOpen: true });
    bridge.open('marble');
    expect(q('nav-layer').hidden).toBe(false);
    bridge.setNavBusy?.(true);
    expect(q('nav-layer').hidden).toBe(true);
    bridge.setNavBusy?.(false);
    expect(q('nav-layer').hidden).toBe(false);
  });

  it('NAV-R3 NAV-R5 refreshNav re-reads coins, marbles and the skin dot from the save', () => {
    const { bridge, session, q } = setup({ shopOpen: true });
    bridge.open('characters');
    expect(q('nav-coins').textContent).toBe('0');
    grant(session);
    bridge.refreshNav?.();
    expect(q('nav-coins').textContent).toBe('1000');
    expect(q('nav-skin-dot').hidden).toBe(false);
  });
});

describe('NAV-R15 tab taps use the existing navigation', () => {
  it('NAV-R15 Skin, Skill, Settings and Shop call goCharacters / goLoadout / goSettings / goMarble', () => {
    const { bridge, startScene, q, synth } = setup({ shopOpen: true });
    bridge.open('home');
    q('nav-skin').click();
    q('nav-skill').click();
    q('nav-settings').click();
    q('nav-shop').click();
    expect(startScene.mock.calls).toEqual([
      ['Characters'],
      ['Loadout', { level: 1 }],
      ['Settings', { returnTo: 'Home' }],
      ['Marble'],
    ]);
    expect(synth.play).toHaveBeenCalledWith('uiTap');
  });

  it('AUD-R19 the centre coin plays the start sound when it starts a run, the tap when it goes Home', () => {
    const { bridge, q, synth } = setup();
    bridge.setNavPlay?.(vi.fn());
    bridge.open('home');
    q('nav-centre').click();
    expect(synth.play.mock.calls).toEqual([['uiGo']]);
    synth.play.mockClear();
    bridge.open('characters');
    q('nav-centre').click();
    expect(synth.play.mock.calls).toEqual([['uiTap']]);
  });

  it('NAV-R15 tapping the active tab does nothing', () => {
    const { bridge, startScene, q } = setup({ shopOpen: true });
    bridge.open('characters');
    q('nav-skin').click();
    expect(startScene).not.toHaveBeenCalled();
  });

  it('NAV-R2 the centre coin runs the registered PLAY on Home, falls back to startRun, and goes Home elsewhere', () => {
    const { bridge, startScene, q, clock } = setup();
    const play = vi.fn();
    bridge.setNavPlay?.(play);
    bridge.open('home');
    q('nav-centre').click();
    expect(play).toHaveBeenCalledTimes(1);
    bridge.setNavPlay?.(null);
    q('nav-centre').click();
    clock.advance(1000); // META3-R4 the run starts once the start veil is opaque
    expect(startScene).toHaveBeenCalledWith('Game', { level: 1, source: 'home', unranked: false });
    startScene.mockClear();
    bridge.open('settings');
    q('nav-centre').click();
    expect(startScene).toHaveBeenCalledWith('Home');
  });
});

describe('NAV-R6 locked Shop', () => {
  it('NAV-R6 locked Shop tap shows toast, no navigation', () => {
    const { bridge, startScene, q, clock, synth } = setup();
    bridge.open('home');
    expect(q('nav-shop').classList.contains('is-locked')).toBe(true);
    q('nav-shop').click();
    expect(startScene).not.toHaveBeenCalled();
    expect(synth.play).toHaveBeenCalledWith('nope');
    expect(q('nav-toast').textContent).toBe(t('nav.shopLocked'));
    expect(q('nav-toast').textContent).not.toBe('');
    clock.advance(loadBalance().ui.nav.toastMs);
    expect(q('nav-toast').textContent).toBe('');
  });

  it('NAV-R6 after the first run the Shop opens the Marble machine; the save flag alone unlocks it', () => {
    const unlocked = setup({ marbleUnlocked: true });
    unlocked.bridge.open('home');
    unlocked.q('nav-shop').click();
    expect(unlocked.startScene).toHaveBeenCalledWith('Marble');
    const flagged = setup({ shopOpen: true });
    flagged.bridge.open('home');
    expect(flagged.q('nav-shop').classList.contains('is-locked')).toBe(false);
  });
});

describe('NAV-R12 Esc rules', () => {
  it.each(['characters', 'loadout', 'marble', 'results'] as const)('NAV-R12 Esc on %s goes Home', id => {
    const { bridge, startScene, esc } = setup({ shopOpen: true });
    bridge.open(id);
    esc();
    expect(startScene).toHaveBeenCalledWith('Home');
  });

  it('NAV-R12 Esc on the Settings tab goes Home', () => {
    const { bridge, startScene, esc } = setup();
    bridge.open('settings');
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
    const { bridge, startScene, esc, root } = setup({ shopOpen: true });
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

  it('NAV-R12 an aria-modal modal mount (in-run Settings overlay) still gets its own Esc', () => {
    const { bridge, root } = setup();
    const closed = vi.fn();
    bridge.openSettingsOverlay(closed);
    const dlg = document.createElement('div');
    dlg.setAttribute('aria-modal', 'true');
    const inner = document.createElement('button');
    dlg.appendChild(inner);
    root.querySelector('[data-ui-active]')!.appendChild(dlg);
    inner.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it('META3-R22 NAV-R12 Escape on an open language list closes only the list: Settings tab stays, then Escape leaves', () => {
    const { bridge, root, startScene } = setup();
    bridge.open('settings');
    const picker = createLangPicker({ id: 'lp', qa: 'lp', label: 'Language', options: [{ id: 'en', endonym: 'English' }, { id: 'vi', endonym: 'Tiếng Việt' }], value: 'en', onChange: vi.fn(), onTap: () => {} });
    root.querySelector('[data-qa="ui-settings"]')!.appendChild(picker.el);
    picker.button.click();
    expect(picker.button.getAttribute('aria-expanded')).toBe('true');
    picker.button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(picker.button.getAttribute('aria-expanded')).toBe('false');
    expect(startScene).not.toHaveBeenCalled();
    expect(root.querySelector('[data-qa="ui-settings"]')).not.toBeNull();
    picker.button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(startScene).toHaveBeenCalledWith('Home');
    picker.dispose();
  });

  it('META3-R22 NAV-R12 Escape on an open language list in the Settings overlay closes only the list', () => {
    const { bridge, root } = setup();
    const closed = vi.fn();
    bridge.openSettingsOverlay(closed);
    const picker = createLangPicker({ id: 'lp2', qa: 'lp2', label: 'Language', options: [{ id: 'en', endonym: 'English' }, { id: 'vi', endonym: 'Tiếng Việt' }], value: 'en', onChange: vi.fn(), onTap: () => {} });
    root.querySelector('[data-ui-active]')!.appendChild(picker.el);
    picker.button.click();
    picker.button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(picker.button.getAttribute('aria-expanded')).toBe('false');
    expect(closed).not.toHaveBeenCalled();
    picker.button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(closed).toHaveBeenCalledTimes(1);
    picker.dispose();
  });

  it('NAV-R12 goLoadout(level, true) passes fromResults only when set', () => {
    const { bridge, startScene } = setup();
    bridge.goLoadout(3);
    bridge.goLoadout(3, true);
    expect(startScene.mock.calls).toEqual([['Loadout', { level: 3 }], ['Loadout', { level: 3, fromResults: true }]]);
  });
});
