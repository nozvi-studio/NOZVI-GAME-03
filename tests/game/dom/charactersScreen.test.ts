// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { activeSkin, setActiveSkin } from '../../../src/game/art/skins';
import { setCelebrationFx } from '../../../src/game/dom/confetti';
import { charactersScreen } from '../../../src/game/dom/screens/charactersScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

function mountChars(debug = false, extra: Partial<UiBridge> = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const goHome = vi.fn();
  const clock = new FakeClock();
  const bridge: UiBridge = {
    session, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goMarble: vi.fn(), goHome,
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(),
    pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
    ...extra,
  };
  const cleanup = charactersScreen(root, { bridge, debug, clock }) || (() => {});
  return { root, session, synth, goHome, clock, cleanup, balance };
}

describe('NAV-R7 Characters has no Back', () => {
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
});

describe('D4-P3-R1 Characters DOM screen', () => {
  afterEach(() => {
    setActiveSkin('snake');
    setCelebrationFx(null);
  });

  it('SKA-R13 rapid taps load only the last focused skin, after previewDebounceMs with no further taps', () => {
    const balance = loadBalance();
    const load = vi.fn();
    const setSlot = vi.fn((_slot: { skin: string } | null) => false);
    const { root, session, clock, cleanup } = mountChars(false, { balance, metaHero: { setSlot, play: vi.fn(), isLive: () => true, load } });
    for (let i = 0; i < 5; i++) session.debugAddCoins(); // META3-R11 only owned skins load a rig: own the three previewed
    for (const id of ['ginger', 'pup', 'capy']) session.buySkin(id);
    const wait = balance.skinAnim.load.previewDebounceMs;
    for (const id of ['ginger', 'pup', 'capy']) {
      root.querySelector<HTMLButtonElement>(`[data-qa="chars-token-${id}"]`)!.click();
      clock.advance(wait - 1);
    }
    expect(load).not.toHaveBeenCalled();
    expect(setSlot.mock.calls.at(-1)![0]).toMatchObject({ skin: 'capy' });   // the slot follows at once (static head until rigReady)
    clock.advance(1);
    expect(load.mock.calls).toEqual([['capy']]);
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });

  it('D4-P3-R1 renders header, stage hero, identity, tiles and equipped action', () => {
    const { root, clock, cleanup } = mountChars();
    expect(root.querySelector('[data-qa="chars-title"]')?.textContent).toBe('CHARACTERS');
    expect(root.querySelector('[data-qa="chars-name"]')?.textContent).toBe('Snake'); // RENAME-R3
    expect(root.querySelector('[data-qa="chars-action"]')?.textContent).toContain('Equipped');
    expect(root.querySelector<HTMLButtonElement>('[data-qa="chars-token-soon"]')?.disabled).toBe(true);
    for (const btn of root.querySelectorAll('button')) {
      expect(btn.dataset.qa).toBeTruthy();
    }
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });

  it('D4-P3-R1 buy deducts coins, equips, plays unlock, celebrates and bursts confetti', () => {
    const burst = vi.fn(() => () => {});
    setCelebrationFx({ burst });
    const { root, session, synth, clock, cleanup } = mountChars(true);
    root.querySelector<HTMLButtonElement>('[data-qa="chars-debug-coins"]')?.click();
    clock.advance(400);
    expect(session.skinsModel().coins).toBe(500);

    const heroBefore = root.querySelector('[data-qa^="hero-"]');
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-ginger"]')?.click();
    expect(root.querySelector('[data-qa^="hero-"]')).toBe(heroBefore);

    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    clock.advance(400);
    expect(session.skinsModel()).toMatchObject({ coins: 200, equipped: 'ginger' });
    expect(activeSkin()).toBe('ginger');
    expect(synth.play).toHaveBeenCalledWith('unlock');
    expect(burst).toHaveBeenCalledTimes(1);
    expect(root.querySelector('[data-qa="chars-coins"] .d4-num')?.textContent).toBe('200');
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });

  it('D4-P3-R1 need state plays nope, denies hero, leaves coins unchanged; equip works; Back goes Home', () => {
    const { root, session, synth, clock, cleanup } = mountChars();
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-capy"]')?.click();
    expect(root.querySelector('[data-qa="chars-action"]')?.textContent).toContain('Need 800 more');
    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    expect(synth.play).toHaveBeenCalledWith('nope');
    expect(root.querySelector<HTMLElement>('[data-qa="hero-capy"]')?.dataset.reaction).toBe('denied');
    expect(session.skinsModel().coins).toBe(0);

    session.debugAddCoins();
    session.buySkin('pup');
    session.equipSkin('snake');
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-pup"]')?.click();
    expect(root.querySelector('[data-qa="chars-action"]')?.textContent).toContain('EQUIP');
    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    expect(session.skinsModel().equipped).toBe('pup');
    expect(activeSkin()).toBe('pup');

    expect(root.querySelector('[data-qa="chars-back"]')).toBeNull(); // NAV-R7
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });
});

describe('META3 Skins tab', () => {
  afterEach(() => setActiveSkin('snake'));
  const q = (root: HTMLElement, qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)!;
  const click = (el: HTMLElement) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

  it('META3-R7 order: top, stage, identity, footer (action), tray', () => {
    const { root, cleanup } = mountChars();
    const kids = [...root.querySelector('.d4-chars')!.children].filter(k => k.className.startsWith('d4-chars-'));
    expect(kids.map(k => k.className.split(' ')[0])).toEqual(['d4-chars-top', 'd4-chars-stage', 'd4-chars-identity', 'd4-chars-footer', 'd4-chars-tray']);
    expect(kids[3].contains(q(root, 'chars-action'))).toBe(true);
    cleanup(); root.remove();
  });

  it('META3-R10 tiles are avatar-only: no text but the Soon "?"; aria-label kept; state classes', () => {
    const { root, session, cleanup } = mountChars();
    session.debugAddCoins();
    for (const tile of root.querySelectorAll<HTMLElement>('.d4-tile')) {
      expect(tile.getAttribute('aria-label')).toBeTruthy();
      expect(tile.textContent).toBe(tile.dataset.qa === 'chars-token-soon' ? '?' : '');
    }
    expect(q(root, 'chars-token-capy').classList.contains('is-locked')).toBe(true);
    expect(q(root, 'chars-token-capy').classList.contains('is-rare')).toBe(true);
    expect(q(root, 'chars-token-ginger').classList.contains('is-rare')).toBe(false);
    expect(q(root, 'chars-token-snake').classList.contains('is-equipped')).toBe(true);
    expect(q(root, 'chars-token-snake').querySelector('.d4-tile-badge svg')).not.toBeNull();
    expect(q(root, 'chars-token-soon').classList.contains('is-soon')).toBe(true);
    cleanup(); root.remove();
  });

  it('META3-R11 a locked preview shows the silhouette, ??? and the buy/need action; an owned skin restores', () => {
    const setSlot = vi.fn((_s: unknown) => false);
    const { root, cleanup } = mountChars(false, { metaHero: { setSlot, play: vi.fn(), isLive: () => true, load: vi.fn() } });
    expect(q(root, 'chars-silhouette').hidden).toBe(true);
    click(q(root, 'chars-token-capy'));
    expect(q(root, 'chars-name').textContent).toBe(t('characters.unknown'));
    expect(q(root, 'chars-silhouette').hidden).toBe(false);
    expect(q(root, 'chars-stage').classList.contains('is-locked')).toBe(true);
    expect(q(root, 'chars-action').textContent).toContain(t('characters.need', { n: 800 }));
    expect(root.querySelector('.d4-chars-perk')).toBeNull();
    expect(setSlot.mock.calls.at(-1)![0]).toBeNull();
    click(q(root, 'chars-token-snake'));
    expect(q(root, 'chars-silhouette').hidden).toBe(true);
    expect(q(root, 'chars-name').textContent).toBe('Snake');
    expect(setSlot.mock.calls.at(-1)![0]).toMatchObject({ skin: 'snake' });
    cleanup(); root.remove();
  });

  it('META3-R11 a rich player sees BUY on a locked skin and one click buys once', () => {
    const { root, session, cleanup } = mountChars();
    session.debugAddCoins(); session.debugAddCoins();
    const buy = vi.spyOn(session, 'buySkin');
    click(q(root, 'chars-token-capy'));
    expect(q(root, 'chars-action').textContent).toContain(t('characters.buy', { n: 800 }));
    click(q(root, 'chars-action'));
    expect(buy).toHaveBeenCalledTimes(1);
    cleanup(); root.remove();
  });

  it('META3-R26 default skin has no rarity chip; a common skin shows it', () => {
    const { root, cleanup } = mountChars();
    const chip = q(root, 'chars-rarity');
    const seen = new Map<string, boolean>();
    for (const tl of root.querySelectorAll<HTMLElement>('.d4-tile:not(.is-soon)')) {
      click(tl);
      seen.set(chip.textContent ?? "", !!chip.hidden);
    }
    expect(seen.get(t('rarity.default'))).toBe(true);
    expect(seen.get(t('rarity.common'))).toBe(false);
    cleanup(); root.remove();
  });

  it('META3-R27 the pedestal gap is computed from balance metaFeetFrac, not a literal', () => {
    const balance = loadBalance();
    balance.ui.snakeRig.metaFeetFrac = 0.8;
    const { root, cleanup } = mountChars(false, { balance });
    const wrap = root.querySelector<HTMLElement>('.d4-chars-hero-wrap')!;
    expect(parseFloat(wrap.style.getPropertyValue('--ped-feet-gap'))).toBeCloseTo(20, 5);
    expect(wrap.style.getPropertyValue('--ped-feet-gap')).toMatch(/%$/);
    cleanup(); root.remove();
  });

  it('META3-R8 the equipped skin shows a recessed badge that does nothing', () => {
    const { root, session, synth, cleanup } = mountChars();
    const equip = vi.spyOn(session, 'equipSkin');
    const btn = q(root, 'chars-action');
    expect(btn.classList.contains('is-equipped-badge')).toBe(true);
    expect(btn.getAttribute('aria-disabled')).toBe('true');
    click(btn);
    expect(equip).not.toHaveBeenCalled();
    expect(synth.play).not.toHaveBeenCalled();
    cleanup(); root.remove();
  });

  it('META3-R9 the owned/total counter sits in the fixed tray header, outside the scrolling grid', () => {
    const { root, cleanup } = mountChars();
    const tray = q(root, 'chars-tray');
    const scroll = q(root, 'chars-scroll');
    expect(scroll.parentElement).toBe(tray);
    expect(scroll.contains(q(root, 'chars-count'))).toBe(false);
    expect(tray.querySelector('.d4-chars-tray-head')?.contains(q(root, 'chars-count'))).toBe(true);
    expect(scroll.querySelector('.d4-chars-grid')).not.toBeNull();
    cleanup(); root.remove();
  });

  it('META3-R10 every tile carries a lock glyph (CSS shows it on locked tiles only) and BUY uses the coin chip', () => {
    const { root, session, cleanup } = mountChars();
    session.debugAddCoins(); session.debugAddCoins();
    expect(q(root, 'chars-token-capy').querySelector('.d4-tile-lock svg')).not.toBeNull();
    click(q(root, 'chars-token-capy'));
    expect(q(root, 'chars-action').querySelector('.d4-chars-buy-coin')).not.toBeNull();
    expect(q(root, 'chars-action').querySelector('svg')).toBeNull();
    cleanup(); root.remove();
  });

  it('META3-R9 the tray scrolls a 4-column grid and shows owned/total', () => {
    const { root, session, cleanup } = mountChars();
    const tray = q(root, 'chars-tray');
    expect(tray.classList.contains('d4-chars-tray')).toBe(true);
    expect(tray.querySelector('.d4-chars-grid')?.getAttribute('data-cols')).toBe('4');
    const m = session.skinsModel();
    expect(q(root, 'chars-count').textContent).toBe(`${m.skins.filter(s => s.owned).length}/${m.skins.length}`);
    cleanup(); root.remove();
  });
});
