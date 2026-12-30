// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, memoryStore, save, SAVE_KEY, type KeyValueStore, type SaveDataV2 } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { activeSkin, setActiveSkin } from '../../../src/game/art/skins';
import { createUiBridge } from '../../../src/game/dom/bridge';
import { homeScreen } from '../../../src/game/dom/screens/homeScreen';
import type { LoopHooks, MetaHeroPort, PhaserPort } from '../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../src/game/dom/uiHost';
import { marbleAsset } from '../../../src/game/marble/marbleAssets';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';
import { readRepoText } from './readText';

const TODAY = 20_000;
const saved = (store: KeyValueStore): SaveDataV2 => JSON.parse(store.get(SAVE_KEY)!).data;
const BALANCE = loadBalance(), M = BALANCE.ui.marble;
const OFF = { settings: { ...defaultSave().settings, dailyGift: false } };
const ROUND_DONE = { giftStep: 0, giftDay: TODAY };
const hooks = (): LoopHooks => ({ sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() });

function setup(patch: Partial<SaveDataV2> = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const store = memoryStore(), date = { day: TODAY }, clock = new FakeClock();
  save(store, { ...defaultSave(), giftDay: TODAY - 1, ...patch });
  const session = createSession({ balance: BALANCE, store, newSeed: () => 1, today: () => date.day, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const host = createUiHost(root, hooks());
  const metaHero: MetaHeroPort = { setSlot: vi.fn(() => false), play: vi.fn(), isLive: () => false, setContext: vi.fn() };
  const metaLogo = { setSlot: vi.fn(), tap: vi.fn() };
  const startScene = vi.fn((key: string) => { if (key === 'Home') bridge.open('home'); });
  const port: PhaserPort = { prepareRun: d => d(), startScene, metaHero, metaLogo };
  const screens = { home: homeScreen, results: (el: HTMLElement) => { el.innerHTML = '<p>results</p>'; } };
  const bridge = createUiBridge({ host, root, session, balance: BALANCE, synth, t, port, screens, clock });
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const tap = (qa: string) => q(qa)!.click();
  const key = (name: string, extra: KeyboardEventInit = {}) =>
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...extra }));
  /** The egg lands and takes its taps; then its prize stands. */
  const openEgg = (stands = () => !!q('marble-reveal-continue')?.classList.contains('is-in')) => {
    clock.advance(M.landEggDelayMs + M.landEggMs);
    for (let i = 0; i < M.eggTaps && q('marble-reveal-egg-btn'); i++) {
      tap('marble-reveal-egg-btn');
      clock.advance(M.eggTapShakeMs);
    }
    for (let ms = 0; ms < 6000 && !stands(); ms += 50) clock.advance(50);
  };
  /** A tap anywhere closes the prize. */
  const closeReveal = () => {
    if (q('marble-reveal-egg-btn')) openEgg();
    q('marble-reveal')?.click();
    clock.advance(M.prizeAutoCloseMs + M.prizeFadeMs + M.closeFadeMs);
  };
  const cues = () => synth.play.mock.calls.map(c => c[0]);
  return { root, store, session, date, clock, bridge, host, startScene, metaHero, metaLogo, synth, q, tap, key, openEgg, closeReveal, cues };
}
const dockShown = (s: ReturnType<typeof setup>) => !s.q('nav-layer')!.hidden;

afterEach(() => { document.body.innerHTML = ''; setActiveSkin('snake'); });

describe('ECO-R31 the gift icon on Home', () => {
  it('ECO-R31 shows the calendar with the count and a dot; nothing opens by itself', () => {
    const s = setup({ giftStep: 3 });
    s.bridge.open('home');
    const icon = s.q('home-gift')!;
    expect(icon.tagName).toBe('BUTTON');
    expect(icon.getAttribute('aria-label')).toBe('Daily gift, 3 of 7. Finish one run to get the gift of today.');
    expect(s.q('home-gift-count')!.textContent).toBe('3 / 7');
    expect(s.q('home-gift-dot')).not.toBeNull();
    expect(icon.querySelector('img')!.getAttribute('src')).toBe('/ui/nav/gift-daily.webp');
    expect(s.q('gift-card')).toBeNull();
  });
  it('ECO-R31 no dot once the gift of today came; the next day it is back when the app is in front again', () => {
    const s = setup({ giftStep: 4, giftDay: TODAY });
    s.bridge.open('home');
    expect(s.q('home-gift-dot')).toBeNull();
    expect(s.q('home-gift')!.getAttribute('aria-label')).toBe('Daily gift, 4 of 7');
    s.date.day++;
    s.bridge.refreshDays!();
    expect(s.q('home-gift-dot')).not.toBeNull();
  });
  it('ECO-R18 with the switch off there is no icon', () => {
    const s = setup({ giftStep: 3, ...OFF });
    s.bridge.open('home');
    expect(s.q('home-gift')!.hidden).toBe(true);
    s.startScene.mockClear();
    s.bridge.goHome('gift');
    expect(s.q('gift-card')).toBeNull();
  });
  it('ECO-R18, R17 with the switch off an earned egg can still be opened, then the icon is gone', () => {
    const s = setup({ giftStep: 3, giftEggs: 1, ...OFF });
    s.bridge.open('home');
    expect(s.q('home-gift')!.querySelector('img')!.getAttribute('src')).toBe(marbleAsset('eggCommonWhole'));
    expect([s.q('home-gift-dot'), s.q('home-gift-count')]).toEqual([null, null]);
    s.tap('home-gift');
    expect(s.root.querySelectorAll('.d4-gift-day')).toHaveLength(1);
    s.tap('gift-open');
    s.closeReveal();
    expect(s.q('home-gift')!.hidden).toBe(true);
    expect(s.session.save()).toMatchObject({ giftStep: 3, giftEggs: 0 });
  });
});

describe('ECO-R31 the gift card', () => {
  it('ECO-R31 is a dialog: focus inside, the rest inert, the dock away; Escape gives everything back', () => {
    const s = setup({ giftStep: 3 });
    s.bridge.open('home');
    s.tap('home-gift');
    const card = s.q('gift-card')!;
    expect([card.getAttribute('role'), card.getAttribute('aria-modal')]).toEqual(['dialog', 'true']);
    expect(document.activeElement).toBe(s.q('gift-play'));
    expect(s.q('home-gift')!.closest<HTMLElement>('section')!.inert).toBe(true);
    expect(dockShown(s)).toBe(false);
    s.key('Tab');
    expect(document.activeElement).toBe(s.q('gift-close'));
    s.key('Tab');
    expect(document.activeElement).toBe(s.q('gift-play'));
    s.key('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(s.q('gift-close'));
    s.key('Escape');
    expect(s.q('gift-card')).toBeNull();
    expect(document.activeElement).toBe(s.q('home-gift'));
    expect(dockShown(s)).toBe(true);
    expect(s.startScene).not.toHaveBeenCalled();
  });
  it('ECO-R31 the close button and a tap beside the card close it, a tap on the card does not', () => {
    const s = setup();
    s.bridge.open('home');
    s.tap('home-gift');
    s.tap('gift-note');
    expect(s.q('gift-card')).not.toBeNull();
    s.tap('gift-close');
    expect(s.q('gift-card')).toBeNull();
    s.tap('home-gift');
    s.q('gift-card')!.parentElement!.click();
    expect(s.q('gift-card')).toBeNull();
  });
  it('ECO-R14 has seven days with the ticks of this round', () => {
    const s = setup({ giftStep: 3 });
    s.bridge.open('home');
    s.tap('home-gift');
    const states = [...s.root.querySelectorAll('.d4-gift-day')].map(n => /is-(done|today|wait|later)/.exec(n.className)![1]);
    expect(states).toEqual(['done', 'done', 'done', 'today', 'later', 'later', 'later']);
    expect(s.q('gift-day-1')!.textContent).toContain('Received');
    expect(s.q('gift-day-4')!.textContent).toContain('15 marbles');
    expect(s.q('gift-day-7')!.querySelector('img')!.alt).toBe('Gift egg');
  });
  it('ECO-R31 PLAY A RUN starts the run of the dock and its sound', () => {
    const s = setup({ giftStep: 3, unlockedCheckpoints: [4, 6] });
    s.bridge.open('home');
    s.tap('nav-centre');
    s.clock.advance(5000);
    const run = s.startScene.mock.calls.at(-1);
    const again = setup({ giftStep: 3, unlockedCheckpoints: [4, 6] });
    again.bridge.open('home');
    again.tap('home-gift');
    again.tap('gift-play');
    again.tap('gift-play');
    again.clock.advance(5000);
    expect(run![0]).toBe('Game');
    expect(again.startScene.mock.calls).toEqual([run]);
    expect(again.cues()).toContain('uiGo');
  });
  it('ECO-R31 after the gift of today there is nothing to press', () => {
    const s = setup({ giftStep: 4, giftDay: TODAY });
    s.bridge.open('home');
    s.tap('home-gift');
    expect(s.q('gift-back')!.textContent).toBe('Back tomorrow');
    expect([s.q('gift-play'), s.q('gift-open')]).toEqual([null, null]);
    expect(document.activeElement).toBe(s.q('gift-close'));
  });
  it('ECO-R20 a date that changed under the open card shows when it closes', () => {
    const s = setup({ giftStep: 4, giftDay: TODAY });
    s.bridge.open('home');
    s.tap('home-gift');
    s.date.day++;
    s.bridge.refreshDays!();
    expect(s.q('gift-card')).not.toBeNull();
    s.tap('gift-close');
    expect(s.q('home-gift-dot')).not.toBeNull();
  });
});

describe('ECO-R17 the egg on Home', () => {
  it('ECO-R17 a double tap opens one egg, saved before it is shown', () => {
    const s = setup({ ...ROUND_DONE, giftEggs: 1 });
    s.bridge.open('home');
    s.tap('home-gift');
    const open = s.q('gift-open')!;
    open.click();
    open.click();
    expect(s.root.querySelectorAll('[data-qa="marble-reveal"]')).toHaveLength(1);
    const stored = saved(s.store);
    expect(stored.giftEggs).toBe(0);
    expect(stored.ownedSkins).toHaveLength(2);
    expect(s.q('gift-card')).toBeNull();
    expect(dockShown(s)).toBe(false);
    s.closeReveal();
    expect(s.q('marble-reveal')).toBeNull();
    expect(s.q('home-gift-count')!.textContent).toBe('7 / 7');
    expect(s.q('home-gift-dot')).toBeNull();
    expect(dockShown(s)).toBe(true);
    expect(s.q('gift-card')).toBeNull();
  });
  it('ECO-R17 several eggs open one after the other; leaving in the middle keeps the rest', () => {
    const s = setup({ ...ROUND_DONE, giftEggs: 3 });
    s.bridge.open('home');
    s.tap('home-gift');
    expect(s.q('gift-egg-count')!.textContent).toBe('×3');
    s.tap('gift-open');
    expect(s.q('marble-reveal-count')!.textContent).toBe('1 / 3');
    expect(saved(s.store).giftEggs).toBe(2);
    s.closeReveal();
    expect(s.q('marble-reveal-count')!.textContent).toBe('2 / 3');
    expect(saved(s.store)).toMatchObject({ giftEggs: 1 });
    s.bridge.open('results'); // away while the second one is up
    expect(s.metaHero.setContext).toHaveBeenLastCalledWith('menu');
    expect(saved(s.store).giftEggs).toBe(1);
    s.bridge.open('home');
    expect(s.q('home-gift-dot')).not.toBeNull();
    expect(s.q('marble-reveal')).toBeNull();
  });
  it('MM-R55 the egg waits for its taps; Enter on the prize never starts a run', () => {
    const s = setup({ ...ROUND_DONE, giftEggs: 1 });
    s.bridge.open('home');
    s.tap('home-gift');
    s.tap('gift-open');
    s.clock.advance(M.landEggDelayMs + M.landEggMs + 100);
    for (let i = 0; i < M.eggTaps; i++) {
      s.tap('marble-reveal-egg-btn');
      s.clock.advance(M.eggTapShakeMs + 50);
    }
    s.clock.advance(6000);
    expect(s.cues()).toEqual(expect.arrayContaining(['eggTap1', 'eggTap2', 'eggTap3', 'eggBoom', 'skinGet']));
    s.q('marble-reveal')!.focus();
    s.key('Enter');
    s.clock.advance(5000);
    expect(s.q('marble-reveal')).toBeNull();
    expect(s.startScene).not.toHaveBeenCalled();
  });
  it('ECO-R17 EQUIP dresses the hero of Home; hero and logo get their places back', () => {
    const s = setup({ ...ROUND_DONE, giftEggs: 1 });
    s.bridge.open('home');
    s.tap('home-gift');
    s.metaLogo.setSlot.mockClear();
    s.tap('gift-open');
    expect(s.metaLogo.setSlot.mock.calls).toEqual([[null]]);
    s.openEgg();
    s.tap('marble-reveal-equip');
    const skin = s.session.save().ownedSkins.at(-1)!;
    expect([s.session.save().equippedSkin, activeSkin()]).toEqual([skin, skin]);
    s.closeReveal();
    expect(s.metaHero.setSlot).toHaveBeenLastCalledWith(expect.objectContaining({ skin }));
    expect(s.metaLogo.setSlot.mock.lastCall![0]).not.toBeNull();
    expect(s.root.querySelector('.d4-hero-img')!.getAttribute('src')).toContain(`/${skin}/`);
  });
  it('ECO-R17 R8 the logo stays away while the last pack turns into the skin, and comes back after it', () => {
    const ownedSkins = BALANCE.skins.list.filter(k => k.tier === 'common').map(k => k.id);
    const s = setup({ ...ROUND_DONE, giftEggs: 1, ownedSkins, shards: { otter: 70 }, collect: { rare: 'otter', epic: null } });
    s.bridge.open('home');
    s.tap('home-gift');
    s.metaLogo.setSlot.mockClear();
    s.tap('gift-open');
    s.closeReveal(); // the shards; the skin follows on the same dark screen
    expect(s.q('marble-reveal-equip')).not.toBeNull();
    expect(s.metaLogo.setSlot.mock.calls.filter(([slot]) => slot !== null)).toEqual([]);
    s.closeReveal();
    expect(s.q('marble-reveal')).toBeNull();
    expect(s.metaLogo.setSlot.mock.lastCall![0]).not.toBeNull();
  });
  it('ECO-R6 coins count up in a counter of their own and it goes with the reveal', () => {
    const ownedSkins = BALANCE.skins.list.map(k => k.id);
    const s = setup({ ...ROUND_DONE, giftEggs: 1, ownedSkins, wild: BALANCE.economy.shards.wildMax, coins: 300 });
    s.bridge.open('home');
    s.tap('home-gift');
    s.tap('gift-open');
    const coins = s.session.save().coins;
    expect(coins).toBeGreaterThan(300);
    const counted = () => s.q('marble-reveal-counter-value')!.textContent === `+${coins - 300}`;
    s.openEgg(counted);
    expect(counted()).toBe(true);
    s.closeReveal();
    expect(s.q('marble-reveal-counter')).toBeNull();
    expect(s.q('nav-coins')!.textContent).toBe(String(coins));
  });
  it('ECO-R30 Results leads to Home with the card open, once', () => {
    const s = setup({ ...ROUND_DONE, giftEggs: 1 });
    s.bridge.open('results');
    s.bridge.goHome('gift');
    expect(s.q('gift-open')).not.toBeNull();
    expect(document.activeElement).toBe(s.q('gift-open'));
    expect(dockShown(s)).toBe(false);
    s.tap('gift-close');
    s.bridge.refresh!();
    expect(s.q('gift-card')).toBeNull();
    s.bridge.goHome();
    expect(s.q('gift-card')).toBeNull();
  });
});

it('ECO-R17 the stylesheet places the reveal on every screen in the same way', async () => {
  const css = await readRepoText('src/game/dom/styles/marble.css');
  expect(css).toContain('.d4-screen > .mm-reveal.d4-scrim { position: absolute;');
  expect(css).not.toMatch(/\.d4-screen\.(d4-home|d4-chars|mm-screen) > \.mm-reveal \{/);
});

it('ECO-R31 the card has the look of Pause and the odds sheet: their surface and outline, the title inside, no colours of its own', async () => {
  const css = await readRepoText('src/game/dom/styles/gift.css');
  const rule = (selector: string): string => css.split(`\n${selector} {`)[1]!.split('}')[0]!;
  expect(rule('.d4-gift .d4-gift-card')).not.toMatch(/(background|border|box-shadow):/); // .d4-sheet of mystic.css
  expect(rule('.d4-gift-title')).toContain('color: var(--ui-text-dark)');
  expect(rule('.d4-gift-title')).not.toMatch(/(position|background|text-stroke):/);
  expect(rule('.d4-gift-close')).not.toContain('#');
  const card = css.slice(css.indexOf('/* The card */'), css.indexOf('/* ECO-R30 the line on Results */'));
  expect(card.match(/#[0-9A-Fa-f]{3,8}\b/g) ?? []).toEqual([]);
});
