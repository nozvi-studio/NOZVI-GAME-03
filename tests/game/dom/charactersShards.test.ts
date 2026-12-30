// @vitest-environment happy-dom
// ECO-R9, R12, R13, R26..R29 the locked Rare or Epic on Skins: filling, number, both buttons, the choice, the tray and the "?" stock.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SaveDataV2 } from '../../../src/meta';
import { createSession, type SkinsModel } from '../../../src/session';
import { shardLevel } from '../../../src/game/art/headFit';
import { setActiveSkin } from '../../../src/game/art/skins';
import { charactersScreen } from '../../../src/game/dom/screens/charactersScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { playerStore } from '../../support/playerStore';
import { FakeClock } from './fakeClock';

afterEach(() => {
  setActiveSkin('snake');
  document.body.replaceChildren();
  document.body.className = '';
});

interface Options { save?: Partial<SaveDataV2>; skin?: string; reduced?: boolean; model?: (m: SkinsModel) => SkinsModel }

function mount({ save = {}, skin = 'capy', reduced = false, model }: Options = {}) {
  let day = 20_000;
  const balance = loadBalance(), clock = new FakeClock();
  const session = createSession({ balance, store: playerStore(save), newSeed: () => 1, today: () => day, now: () => 0 });
  if (model) {
    const real = session.skinsModel.bind(session);
    vi.spyOn(session, 'skinsModel').mockImplementation(() => model(real()));
  }
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), stop: vi.fn(), buzz: vi.fn() };
  const root = document.createElement('div');
  if (reduced) root.classList.add('reduced-motion');
  document.body.appendChild(root);
  const bridge = { session, synth, t, balance, overlays: { isModalOpen: () => false } } as unknown as UiBridge;
  const cleanup = charactersScreen(root, { bridge, clock }) as () => void;
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)!;
  const settle = () => clock.advance(balance.ui.chars.shardRiseMs + balance.ui.chars.buyGuardMs);
  const level = () => parseFloat(q('chars-fill').style.getPropertyValue('--fill-top'));
  const pick = (id: string) => q(`chars-token-${id}`).click();
  if (skin !== 'snake') pick(skin);
  synth.play.mockClear();
  return { root, session, clock, balance, synth, cleanup, q, settle, level, pick, setDay: (n: number) => { day = n; } };
}
const TODAY = 20_000;
/** No Epic is in the list yet: capy plays one. */
const epicCapy = (m: SkinsModel): SkinsModel => ({
  ...m, skins: m.skins.map(k => k.id === 'capy' ? { ...k, rarity: 'epic', shards: { have: 120, need: 200 } } : k),
});

describe('ECO-R27 the shadow is the bar', () => {
  it('fills to the level of the skin in the colour of its tier, with "have / need" and a piece on it', () => {
    const m = mount({ save: { shards: { capy: 40, axolotl: 10 } } });
    expect([m.q('chars-shards').textContent, m.q('chars-fill').dataset.tier]).toEqual(['40 / 80', 'rare']);
    expect(m.level()).toBeCloseTo(shardLevel('capy', 0.5), 2);
    expect(m.q('chars-shards').querySelector('.d4-shard')!.getAttribute('data-tier')).toBe('rare');
    expect(m.q('chars-fill').style.getPropertyValue('--fill-shape')).toContain('/skins/capy/');
    expect(m.q('chars-fill').style.transform).toBe(m.q('chars-silhouette').style.transform);
    m.pick('axolotl');
    expect(m.q('chars-shards').textContent).toBe('10 / 80');
    expect(m.level()).toBeCloseTo(shardLevel('axolotl', 1 / 8), 2);
  });
  it('ECO-R26 a Common and an owned skin have neither filling, number, choice nor exchange', () => {
    const m = mount({ save: { wild: 60, ownedSkins: ['snake', 'hamster'] } });
    for (const id of ['pup', 'hamster', 'snake']) {
      m.pick(id);
      expect([id, m.q('chars-fill').hidden, m.q('chars-shards').hidden, m.q('chars-collect').hidden, m.q('chars-exchange')])
        .toEqual([id, true, true, true, null]);
    }
  });
  it('another skin shows its level at once; only a purchase rises', () => {
    const m = mount({ save: { coins: 5000, shards: { capy: 40, otter: 20 } } });
    m.pick('otter');
    expect(m.q('chars-shards').textContent).toBe('20 / 80');
    expect(m.q('chars-fill').classList.contains('is-rising')).toBe(false);
    m.q('chars-action').click();
    expect(m.q('chars-fill').classList.contains('is-rising')).toBe(true);
    expect(m.level()).toBeCloseTo(shardLevel('otter', 30 / 80), 2); // CSS moves it there
    expect(m.q('chars-shards').textContent).toBe('20 / 80');
    m.clock.advance(m.balance.ui.chars.shardRiseMs / 4);
    const counted = parseInt(m.q('chars-shards').textContent!, 10);
    expect(counted).toBeGreaterThan(20);
    m.q('chars-collect').click(); // a render in between does not start the count again
    expect(parseInt(m.q('chars-shards').textContent!, 10)).toBe(counted);
    m.settle();
    expect(m.q('chars-shards').textContent).toBe('30 / 80');
    m.pick('capy');
    expect([m.q('chars-shards').textContent, m.q('chars-fill').classList.contains('is-rising')]).toEqual(['40 / 80', false]);
  });
  it('leaving a skin or the screen in mid-count stops the count', () => {
    const m = mount({ save: { coins: 5000, wild: 50, shards: { capy: 40 } } });
    m.q('chars-action').click();
    m.clock.advance(16);
    m.pick('otter');
    m.settle();
    expect(m.q('chars-shards').textContent).toBe('0 / 80');
    m.pick('capy');
    m.q('chars-exchange').click();
    m.cleanup();
    expect(m.clock.pending()).toBe(0);
    m.cleanup();
  });
  it('Reduce Motion: the new number and level stand at once', () => {
    const m = mount({ reduced: true, save: { coins: 600, shards: { capy: 40 } } });
    m.q('chars-action').click();
    expect(m.q('chars-shards').textContent).toBe('50 / 80');
  });
});

describe('ECO-R12 R27 the pack for coins', () => {
  it('can buy: "+10", a piece and the price; the label says all of it', () => {
    const m = mount({ save: { coins: 700 } });
    const b = m.q('chars-action');
    expect(b.textContent).toBe('+10600');
    expect([b.querySelectorAll('.d4-shard').length, b.querySelectorAll('.d4-chars-buy-coin').length]).toEqual([1, 1]);
    expect(b.getAttribute('aria-label')).toBe(t('characters.packBuy', { n: 10, price: 600 }));
    expect(b.classList.contains('is-green')).toBe(true);
  });
  it('too few coins: still "+10" and a piece, so the missing coins belong to the pack; a tap says no', () => {
    const m = mount({ save: { coins: 450 } });
    const b = m.q('chars-action');
    expect(b.textContent).toBe(`+10${t('characters.need', { n: 150 })}`);
    expect(b.querySelectorAll('.d4-shard').length).toBe(1);
    expect(b.getAttribute('aria-label')).toBe(t('characters.packNeed', { n: 10, missing: 150 }));
    expect([b.getAttribute('aria-disabled'), b.classList.contains('is-need')]).toEqual(['true', true]);
    b.click();
    expect(m.synth.play.mock.calls).toEqual([['nope']]);
    expect(m.session.save().coins).toBe(450);
  });
  it('buys once a day: no reveal, then "Back tomorrow" does nothing', () => {
    const m = mount({ save: { coins: 2000 } });
    m.q('chars-action').click();
    m.q('chars-action').click();
    expect(m.session.save()).toMatchObject({ coins: 1400, shards: { capy: 10 }, equippedSkin: 'snake' });
    m.settle();
    expect(m.q('marble-reveal')).toBeNull();
    const b = m.q('chars-action');
    expect([b.textContent, b.getAttribute('aria-disabled')]).toEqual([t('characters.tomorrow'), 'true']);
    m.synth.play.mockClear();
    b.click();
    expect(m.session.save().coins).toBe(1400);
    expect(m.synth.play).not.toHaveBeenCalled();
    expect(m.q('chars-coins').querySelector('.d4-num')!.textContent).toBe('1400');
  });
  it('a button drawn yesterday is drawn again instead of buying something it does not say', () => {
    const m = mount({ save: { coins: 2000, packDay: { rare: TODAY, epic: 0 } } });
    expect(m.q('chars-action').textContent).toBe(t('characters.tomorrow'));
    m.setDay(TODAY + 1);
    m.q('chars-action').click();
    expect(m.session.save().coins).toBe(2000);
    expect(m.q('chars-action').textContent).toBe('+10600');
    m.q('chars-action').click();
    expect(m.session.save().coins).toBe(1400);
  });
  it('an Epic has its gold and its own prices', () => {
    const m = mount({ save: { coins: 1200, wild: 100 }, model: epicCapy });
    expect([m.q('chars-shards').textContent, m.q('chars-fill').dataset.tier]).toEqual(['120 / 200', 'epic']);
    expect(m.q('chars-action').textContent).toBe('+101200');
    expect(m.q('chars-exchange').textContent).toBe('100→ 10');
    expect(m.q('chars-rarity').classList.contains('d4-chip--gold')).toBe(true);
  });
});

describe('ECO-R13 R29 "?" shards', () => {
  it('no stock: no pill and no second button', () => {
    const m = mount();
    expect([m.q('chars-wild').hidden, m.q('chars-exchange')]).toEqual([true, null]);
  });
  it('too few: the pill shows them, the button is dimmed and says no by itself', () => {
    const m = mount({ save: { wild: 40, coins: 700 } });
    expect([m.q('chars-wild').hidden, m.q('chars-wild').querySelector('.d4-num')!.textContent]).toEqual([false, '40']);
    const b = m.q('chars-exchange');
    expect([b.getAttribute('aria-disabled'), b.classList.contains('is-need')]).toEqual(['true', true]);
    b.click();
    expect(m.synth.play.mock.calls).toEqual([['nope']]);
    expect(m.session.save()).toMatchObject({ wild: 40, coins: 700, shards: {} });
    expect(m.q('chars-action').classList.contains('is-green')).toBe(true); // the coin button is untouched
  });
  it('a dimmed coin button leaves the exchange bright, and it works', () => {
    const m = mount({ save: { wild: 120, packDay: { rare: TODAY, epic: 0 } } });
    const b = m.q('chars-exchange');
    expect(b.textContent).toBe('50→ 10');
    expect(b.getAttribute('aria-label')).toBe(t('characters.exchange', { price: 50, n: 10 }));
    expect([b.getAttribute('aria-disabled'), b.classList.contains('is-need')]).toEqual([null, false]);
    b.click();
    expect(m.session.save()).toMatchObject({ wild: 70, shards: { capy: 10 } });
    expect(m.q('chars-wild').querySelector('.d4-num')!.textContent).toBe('70');
  });
  it('a double tap exchanges once, and never falls through to the coin button; a later tap exchanges again', () => {
    const m = mount({ save: { wild: 100, coins: 700 } });
    m.q('chars-exchange').click();
    m.q('chars-exchange').click();
    m.q('chars-action').click();
    expect(m.session.save()).toMatchObject({ wild: 50, coins: 700, shards: { capy: 10 } });
    m.clock.advance(m.balance.ui.chars.buyGuardMs);
    m.q('chars-exchange').click();
    expect(m.session.save()).toMatchObject({ wild: 0, coins: 700, shards: { capy: 20 } });
    expect([m.q('chars-exchange'), m.q('chars-wild').hidden]).toEqual([null, true]);
  });
  it('ECO-R28 the exchange that completes a skin plays the reveal, equipped; closing it reads the model again', () => {
    const m = mount({ save: { wild: 60, shards: { capy: 70 }, coins: 700, packDay: { rare: TODAY, epic: 0 } } });
    m.q('chars-exchange').click();
    expect(m.session.save()).toMatchObject({ equippedSkin: 'capy', wild: 10 });
    expect(m.q('marble-reveal')).not.toBeNull();
    m.clock.advance(10_000);
    m.setDay(TODAY + 1);
    const read = vi.spyOn(m.session, 'skinsModel');
    m.q('marble-reveal').click();
    m.clock.advance(m.balance.ui.marble.closeFadeMs);
    expect(m.q('marble-reveal')).toBeNull();
    expect(read).toHaveBeenCalled();
    expect(document.activeElement).toBe(m.q('chars-action'));
  });
});

describe('ECO-R9 the skin that collects', () => {
  it('the tag sets the choice; the mark on the tray follows; no swipe begins on it', () => {
    const m = mount({ save: { shards: { capy: 40 }, collect: { rare: 'capy', epic: null } } });
    const mark = (id: string) => m.q(`chars-token-${id}`).classList.contains('is-collected');
    const tag = m.q('chars-collect');
    expect([tag.textContent, tag.getAttribute('aria-pressed'), mark('capy')]).toEqual([t('characters.collecting'), 'true', true]);
    m.pick('otter');
    expect([tag.textContent, tag.getAttribute('aria-pressed')]).toEqual([t('characters.collect'), 'false']);
    tag.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 300, clientY: 0 }));
    tag.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: 200, clientY: 0 }));
    expect(m.q('chars-token-otter').classList.contains('is-selected')).toBe(true);
    tag.click();
    expect(m.session.save().collect.rare).toBe('otter');
    expect([tag.textContent, mark('capy'), mark('otter')]).toEqual([t('characters.collecting'), false, true]);
  });
  it('ECO-R12 a pack for coins moves the choice, ECO-R13 an exchange does not', () => {
    const m = mount({ save: { coins: 600, wild: 50, collect: { rare: 'otter', epic: null } } });
    m.q('chars-exchange').click();
    expect(m.q('chars-collect').getAttribute('aria-pressed')).toBe('false');
    m.settle();
    m.q('chars-action').click();
    expect(m.q('chars-collect').getAttribute('aria-pressed')).toBe('true');
  });
  it('the tray: a thin bar once there are shards, in the label too', () => {
    const m = mount({ save: { shards: { capy: 40 }, collect: { rare: 'capy', epic: null } } });
    const bar = (id: string) => m.q(`chars-token-${id}`).querySelector<HTMLElement>('.d4-tile-bar')!;
    expect([bar('capy').hidden, bar('otter').hidden, bar('pup').hidden]).toEqual([false, true, true]);
    expect(bar('capy').style.getPropertyValue('--have')).toBe('50%');
    expect(m.q('chars-token-capy').getAttribute('aria-label')).toBe(`${t('skin.capy.name')}, 40 / 80, ${t('characters.collecting')}`);
    expect(m.q('chars-token-otter').getAttribute('aria-label')).toBe(t('skin.otter.name'));
  });
});

describe('the look of the tiers', () => {
  it('a Common is green on chip and halo, as on the tray; a Rare keeps its purple chip', () => {
    const m = mount({ skin: 'duck' });
    expect(m.q('chars-rarity').className).toBe('d4-chip d4-chip--green');
    expect(m.q('chars-stage').style.getPropertyValue('--halo')).toBe('var(--d4-green-tint)');
    m.pick('capy');
    expect(m.q('chars-rarity').className).toBe('d4-chip d4-chip--purple');
  });
  it('keyboard: the focus stays on the button that was used', () => {
    const m = mount({ save: { wild: 100 } });
    m.q('chars-exchange').focus();
    m.q('chars-exchange').click();
    expect(document.activeElement).toBe(m.q('chars-exchange'));
  });
});
