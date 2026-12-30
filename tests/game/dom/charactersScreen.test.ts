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
import { grantCoins, grantShards, grantSkins } from '../../support/grantCoins';
import { FakeClock } from './fakeClock';
import { readRepoText } from './readText';

const stores = new WeakMap<object, ReturnType<typeof memoryStore>>();
const grant = (session: Parameters<typeof grantCoins>[0]): void => grantCoins(session, stores.get(session)!);

function mountChars(extra: Partial<UiBridge> = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const store = memoryStore();
  const session = createSession({ balance, store, newSeed: () => 1, today: () => 20_000, now: () => 0 });
  stores.set(session, store);
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), stop: vi.fn(), buzz: vi.fn() };
  const goHome = vi.fn();
  const clock = new FakeClock();
  const bridge: UiBridge = {
    session, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goMarble: vi.fn(), goHome,
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(),
    pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
    balance,
    ...extra,
  };
  const cleanup = charactersScreen(root, { bridge, clock }) || (() => {});
  return { root, session, synth, goHome, clock, cleanup, balance };
}

describe('NAV-R7 Characters has no Back', () => {
  it('NAV-R7 NAV-R3 no Back button; the dock is refreshed on mount and again after a buy / preview change', () => {
    const refreshNav = vi.fn();
    const { root, session, cleanup } = mountChars({ refreshNav });
    expect(root.querySelector('[data-qa="chars-back"]')).toBeNull();
    expect(refreshNav).toHaveBeenCalled();
    const before = refreshNav.mock.calls.length;
    grant(session);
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

  it('SKA-R13 moving on to a locked skin drops the rig load of the owned one before it', () => {
    const balance = loadBalance();
    const load = vi.fn();
    const { root, session, clock, cleanup } = mountChars({ balance, metaHero: { setSlot: vi.fn(() => false), play: vi.fn(), isLive: () => true, load } });
    grant(session);
    session.buySkin('ginger');
    const token = (id: string) => root.querySelector<HTMLButtonElement>(`[data-qa="chars-token-${id}"]`)!;
    token('ginger').click();
    clock.advance(1);
    token('pup').click(); // locked: a silhouette, no rig
    clock.advance(balance.skinAnim.load.previewDebounceMs * 2);
    expect(load).not.toHaveBeenCalled();
    token('ginger').click();
    clock.advance(balance.skinAnim.load.previewDebounceMs);
    expect(load.mock.calls).toEqual([['ginger']]);
    cleanup();
    root.remove();
  });

  it('SKA-R13 rapid taps load only the last focused skin, after previewDebounceMs with no further taps', () => {
    const balance = loadBalance();
    const load = vi.fn();
    const setSlot = vi.fn((_slot: { skin: string } | null) => false);
    const { root, session, clock, cleanup } = mountChars({ balance, metaHero: { setSlot, play: vi.fn(), isLive: () => true, load } });
    for (let i = 0; i < 5; i++) grant(session); // META3-R11 only owned skins load a rig: own the three previewed
    for (const id of ['ginger', 'pup']) session.buySkin(id);
    grantSkins(session, stores.get(session)!, 'capy');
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

  it('D4-P3-R1 buy deducts coins, equips, plays skinGet, celebrates without the old confetti', () => {
    const burst = vi.fn(() => () => {});
    setCelebrationFx({ burst });
    const { root, session, synth, clock, cleanup } = mountChars();
    grant(session);
    clock.advance(400);
    expect(session.skinsModel().coins).toBe(1000);

    const heroBefore = root.querySelector('[data-qa^="hero-"]');
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-ginger"]')?.click();
    expect(root.querySelector('[data-qa^="hero-"]')).toBe(heroBefore);

    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    clock.advance(3000); // past the pauses, the build-up and the BOOM
    expect(session.skinsModel()).toMatchObject({ coins: 200, equipped: 'ginger' });
    expect(activeSkin()).toBe('ginger');
    expect(synth.play).toHaveBeenCalledWith('skinGet', 'common');
    expect(synth.play).not.toHaveBeenCalledWith('unlock'); // META3-R52 no double sting
    expect(burst).not.toHaveBeenCalled(); // META3-R40 replaced
    expect(root.querySelector('[data-qa="chars-coins"] .d4-num')?.textContent).toBe('200');
    cleanup();
    root.remove();
    expect(clock.pending()).toBe(0);
  });

  it('D4-P3-R1 need state plays nope, denies hero, leaves coins unchanged; equip works; Back goes Home', () => {
    const { root, session, synth, clock, cleanup } = mountChars();
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-capy"]')?.click();
    expect(root.querySelector('[data-qa="chars-action"]')?.textContent).toContain('Need 600 more'); // ECO-R12 for a pack of shards
    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    expect(synth.play).toHaveBeenCalledWith('nope');
    expect(root.querySelector<HTMLElement>('[data-qa="hero-capy"]')?.dataset.reaction).toBe('denied');
    expect(session.skinsModel().coins).toBe(0);

    grant(session);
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

  it('META3-R7 META3-R30 order: top, stage, identity, footer (action), strip tray; no plate card', () => {
    const { root, cleanup } = mountChars();
    const kids = [...root.querySelector('.d4-chars')!.children].filter(k => k.className.startsWith('d4-chars-'));
    expect(kids.map(k => k.className.split(' ')[0])).toEqual(['d4-chars-top', 'd4-chars-stage', 'd4-chars-identity', 'd4-chars-footer', 'd4-chars-tray']);
    expect(kids[3].contains(q(root, 'chars-action'))).toBe(true);
    expect(root.querySelector('.d4-chars-plate')).toBeNull();
    cleanup(); root.remove();
  });

  it('META3-R10 tiles are avatar-only: no text but the Soon "?"; aria-label kept; state classes', () => {
    const { root, session, cleanup } = mountChars();
    grant(session);
    for (const tile of root.querySelectorAll<HTMLElement>('.d4-tile')) {
      expect(tile.getAttribute('aria-label')).toBeTruthy();
      expect(tile.textContent).toBe(tile.dataset.qa === 'chars-token-soon' ? t('characters.soon') : ''); // META3-R31
    }
    expect(q(root, 'chars-token-capy').classList.contains('is-locked')).toBe(true);
    expect(q(root, 'chars-token-capy').classList.contains('is-tier-rare')).toBe(true); // META3-R33 (locked tile keeps its tier)
    expect(q(root, 'chars-token-ginger').classList.contains('is-tier-rare')).toBe(false);
    expect(q(root, 'chars-token-snake').classList.contains('is-equipped')).toBe(true);
    expect(q(root, 'chars-token-snake').querySelector('.d4-tile-badge svg')).not.toBeNull();
    expect(q(root, 'chars-token-soon').classList.contains('is-soon')).toBe(true);
    cleanup(); root.remove();
  });

  it('META3-R11 a locked preview shows the silhouette, ??? and the buy/need action; an owned skin restores', () => {
    const setSlot = vi.fn((_s: unknown) => false);
    const { root, cleanup } = mountChars({ metaHero: { setSlot, play: vi.fn(), isLive: () => true, load: vi.fn() } });
    expect(q(root, 'chars-silhouette').hidden).toBe(true);
    click(q(root, 'chars-token-capy'));
    expect(q(root, 'chars-name').textContent).toBe(t('characters.unknown'));
    expect(q(root, 'chars-silhouette').hidden).toBe(false);
    expect(q(root, 'chars-stage').classList.contains('is-locked')).toBe(true);
    expect(q(root, 'chars-action').textContent).toContain(t('characters.need', { n: 600 })); // ECO-R12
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
    grant(session); grant(session);
    const buy = vi.spyOn(session, 'buySkin');
    click(q(root, 'chars-token-ginger'));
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
    const { root, cleanup } = mountChars({ balance });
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

  it('META3-R32 / R35 the counter and both arrows are direct children of the tray frame (no band), outside the scrolling grid', () => {
    const { root, cleanup } = mountChars();
    const tray = q(root, 'chars-tray');
    const scroll = q(root, 'chars-scroll');
    expect(scroll.parentElement).toBe(tray);
    expect(scroll.contains(q(root, 'chars-count'))).toBe(false);
    expect(tray.querySelector('.d4-chars-tray-nav')).toBeNull();
    for (const qa of ['chars-count', 'chars-prev', 'chars-next']) expect(q(root, qa).parentElement).toBe(tray);
    expect(scroll.querySelector('.d4-chars-grid')).not.toBeNull();
    cleanup(); root.remove();
  });

  it('META3-R33 every tile carries a tier class from its rarity (default + common green, rare, epic), locked tiles too', () => {
    const { root, session, cleanup } = mountChars();
    const rar = new Map(session.skinsModel().skins.map(s => [s.id, s.rarity]));
    for (const tile of root.querySelectorAll<HTMLElement>('.d4-tile:not(.is-soon)')) {
      const id = tile.dataset.qa!.replace('chars-token-', '');
      const r = rar.get(id as never);
      const want = r === 'rare' || r === 'epic' ? r : 'common';
      expect(tile.classList.contains(`is-tier-${want}`)).toBe(true);
      expect(tile.classList.contains('is-rare')).toBe(false);
    }
    cleanup(); root.remove();
  });

  it('META3-R10 every tile carries a lock glyph (CSS shows it on locked tiles only) and BUY uses the coin chip', () => {
    const { root, session, cleanup } = mountChars();
    grant(session); grant(session);
    expect(q(root, 'chars-token-capy').querySelector('.d4-tile-lock svg')).not.toBeNull();
    click(q(root, 'chars-token-capy'));
    expect(q(root, 'chars-action').querySelector('.d4-chars-buy-coin')).not.toBeNull();
    expect(q(root, 'chars-action').querySelector('svg')).toBeNull();
    cleanup(); root.remove();
  });

  it('META3-R30 the collection is one horizontal strip (no grid columns) and shows owned/total', () => {
    const { root, session, cleanup } = mountChars();
    const tray = q(root, 'chars-tray');
    expect(tray.classList.contains('d4-chars-tray')).toBe(true);
    expect(tray.querySelector('.d4-chars-grid')?.getAttribute('data-cols')).toBeNull();
    expect(tray.querySelector('.d4-chars-grid')?.getAttribute('data-layout')).toBe('strip');
    const m = session.skinsModel();
    expect(q(root, 'chars-count').textContent).toBe(`${m.skins.filter(s => s.owned).length}/${m.skins.length}`);
    cleanup(); root.remove();
  });
});

describe('META3-R28..R31 Characters carousel (trial)', () => {
  afterEach(() => setActiveSkin('snake'));
  const q = (root: HTMLElement, qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)!;
  const click = (el: HTMLElement) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  const ptr = (el: HTMLElement, type: string, x: number, y: number) =>
    el.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }));
  const swipe = (el: HTMLElement, dx: number, dy = 0) => { ptr(el, 'pointerdown', 200, 200); ptr(el, 'pointerup', 200 + dx, 200 + dy); };
  const selected = (root: HTMLElement) => root.querySelector<HTMLElement>('.d4-tile.is-selected')?.dataset.qa;
  const owned = (root: HTMLElement) => [...root.querySelectorAll<HTMLElement>('.d4-tile:not(.is-soon)')];

  it('META3-R28 swiping left / right on the stage selects the next / previous skin; short, vertical or tap moves do nothing', () => {
    const { root, balance, cleanup } = mountChars();
    const min = balance.ui.chars.swipeMinPx;
    expect(min).toBe(40);
    const stage = q(root, 'chars-stage');
    expect(selected(root)).toBe('chars-token-snake');
    swipe(stage, -(min - 1));
    swipe(stage, -min, min + 20); // more vertical than horizontal
    swipe(stage, 0); // a tap
    expect(selected(root)).toBe('chars-token-snake');
    swipe(stage, -min);
    expect(selected(root)).toBe(owned(root)[1].dataset.qa);
    swipe(stage, min);
    expect(selected(root)).toBe('chars-token-snake');
    cleanup(); root.remove();
  });

  it('META3-R28 no wrap-around: first / last skin ignore the swipe, never the "?" tile', () => {
    const { root, cleanup } = mountChars();
    const stage = q(root, 'chars-stage');
    const tiles = owned(root);
    swipe(stage, 80);
    expect(selected(root)).toBe(tiles[0].dataset.qa);
    for (let i = 0; i < tiles.length + 2; i++) swipe(stage, -80);
    expect(selected(root)).toBe(tiles[tiles.length - 1].dataset.qa);
    cleanup(); root.remove();
  });

  // META3-R29 (owner 2026-12-21) arrows page the list
  const stubStrip = (root: HTMLElement, m: { clientWidth: number; scrollWidth: number; scrollLeft: number; col: number }) => {
    const scroller = q(root, 'chars-scroll');
    const scrollTo = vi.fn();
    Object.assign(scroller, { scrollTo });
    for (const k of ['clientWidth', 'scrollWidth', 'scrollLeft'] as const) Object.defineProperty(scroller, k, { value: m[k], writable: true, configurable: true });
    const tiles = owned(root);
    tiles[0].getBoundingClientRect = () => ({ left: 0, width: m.col - 10 }) as DOMRect;
    tiles[2].getBoundingClientRect = () => ({ left: m.col, width: m.col - 10 }) as DOMRect;
    return { scroller, scrollTo };
  };
  const arrowState = (root: HTMLElement) => [q(root, 'chars-prev'), q(root, 'chars-next')].map(b => b.getAttribute('aria-disabled'));

  it('META3-R29 next pages forward by clientWidth minus one column, prev back, clamped; selection is untouched', () => {
    const { root, cleanup } = mountChars();
    const { scroller, scrollTo } = stubStrip(root, { clientWidth: 330, scrollWidth: 1000, scrollLeft: 100, col: 80 });
    const name = q(root, 'chars-name').textContent;
    click(q(root, 'chars-next'));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 100 + 3 * 80, behavior: 'smooth' }); // (330 - 80) / 80 -> 3 whole columns
    click(q(root, 'chars-prev'));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: 'smooth' }); // 100 - 240 clamped to 0
    Object.defineProperty(scroller, 'scrollLeft', { value: 500, writable: true, configurable: true });
    click(q(root, 'chars-prev'));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 260, behavior: 'smooth' });
    Object.defineProperty(scroller, 'scrollLeft', { value: 600, writable: true, configurable: true });
    click(q(root, 'chars-next'));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 670, behavior: 'smooth' }); // clamped to scrollWidth - clientWidth
    expect(selected(root)).toBe('chars-token-snake');
    expect(q(root, 'chars-name').textContent).toBe(name);
    expect(root.querySelectorAll('.d4-tile[aria-pressed="true"]').length).toBe(1);
    cleanup(); root.remove();
  });

  it('META3-R29 arrows are aria-disabled at the strip ends, follow the scroll event, and the listener goes on dispose', () => {
    const { root, cleanup } = mountChars();
    const { scroller } = stubStrip(root, { clientWidth: 300, scrollWidth: 900, scrollLeft: 0, col: 80 });
    const scrolled = (left: number) => { Object.defineProperty(scroller, 'scrollLeft', { value: left, writable: true, configurable: true }); scroller.dispatchEvent(new Event('scroll')); };
    scrolled(0);
    expect(arrowState(root)).toEqual(['true', 'false']);
    scrolled(300);
    expect(arrowState(root)).toEqual(['false', 'false']);
    scrolled(600);
    expect(arrowState(root)).toEqual(['false', 'true']);
    expect(q(root, 'chars-next').classList.contains('is-disabled')).toBe(true);
    const next = q(root, 'chars-next');
    cleanup();
    scrolled(0);
    expect(next.getAttribute('aria-disabled')).toBe('true'); // no longer updated
    root.remove();
  });

  it('SKV-R3 SKV-R6 a locked silhouette only taps; selecting a skin plays no voice', () => {
    const { root, synth, cleanup } = mountChars();
    q(root, 'chars-token-capy').click();
    const hero = root.querySelector<HTMLElement>('[data-qa^="hero-"]')!;
    ptr(hero, 'pointerdown', 200, 200); ptr(hero, 'pointerup', 200, 200);
    expect(synth.play.mock.calls).toEqual([['uiTap'], ['uiTap']]); // select, then the hero tap
    if (typeof cleanup === 'function') cleanup();
    root.remove();
  });

  it('META3-R28 a hero tap pokes on pointerup and does not select; a swipe from the hero selects and never pokes', () => {
    const play = vi.fn();
    const { root, synth, cleanup } = mountChars({ metaHero: { setSlot: vi.fn(() => false), play, isLive: () => true, load: vi.fn() } });
    const hero = root.querySelector<HTMLElement>('[data-qa^="hero-"]')!;
    ptr(hero, 'pointerdown', 200, 200);
    expect(play).not.toHaveBeenCalled();
    ptr(hero, 'pointerup', 200, 200);
    expect(play).toHaveBeenCalledWith('poke');
    expect(synth.play.mock.calls).toEqual([['skinVoice', 'snake', 'uiTap']]); // SKV-R2
    expect(selected(root)).toBe('chars-token-snake');
    play.mockClear();
    ptr(hero, 'pointerdown', 200, 200); ptr(hero, 'pointerup', 90, 205);
    expect(play).not.toHaveBeenCalled();
    expect(selected(root)).toBe(owned(root)[1].dataset.qa);
    cleanup(); root.remove();
  });

  it('META3-R28 tile tap path: slot follows, debounced rig load, strip scrolls, locked slot is null', () => {
    const load = vi.fn();
    const setSlot = vi.fn((_s: unknown) => false);
    const { root, session, clock, balance, cleanup } = mountChars({ metaHero: { setSlot, play: vi.fn(), isLive: () => true, load } });
    const scrollTo = vi.fn();
    (q(root, 'chars-scroll') as unknown as { scrollTo: unknown }).scrollTo = scrollTo;
    grant(session);
    session.buySkin('ginger');
    const order = owned(root).map(t => t.dataset.qa!.replace('chars-token-', ''));
    expect(order[1]).toBe('ginger');
    click(q(root, 'chars-token-ginger'));
    expect(selected(root)).toBe('chars-token-ginger');
    expect(setSlot.mock.calls.at(-1)![0]).toMatchObject({ skin: 'ginger' });
    expect(scrollTo).toHaveBeenCalled();
    clock.advance(balance.skinAnim.load.previewDebounceMs);
    expect(load).toHaveBeenCalledWith('ginger');
    for (let i = 2; i < order.length; i++) click(q(root, `chars-token-${order[i]}`)); // walk on to a locked skin
    expect(owned(root).at(-1)!.classList.contains('is-locked')).toBe(true);
    expect(setSlot.mock.calls.at(-1)![0]).toBeNull();
    cleanup(); root.remove();
  });

  it('META3-R28 the strip centres the selected tile from rect deltas', () => {
    const { root, cleanup } = mountChars();
    const scroller = q(root, 'chars-scroll');
    const scrollTo = vi.fn();
    Object.assign(scroller, { scrollTo, scrollLeft: 30 });
    Object.defineProperty(scroller, 'clientWidth', { value: 300 });
    scroller.getBoundingClientRect = () => ({ left: 10, width: 300 }) as DOMRect;
    q(root, 'chars-token-ginger').getBoundingClientRect = () => ({ left: 250, width: 70 }) as DOMRect;
    click(q(root, 'chars-token-ginger'));
    expect(scrollTo.mock.calls[0][0].left).toBe(250 - 10 + 30 - (300 - 70) / 2); // 125
    cleanup(); root.remove();
  });

  it('META3-R29 arrows live in the tray (not the stage) and carry i18n aria-labels', () => {
    const { root, cleanup } = mountChars();
    const stage = q(root, 'chars-stage');
    expect(stage.contains(q(root, 'chars-prev'))).toBe(false);
    expect(stage.contains(q(root, 'chars-next'))).toBe(false);
    expect(q(root, 'chars-tray').contains(q(root, 'chars-prev'))).toBe(true);
    expect(q(root, 'chars-tray').contains(q(root, 'chars-next'))).toBe(true);
    expect(q(root, 'chars-prev').getAttribute('aria-label')).toBe(t('characters.prev'));
    expect(t('characters.prev')).toBe('Previous character');
    expect(t('characters.next')).toBe('Next character');
    cleanup(); root.remove();
  });

  it('META3-R34 exactly one tile is selected (aria-pressed) and the marker class moves with a selection', () => {
    const { root, cleanup } = mountChars();
    const sel = () => [...root.querySelectorAll<HTMLElement>('.d4-tile.is-selected')];
    expect(sel().length).toBe(1);
    expect(sel()[0].getAttribute('aria-pressed')).toBe('true');
    click(owned(root)[1]);
    expect(sel().length).toBe(1);
    expect(sel()[0].dataset.qa).toBe(owned(root)[1].dataset.qa);
    expect(root.querySelectorAll('.d4-tile[aria-pressed="true"]').length).toBe(1);
    cleanup(); root.remove();
  });

  it('META3-R29 ArrowRight / ArrowLeft select next / prev, ignored while an input has focus and after dispose', () => {
    const { root, cleanup } = mountChars();
    const key = (target: EventTarget, k: string) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
    key(document, 'ArrowRight');
    expect(selected(root)).toBe(owned(root)[1].dataset.qa);
    const input = document.createElement('input');
    document.body.appendChild(input);
    key(input, 'ArrowLeft');
    expect(selected(root)).toBe(owned(root)[1].dataset.qa);
    input.remove();
    key(document, 'ArrowLeft');
    expect(selected(root)).toBe('chars-token-snake');
    const [first, second] = owned(root);
    cleanup();
    key(document, 'ArrowRight');
    expect(first.classList.contains('is-selected')).toBe(true);
    expect(second.classList.contains('is-selected')).toBe(false);
    root.remove();
  });

  it('META3-R36 no trait line under the name; the soon tile says Soon', () => {
    const { root, cleanup } = mountChars();
    expect(root.querySelector('[data-qa="chars-trait"]')).toBeNull();
    expect(root.querySelector('.d4-chars-trait')).toBeNull();
    expect(q(root, 'chars-token-soon').textContent).toBe(t('characters.soon'));
    cleanup(); root.remove();
  });

  describe('META3-R37 double tap equips an owned skin', () => {
    const ownedUnequipped = () => {
      const m = mountChars();
      for (let i = 0; i < 5; i++) grant(m.session);
      m.session.buySkin('ginger');
      m.session.equipSkin('snake');
      return m;
    };
    it('META3-R37 a dblclick on an owned unequipped tile selects and equips it', () => {
      const m = ownedUnequipped();
      q(m.root, 'chars-token-ginger').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      expect(m.session.skinsModel().equipped).toBe('ginger');
      expect(activeSkin()).toBe('ginger');
      expect(q(m.root, 'chars-token-ginger').classList.contains('is-equipped')).toBe(true);
      m.cleanup(); m.root.remove();
    });
    it('META3-R37 two quick taps equip; one tap only selects', () => {
      const m = ownedUnequipped();
      const tile = q(m.root, 'chars-token-ginger');
      click(tile);
      expect(m.session.skinsModel().equipped).toBe('snake');
      expect(q(m.root, 'chars-action').textContent).toBe(t('characters.equip'));
      m.clock.advance(m.balance.ui.doubleTap.windowMs - 1);
      click(tile);
      expect(m.session.skinsModel().equipped).toBe('ginger');
      expect(activeSkin()).toBe('ginger');
      expect(q(m.root, 'chars-action').classList.contains('is-equipped-badge')).toBe(true);
      m.cleanup(); m.root.remove();
    });
    it('META3-R37 taps further apart than the window do not equip; dblclick does', () => {
      const m = ownedUnequipped();
      const tile = q(m.root, 'chars-token-ginger');
      click(tile);
      m.clock.advance(m.balance.ui.doubleTap.windowMs + 1);
      click(tile);
      expect(m.session.skinsModel().equipped).toBe('snake');
      tile.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      expect(m.session.skinsModel().equipped).toBe('ginger');
      m.cleanup(); m.root.remove();
    });
    it('META3-R37 a double tap on a locked skin only selects: no purchase, no equip', () => {
      const m = mountChars();
      for (let i = 0; i < 5; i++) grant(m.session);
      const coins = m.session.skinsModel().coins;
      const tile = q(m.root, 'chars-token-capy');
      click(tile); click(tile);
      tile.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      expect(m.session.skinsModel().equipped).toBe('snake');
      expect(m.session.skinsModel().coins).toBe(coins);
      expect(tile.classList.contains('is-selected')).toBe(true);
      m.cleanup(); m.root.remove();
    });
  });

  it('META3-R38 the slot asks for a canvas pedestal with the halo tint; Home-style slots have none', () => {
    const setSlot = vi.fn((_s: { readPedestalTint?: () => number | null } | null) => false);
    const { root, cleanup } = mountChars({ metaHero: { setSlot, play: vi.fn(), isLive: () => true } });
    const slot = setSlot.mock.calls.find(c => c[0])![0]!;
    expect(typeof slot.readPedestalTint?.()).toBe('number');
    cleanup(); root.remove();
  });

  it('META3-R38 CSS: the DOM pedestal hides under a live rig; otherwise the portrait paints above it', async () => {
    const css = await readRepoText('src/game/dom/styles/screens.css');
    expect(css).toMatch(/#ui-root\.d4-live-any-hero \.d4-chars \.d4-chars-hero-wrap::after \{ display: none; \}/);
    expect(css).toMatch(/\.d4-chars \.d4-chars-hero-wrap \.d4-hero \{[^}]*z-index: 1;/); // above the z-index: -1 pedestal
    expect(css).toMatch(/\.d4-chars-hero-wrap::after \{[^}]*z-index: -1;/);
    expect(css).toContain('var(--ped-overlap, 0%)');
  });

  it('META3-R38 the DOM pedestal overlap is computed from balance', () => {
    const balance = loadBalance();
    balance.ui.snakeRig.metaPedestalOverlapFrac = 0.2;
    const { root, cleanup } = mountChars({ balance });
    expect(root.querySelector<HTMLElement>('.d4-chars-hero-wrap')!.style.getPropertyValue('--ped-overlap')).toBe('20%');
    cleanup(); root.remove();
  });

  it('META3-R31 the locked CTA is the dark-teal need button with the coin image', () => {
    const { root, cleanup } = mountChars();
    click(q(root, 'chars-token-capy'));
    const a = q(root, 'chars-action');
    expect(a.classList.contains('is-need')).toBe(true);
    expect(a.querySelector('.d4-chars-buy-coin')).not.toBeNull();
    expect(a.querySelector('svg')).toBeNull();
    expect(a.getAttribute('aria-disabled')).toBe('true');
    cleanup(); root.remove();
  });
});

describe('ECO-R27 a pack of shards, plain', () => {
  afterEach(() => setActiveSkin('snake'));
  const q = (root: HTMLElement, qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)!;
  it('ECO-R12 R27 the button buys the pack: "have / need" follows, no reveal, then "Back tomorrow" buys nothing', () => {
    const { root, session, synth, cleanup } = mountChars();
    grant(session); grant(session);
    q(root, 'chars-token-capy').click();
    expect(q(root, 'chars-shards').textContent).toBe('0 / 80');
    expect(q(root, 'chars-action').textContent).toContain(t('characters.buy', { n: 600 }));
    q(root, 'chars-action').click();
    expect(session.save()).toMatchObject({ coins: 1400, shards: { capy: 10 }, equippedSkin: 'snake' });
    expect([q(root, 'chars-shards').textContent, q(root, 'chars-coins').querySelector('.d4-num')]).toEqual(['10 / 80', expect.anything()]);
    expect(root.querySelector('[data-qa="marble-reveal"]')).toBeNull();
    const button = q(root, 'chars-action');
    expect([button.textContent, button.getAttribute('aria-disabled')]).toEqual([t('characters.tomorrow'), 'true']);
    synth.play.mockClear();
    button.click();
    expect(session.save().coins).toBe(1400);
    expect(synth.play).not.toHaveBeenCalled();
    cleanup(); root.remove();
  });
  it('ECO-R26 a Common has no shards, and neither has an owned skin', () => {
    const { root, cleanup } = mountChars();
    for (const id of ['pup', 'snake']) {
      q(root, `chars-token-${id}`).click();
      expect(q(root, 'chars-shards').hidden, id).toBe(true);
    }
    cleanup(); root.remove();
  });
});

describe('META3-R41 ECO-R28 buying a skin opens the shared reveal', () => {
  afterEach(() => setActiveSkin('snake'));
  const q = (root: HTMLElement, qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const buy = (id: string, opts: { reduced?: boolean; extra?: Partial<UiBridge> } = {}) => {
    const m = mountChars(opts.extra);
    if (opts.reduced) m.root.classList.add('reduced-motion');
    for (let i = 0; i < 5; i++) grant(m.session);
    if (id === 'capy') grantShards(m.session, stores.get(m.session)!, id, 70); // ECO-R28 the last pack completes it
    q(m.root, `chars-token-${id}`)!.click();
    q(m.root, 'chars-action')!.click();
    return m;
  };
  const plays = (m: ReturnType<typeof buy>, cue: string) => m.synth.play.mock.calls.filter(c => c[0] === cue).length;

  it.each([['ginger', 'common'], ['capy', 'rare']])('buying %s opens the reveal (%s) on a silhouette, then its name and the equipped button; a tap closes it', (id, tier) => {
    const setNavBusy = vi.fn();
    const m = buy(id, { extra: { setNavBusy } });
    expect(q(m.root, 'marble-reveal')).not.toBeNull();
    expect(q(m.root, 'marble-reveal-egg-btn')).toBeNull();
    m.clock.advance(m.balance.ui.skinReveal.introPauseMs); // META3-R46 the dim alone first
    expect(m.root.querySelector('.mm-reveal-hero.is-silhouette')).not.toBeNull();
    expect(m.session.skinsModel().equipped).toBe(id); // saved before the animation
    expect(plays(m, 'eggBoom')).toBe(0);
    m.clock.advance(m.balance.ui.skinReveal.shakePauseMs);
    expect(plays(m, 'skinShake')).toBe(1); // SKV-R15
    m.clock.advance(m.balance.ui.skinReveal.buildUpMs);
    expect(m.synth.stop).toHaveBeenCalledWith('skinShake');
    expect(plays(m, 'eggBoom')).toBe(1);
    expect(setNavBusy).toHaveBeenLastCalledWith(true);
    expect(q(m.root, 'chars-scroll')!.closest<HTMLElement>('.d4-chars-tray')!.inert).toBe(true);
    m.clock.advance(m.balance.ui.skinReveal.boomPauseMs + m.balance.ui.skinReveal.namePauseMs + m.balance.ui.skinReveal.buttonPauseMs);
    expect(plays(m, 'skinGet')).toBe(1);
    expect(q(m.root, 'marble-reveal-name')!.textContent).toBe(t(`skin.${id}.name`));
    expect(q(m.root, 'marble-reveal')!.classList.contains(`is-tier-${tier}`)).toBe(true);
    expect(q(m.root, 'marble-reveal-equip')!.textContent).toBe(t('marble.reveal.equipped'));
    q(m.root, 'marble-reveal')!.click();
    m.clock.advance(m.balance.ui.marble.closeFadeMs);
    expect(q(m.root, 'marble-reveal')).toBeNull();
    expect(setNavBusy).toHaveBeenLastCalledWith(false);
    expect(m.root.querySelector<HTMLElement>('.d4-chars-tray')!.inert).toBe(false);
    m.cleanup(); m.root.remove();
  });

  it('arrow keys do not change the selection under the reveal', () => {
    const m = buy('ginger');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(q(m.root, 'chars-token-ginger')!.getAttribute('aria-pressed')).toBe('true');
    m.cleanup(); m.root.remove();
  });

  it('Reduce Motion shows the final state with no VFX', () => {
    const m = buy('ginger', { reduced: true });
    expect(m.root.querySelector('[data-qa^="marble-fx"]')).toBeNull();
    expect(q(m.root, 'marble-reveal-continue')!.classList.contains('is-in')).toBe(true);
    m.cleanup(); m.root.remove();
    expect(m.clock.pending()).toBe(0);
  });

  it('disposing mid-reveal cleans up', () => {
    const setNavBusy = vi.fn();
    const m = buy('capy', { extra: { setNavBusy } });
    m.clock.advance(100);
    m.cleanup();
    expect(m.root.querySelector('[data-qa="marble-reveal"]')).toBeNull();
    expect(setNavBusy).toHaveBeenLastCalledWith(false);
    expect(m.clock.pending()).toBe(0);
    m.root.remove();
  });
});
