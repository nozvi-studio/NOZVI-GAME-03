// @vitest-environment happy-dom
// MM-R87..R91 what the machine answers: a landed marble goes, the running bar, the egg hit and the total banner.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { simulateShot } from '../../../src/game/marble/marbleSim';
import { t } from '../../../src/game/text';
import { cleanUp, eggNames, fakeShot, mount, type MountOpts, type Mounted, type Reward } from './marbleMultiShotHarness';

vi.mock('../../../src/game/marble/marbleSim', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../src/game/marble/marbleSim')>()),
  simulateShot: vi.fn(),
}));
beforeEach(() => { vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot)); });
afterEach(cleanUp);

const coins = (amount: number): Reward => ({ slot: amount === 25 ? 1 : 0, reward: { kind: 'coins', amount } });
const skin = (skinId = 'ginger'): Reward => ({ slot: 2, reward: { kind: 'skin', skinId, rarity: 'common' } });
const duplicate = (amount = 25): Reward => ({ slot: 2, reward: { kind: 'duplicate', rarity: 'common', amount } });
const tens = (n: number): Reward[] => Array.from({ length: n }, () => coins(10));
const balls = (m: Mounted) => m.all('marble-ball').filter(b => !b.hidden);
const landAll = (m: Mounted): void => {
  for (let i = 0; i < 600 && !m.q('marble-dots')!.hidden; i++) m.clock.advance(16);
};
const fire = (m: Mounted, n: number): void => { for (let i = 0; i < n; i++) { m.tap(); m.clock.advance(16); } };
function series(script: Reward[], opts: MountOpts = {}): Mounted {
  const m = mount({ script, ...opts });
  fire(m, script.length);
  landAll(m);
  return m;
}
const banner = (m: Mounted) => m.q('marble-banner')!;
const busy = (m: Mounted) => m.setNavBusy.mock.calls.at(-1)![0];

describe('MM-R87 a landed marble goes', () => {
  it('MM-R87 it sinks into its pocket and is off the board after landSinkMs', () => {
    const m = series([coins(10)]);
    expect(balls(m)).toHaveLength(1);
    expect(balls(m)[0]!.classList.contains('is-sinking')).toBe(true);
    m.clock.advance(m.cfg.landSinkMs);
    expect(balls(m)).toHaveLength(0);
  });
  it('MM-R87 ten marbles leave an empty board', () => {
    const m = series(tens(10));
    m.clock.advance(m.cfg.landSinkMs);
    expect(balls(m)).toHaveLength(0);
  });
  it('MM-R87 a picture used again while it sinks flies as a whole marble and is not taken away', () => {
    const m = series([coins(10)], { cfg: { maxInFlight: 1 } });
    m.tap();
    m.clock.advance(m.cfg.landSinkMs);
    expect(balls(m)).toHaveLength(1);
    expect(balls(m)[0]!.classList.contains('is-sinking')).toBe(false);
  });
});

describe('MM-R88 the running bar', () => {
  it('MM-R88 it stands under the machine, not on it, with one marble per marble that runs', () => {
    const m = mount({ script: tens(3) });
    const bar = m.q('marble-run')!;
    expect(bar.hidden).toBe(true);
    fire(m, 3);
    expect(bar.hidden).toBe(false);
    expect(bar.closest('.mm-machine')).toBeNull();
    expect(bar.contains(m.q('marble-dots'))).toBe(true);
    expect(bar.contains(m.q('marble-total'))).toBe(true);
    expect(bar.querySelectorAll('.mm-dot.is-on')).toHaveLength(3);
  });
  it('MM-R88 after a small series it holds the total alone, then goes with it', () => {
    const m = series(tens(3));
    expect([m.q('marble-run')!.hidden, m.q('marble-dots')!.hidden, m.q('marble-total')!.hidden]).toEqual([false, true, false]);
    m.clock.advance(m.cfg.sumStayMs + m.cfg.sumFadeMs);
    expect(m.q('marble-run')!.hidden).toBe(true);
  });
  it('MM-R88 from the second marble the place of the total is kept, so the bar does not jump when it comes', () => {
    const m = mount({ script: tens(3) });
    const kept = () => m.q('marble-run')!.classList.contains('is-series');
    m.tap();
    expect(kept()).toBe(false);
    m.tap();
    expect(kept()).toBe(true);
    landAll(m);
    expect(kept()).toBe(false);
  });
  it('MM-R88 one marble: the bar goes with it', () => {
    expect(series([coins(10)]).q('marble-run')!.hidden).toBe(true);
  });
});

describe('MM-R89 the egg hit', () => {
  it('MM-R89 the egg jumps out of its pocket at once with rays, stars and words, while other marbles still run', () => {
    const m = mount({ script: [skin(), coins(10)] });
    m.tap();
    m.clock.advance(300);
    m.tap();
    for (let i = 0; i < 200 && !m.q('marble-pocket-mark'); i++) m.clock.advance(16);
    expect(m.q('marble-dots')!.hidden).toBe(false);
    expect(m.q('marble-pocket-mark')!.querySelector('img')!.getAttribute('src')).toContain('egg-whole');
    expect(m.text('marble-pocket-mark')).toBe('');
    expect(m.q('marble-egg-fx')).not.toBeNull();
    expect(m.text('marble-egg-words')).toBe(t('marble.egg.hit'));
    m.clock.advance(m.cfg.eggHitMs);
    expect(m.q('marble-egg-fx')).toBeNull();
  });
  it('MM-R89 a second egg plays it again and both say ×2', () => {
    const m = mount({ script: [skin(), skin('pup')] });
    m.tap();
    m.clock.advance(300);
    m.tap();
    landAll(m);
    expect(m.text('marble-pocket-mark')).toBe('×2');
    expect(m.all('marble-egg-fx')).toHaveLength(1);
    expect(m.text('marble-egg-words')).toBe(`${t('marble.egg.hit')}×2`);
  });
  it('MM-R89 one egg alone has its hit shown before the reveal opens', () => {
    const m = series([skin()], { cfg: { eggSoloLeadMs: 900 } });
    expect(m.q('marble-reveal')).toBeNull();
    expect(m.push.getAttribute('aria-disabled')).toBe('true');
    m.clock.advance(900);
    expect(m.q('marble-reveal')).not.toBeNull();
    expect(m.q('marble-pocket-mark')).toBeNull();
  });
  it('MM-R89 Reduce Motion: the egg and the words, no rays or stars', () => {
    const m = mount({ reduced: true, script: [coins(10), skin()] });
    fire(m, 2);
    expect(m.q('marble-pocket-mark')).not.toBeNull();
    expect(m.text('marble-egg-words')).toBe(t('marble.egg.hit'));
    expect(m.q('marble-egg-fx')!.querySelectorAll('img')).toHaveLength(0);
  });
  it('MM-R89 leaving in mid-effect leaves no timer', () => {
    const m = series([skin(), skin('pup')]);
    m.cleanup();
    expect(m.clock.pending()).toBe(0);
  });
});

describe('MM-R90 the total banner', () => {
  it('AUD-R16 the banner never opens in silence; a small series has no banner and no sound of it', () => {
    expect(series(tens(5)).sounds('marbleBanner')).toBe(1);
    expect(series(tens(4)).sounds('marbleBanner')).toBe(0);
  });
  it('AUD-R16 the coin sound is made for the coins on screen: eight, 60 ms apart, in both places', () => {
    const m = mount().cfg; // `coins_in` in bakeMarble.py
    expect([m.sumCoinCount, m.sumCoinStaggerMs, m.dupCoinCount, m.dupCoinStaggerMs, m.coinsInLeadMs]).toEqual([8, 60, 8, 60, 250]);
    expect([m.bannerCountDelayMs, m.bannerCountMs]).toEqual([170, 650]); // `banner_open`
  });
  it('AUD-R16 the chord of the total falls on the moment the number seems to stand still', () => {
    const m = series(tens(5)), { bannerCountDelayMs, bannerCountMs, bannerTotalLeadMs } = m.cfg;
    const start = bannerCountDelayMs + bannerCountMs - bannerTotalLeadMs, chord = start + 417; // three sixteenths at 108 BPM: `bakeMarble.py`
    let still = 0;
    for (let at = 0, last = ''; at < 1200; at += 16) {
      const now = banner(m).querySelector('[data-qa="marble-banner-value"]')!.textContent!;
      if (now !== last) still = at;
      last = now;
      if (at < start) expect(m.sounds('marbleTotal')).toBe(0);
      m.clock.advance(16);
    }
    expect(m.sounds('marbleTotal')).toBe(1);
    expect(Math.abs(chord - still)).toBeLessThan(100); // the exact moment depends on the size of the total
  });
  it('AUD-R16 the total sounds once, when its number is complete; a small series stays silent', () => {
    const m = series(tens(5)), total = () => m.synth.play.mock.calls.filter(c => c[0] === 'marbleTotal').length;
    m.clock.advance(m.cfg.bannerCountDelayMs + m.cfg.bannerCountMs);
    expect(total()).toBe(1);
    m.clock.advance(5000);
    expect(total()).toBe(1);

    const small = series(tens(4));
    small.clock.advance(5000);
    expect(small.synth.play).not.toHaveBeenCalledWith('marbleTotal');

  });
  it('MM-R90 four marbles: none; five: it opens over the machine and the bar goes', () => {
    expect(banner(series(tens(4))).hidden).toBe(true);
    const m = series(tens(5));
    expect(banner(m).hidden).toBe(false);
    expect(banner(m).closest('.mm-machine-stage')).toBeNull();
    expect(m.q('marble-run')!.hidden).toBe(true);
    expect(banner(m).textContent).toContain(t('marble.total.title'));
  });
  it('MM-R90 the coins count up to the total, with the marbles and no eggs', () => {
    const m = series(tens(5));
    expect(m.text('marble-banner-value')).toBe('+0');
    m.clock.advance(m.cfg.bannerCountDelayMs + m.cfg.bannerCountMs + 32);
    expect(m.text('marble-banner-value')).toBe('+50');
    expect(m.text('marble-banner-marbles')).toBe('×5');
    expect(m.q('marble-banner-eggs')!.hidden).toBe(true);
  });
  it('MM-R90 with two eggs it comes once, after the last one, and shows ×2 with the coins of the duplicate', () => {
    const m = series([skin('pup'), coins(10), duplicate(25), coins(10), coins(10)]);
    m.clock.advance(m.cfg.eggLeadMs);
    expect(banner(m).hidden).toBe(true);
    expect(eggNames(m)).toHaveLength(2);
    expect(banner(m).hidden).toBe(false);
    m.clock.advance(m.cfg.bannerCountDelayMs + m.cfg.bannerCountMs + 32);
    expect(m.text('marble-banner-value')).toBe('+55');
    expect(m.text('marble-banner-eggs')).toBe('×2');
    expect(m.text('marble-banner-skins')).toBe('×1');
  });
  it('MM-R90 it closes by itself, and the dock comes back only then', () => {
    const m = series(tens(5));
    expect(busy(m)).toBe(true);
    m.clock.advance(m.cfg.sumBigStayMs + m.cfg.sumFadeMs);
    expect(banner(m).hidden).toBe(true);
    expect(busy(m)).toBe(false);
  });
  it('MM-R90 a tap closes it, but not in the first moment: that tap was meant for PUSH', () => {
    const m = series(tens(5));
    banner(m).click();
    m.clock.advance(m.cfg.skipFadeMs);
    expect(banner(m).hidden).toBe(false);
    m.clock.advance(m.cfg.bannerGuardMs);
    banner(m).click();
    m.clock.advance(m.cfg.skipFadeMs);
    expect(banner(m).hidden).toBe(true);
    expect(busy(m)).toBe(false);
    m.clock.advance(m.cfg.landingLightMs); // the pocket light is the last one out
    expect(m.clock.pending()).toBe(0);
  });
  it('MM-R90 a tap in the last moment, while it fades, does nothing twice', () => {
    const m = series(tens(5));
    m.clock.advance(m.cfg.sumBigStayMs);
    banner(m).click();
    m.clock.advance(m.cfg.sumFadeMs);
    expect(banner(m).hidden).toBe(true);
    expect(m.clock.pending()).toBe(0);
  });
  it('MM-R91 Reduce Motion: the final number at once and no flying coins', () => {
    const m = mount({ reduced: true, script: tens(5) });
    fire(m, 5);
    m.clock.advance(m.cfg.landingLightMs + 100);
    expect(m.text('marble-banner-value')).toBe('+50');
    m.clock.advance(m.cfg.bannerCoinsAtMs + 100);
    expect(m.all('marble-total-coin')).toHaveLength(0);
  });
});
