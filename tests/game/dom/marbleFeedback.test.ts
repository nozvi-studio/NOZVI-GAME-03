// @vitest-environment happy-dom
// MM-R87..R91 what the machine answers: a landed marble goes, the running bar, the egg hit and the total banner.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawSteps } from '../../../src/game/dom/marble/eggDraw';
import { simulateShot } from '../../../src/game/marble/marbleSim';
import { t } from '../../../src/game/text';
import { eggOf, shardEgg, skinEgg, wildEgg, type ShotGives } from '../../support/shots';
import { cleanUp, coins, coinsInEgg, eggNames, fakeShot, mount, skin, visibility, type MountOpts, type Mounted, type Reward } from './marbleMultiShotHarness';

vi.mock('../../../src/game/marble/marbleSim', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../src/game/marble/marbleSim')>()),
  simulateShot: vi.fn(),
}));
beforeEach(() => { vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot)); });
afterEach(cleanUp);

const tens = (n: number): Reward[] => Array.from({ length: n }, () => coins(10));
const balls = (m: Mounted) => m.all('marble-ball').filter(b => !b.hidden);
const landAll = (m: Mounted): void => {
  for (let i = 0; i < 600 && m.flying() > 0; i++) m.clock.advance(16);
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
  it('MM-R88 it shows neither the marbles that run nor the limit; it stands under the machine once there is a total', () => {
    const m = mount({ script: tens(3) });
    const bar = m.q('marble-run')!;
    fire(m, 3);
    expect(bar.hidden).toBe(true);
    expect(m.q('marble-dots')).toBeNull();
    for (let i = 0; i < 600 && bar.hidden; i++) m.clock.advance(16);
    expect(bar.closest('.mm-machine')).toBeNull();
    expect([...bar.children]).toEqual([m.q('marble-total')]);
    expect(m.text('marble-total-value')).toBe('+20');
  });
  it('MM-R88 after a small series it holds the total, then goes with it', () => {
    const m = series(tens(3));
    expect([m.q('marble-run')!.hidden, m.q('marble-total')!.hidden]).toEqual([false, false]);
    m.clock.advance(m.cfg.sumStayMs + m.cfg.sumFadeMs);
    expect(m.q('marble-run')!.hidden).toBe(true);
  });
  it('MM-R88 one marble: no bar at any time', () => {
    const m = mount({ script: [coins(10)] });
    m.tap();
    for (let i = 0; i < 100; i++) {
      expect(m.q('marble-run')!.hidden).toBe(true);
      m.clock.advance(16);
    }
  });
});

const art = (m: Mounted) => m.q('marble-egg-draw')?.getAttribute('src')?.split('/').pop();
/** ECO-R21 the whole show of a green egg: the jump, every step, the name and the way back. */
const showMs = (m: Mounted): number => m.cfg.drawJumpMs + drawSteps(['common', 'rare'], 'common', m.cfg).reduce((n, s) => n + s.ms, 0)
  + m.cfg.drawNameMs + m.cfg.drawSettleMs;

describe('ECO-R21 the draw of the colour', () => {
  const cfg = mount().cfg;
  it('ECO-R21 it runs some rounds through the possible colours only, slower and slower, and stops on the result', () => {
    const two = drawSteps(['common', 'rare'], 'rare', cfg);
    expect(two.map(s => s.tier)).toEqual(['common', 'rare', 'common', 'rare', 'common', 'rare']);
    expect(two.map(s => s.ms)).toEqual([70, 75, 90, 115, 150, 195]); // the numbers of mockup pocket.html
    expect(drawSteps(['common', 'rare', 'epic'], 'epic', cfg)).toHaveLength(9);
    expect(drawSteps(['common', 'rare'], 'epic', cfg).at(-1)!.tier).toBe('epic'); // the result was saved: it always wins
  });
  it('ECO-R21 each further egg turns quickly for drawStaggerMs more, then slows down like the first', () => {
    const ms = (steps: { ms: number }[]) => steps.reduce((n, s) => n + s.ms, 0);
    for (const colours of [['common'], ['common', 'rare'], ['common', 'rare', 'epic']] as const) {
      const [first, second, third] = [0, 1, 2].map(place => drawSteps(colours, 'common', cfg, place)) as [ReturnType<typeof drawSteps>, ReturnType<typeof drawSteps>, ReturnType<typeof drawSteps>];
      expect(second.slice(-first.length)).toEqual(first);
      expect(second.at(-1)!.tier).toBe('common');
      const more = [ms(second) - ms(first), ms(third) - ms(second)];
      for (const gap of more) expect(Math.abs(gap - cfg.drawStaggerMs)).toBeLessThanOrEqual(cfg.drawStepMs * colours.length);
    }
  });
  it('ECO-R21 no colour is drawn or shown while another marble runs', () => {
    vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot, true, slot === 0 ? 400 : 10)); // the coin marble runs on
    const m = mount({ script: [{ slot: 2, ...shardEgg() }, coins(10)] });
    fire(m, 2);
    const seen = new Set<string>();
    let frames = 0;
    for (let i = 0; i < 600 && m.flying() > 0; i++) {
      for (const img of m.root.querySelectorAll('.mm-machine [data-qa="marble-egg-draw"], .mm-machine .mm-egg-wait-art')) seen.add(img.getAttribute('src')!.split('/').pop()!);
      expect(m.root.querySelector('.mm-egg-wait-one[class*="is-tier-"], .mm-egg-draw[class*="is-tier-"], .mm-egg-words.is-name')).toBeNull();
      if (m.q('marble-waiting-egg')) frames++;
      m.clock.advance(16);
    }
    expect(frames).toBeGreaterThan(50); // it waits as a mystery, longer than its hit shows
    expect([...seen]).toEqual(['egg-mystery.webp']);
    m.eggOpens();
    expect(m.q('marble-reveal')!.classList.contains('is-tier-rare')).toBe(true);
  });
  it('ECO-R21 several eggs turn together and stop one after the other in the order of the shots, each with its name', () => {
    const m = series([{ slot: 2, ...shardEgg() }, skin('pup'), { slot: 2, ...shardEgg('otter', 50) }]);
    for (let i = 0; i < 400 && m.all('marble-egg-draw').length < 3; i++) m.clock.advance(8);
    expect(m.q('marble-waiting-egg')).toBeNull(); // they left their waiting place for the row
    const eggs = m.all('marble-egg-draw').map(img => img.closest<HTMLElement>('.mm-egg-draw')!), stops: string[] = [];
    const names = new Set<string>();
    for (let i = 0; i < 1000 && stops.length < 3; i++) {
      m.clock.advance(8);
      eggs.forEach((egg, at) => {
        if (egg.classList.contains('is-drawn') && !stops.some(s => s.startsWith(`${at}`))) stops.push(`${at} ${/is-tier-(\w+)/.exec(egg.className)![1]}`);
      });
      if (stops.length > 0) names.add(m.text('marble-egg-words'));
    }
    expect(stops).toEqual(['0 rare', '1 common', '2 rare']);
    expect([...names]).toEqual([t('marble.egg.rare'), t('marble.egg.common')]);
    expect(m.q('marble-reveal')).toBeNull(); // the first one opens after the last has stopped
    m.eggOpens();
    expect(m.all('marble-waiting-egg').map(e => /is-tier-(\w+)/.exec(e.className)![1])).toEqual(['common', 'rare']);
    expect(eggNames(m)).toHaveLength(3);
  });
  it('ECO-R21 ten eggs stand in two rows that do not touch each other and fit the machine', () => {
    const m = series(Array.from({ length: 10 }, () => ({ slot: 2, ...shardEgg() })));
    for (let i = 0; i < 400 && m.all('marble-egg-draw').length < 10; i++) m.clock.advance(8);
    const boxes = [...m.root.querySelectorAll<HTMLElement>('.mm-egg-draw')].map(n => ({
      x: Number.parseFloat(n.style.getPropertyValue('--mm-row-x')), y: Number.parseFloat(n.style.getPropertyValue('--mm-row-y')),
      s: Number.parseFloat(n.style.getPropertyValue('--mm-row-s')),
    }));
    expect(new Set(boxes.map(b => b.y)).size).toBe(2);
    for (const b of boxes) expect(Math.abs(b.x) + 50 * b.s).toBeLessThanOrEqual(150);
    const row = boxes.filter(b => b.y === boxes[0]!.y).map(b => b.x).sort((p, q) => p - q);
    const [low, high] = [Math.max(...boxes.map(b => b.y)), Math.min(...boxes.map(b => b.y))];
    expect(low - high).toBeGreaterThanOrEqual(125 * boxes[0]!.s);
    for (let i = 1; i < row.length; i++) expect(row[i]! - row[i - 1]!).toBeGreaterThanOrEqual(100 * boxes[0]!.s - 0.01);
  });
  it('ECO-R21 a purple egg: mystery, the colours in turn, then purple with its name; one marble alone darkens the machine', () => {
    const m = series([{ slot: 2, ...shardEgg() }]), seen: string[] = [];
    expect(m.q('marble-egg-shade')).not.toBeNull();
    for (let i = 0; i < 400 && m.text('marble-egg-words') !== t('marble.egg.rare'); i++) {
      const now = art(m)!;
      if (seen.at(-1) !== now) seen.push(now);
      m.clock.advance(8);
    }
    expect(seen).toEqual(['egg-mystery.webp', ...Array.from({ length: 3 }, () => ['egg-common-whole.webp', 'egg-rare-whole.webp']).flat()]);
    expect(m.q('marble-egg-words')!.classList.contains('is-tier-rare')).toBe(true);
    m.clock.advance(cfg.drawNameMs - 10);
    expect(m.q('marble-reveal')).toBeNull();
    m.clock.advance(cfg.drawSettleMs + 10);
    expect(m.q('marble-reveal')!.classList.contains('is-tier-rare')).toBe(true);
    expect(m.q('marble-egg-shade')).not.toBeNull(); // no bright flash before the reveal is dark
    m.clock.advance(cfg.landDimMs);
    expect(m.q('marble-egg-shade')).toBeNull();
  });
  it('ECO-R21 leaving at every moment of a row of three leaves no timer', () => {
    for (let at = 0; at <= 3600; at += 300) {
      const m = series([skin(), skin('pup'), { slot: 2, ...shardEgg() }]);
      m.clock.advance(at);
      m.cleanup();
      expect(m.clock.pending(), `${at}`).toBe(0);
    }
  });
  it('MM-R77 ECO-R21 coming back to the app lands three eggs at once: one row, every egg opens', () => {
    const m = mount({ script: [skin(), skin('pup'), { slot: 2, ...shardEgg() }, coins(10)] });
    for (let i = 0; i < 4; i++) m.tap();
    visibility('hidden');
    m.clock.advance(3000);
    visibility('visible');
    m.clock.advance(cfg.eggHitMs + cfg.drawEnterMs);
    expect(m.all('marble-egg-row')).toHaveLength(1);
    expect(m.all('marble-egg-draw')).toHaveLength(3);
    m.eggOpens();
    expect(m.q('marble-egg-row')).toBeNull();
    expect(eggNames(m)).toHaveLength(3);
  });
  it('ECO-R21 leaving at every moment of the draw leaves no timer', () => {
    for (const at of [0, 300, 700, 1200, 1700]) {
      const m = series([skin()]);
      m.clock.advance(at);
      m.cleanup();
      expect(m.clock.pending(), `${at}`).toBe(0);
    }
  });
});

describe('MM-R89 the egg hit', () => {
  it('MM-R89 the egg jumps out of its pocket at once with rays, stars and words, while other marbles still run', () => {
    vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot, true, slot === 0 ? 300 : 10)); // the coin marble runs on
    const m = mount({ script: [skin(), coins(10)] });
    m.tap();
    m.clock.advance(300);
    m.tap();
    for (let i = 0; i < 200 && !m.q('marble-egg-fx'); i++) m.clock.advance(16);
    expect(m.flying()).toBe(1);
    expect(art(m)).toBe('egg-mystery.webp'); // ECO-R21 it promises no colour
    expect(m.q('marble-egg-shade')).toBeNull(); // the running marble stays in sight
    expect(m.text('marble-egg-words')).toBe(t('marble.egg.hit'));
    const pictures = [...m.q('marble-egg-fx')!.querySelectorAll('img')].map(i => i.getAttribute('src')!.split('/').pop());
    expect([...new Set(pictures)].sort()).toEqual(['egg-mystery.webp', 'rays-white.webp', 'shockwave.webp', 'twinkle-white.webp']);
    m.clock.advance(m.cfg.eggHitMs);
    expect(m.q('marble-egg-fx')).toBeNull();
    expect(m.all('marble-waiting-egg')).toHaveLength(1);
  });
  it('MM-R89 a second egg plays it again and both say ×2', () => {
    const m = mount({ script: [skin(), skin('pup')] });
    m.tap();
    m.clock.advance(300);
    m.tap();
    landAll(m);
    expect(m.all('marble-waiting-egg')).toHaveLength(1); // the first one went to its place at once
    expect(m.all('marble-egg-fx')).toHaveLength(1);
    expect(m.text('marble-egg-words')).toBe(`${t('marble.egg.hit')}×2`);
  });
  it('MM-R89 one egg alone has its hit shown before the reveal opens', () => {
    const m = series([skin()], { cfg: { eggSoloLeadMs: 900 } });
    expect(m.q('marble-reveal')).toBeNull();
    expect(m.push.getAttribute('aria-disabled')).toBe('true');
    m.clock.advance(showMs(m) - 20);
    expect(m.q('marble-reveal')).toBeNull();
    m.clock.advance(20);
    expect(m.q('marble-reveal')).not.toBeNull();
    expect(m.q('marble-pocket-mark')).toBeNull();
  });
  it('MM-R89 ECO-R21 Reduce Motion: the egg in its colour and its name at once, no draw, rays or stars', () => {
    const m = mount({ reduced: true, script: [coins(10), skin()] });
    fire(m, 2);
    expect(m.q('marble-pocket-mark')).not.toBeNull();
    expect(m.text('marble-egg-words')).toBe(t('marble.egg.common'));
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
    expect([m.sumCoinCount, m.sumCoinStaggerMs, m.prizeCoinCount, m.prizeCoinStaggerMs, m.coinsInLeadMs]).toEqual([8, 60, 8, 60, 250]);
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
  it('MM-R90 with two eggs it comes once, after the last one, and shows ×2 with the coins of an egg', () => {
    const m = series([skin('pup'), coins(10), coinsInEgg(25), coins(10), coins(10)]);
    m.eggOpens();
    expect(banner(m).hidden).toBe(true);
    expect(eggNames(m)).toHaveLength(2);
    expect(banner(m).hidden).toBe(false);
    m.clock.advance(m.cfg.bannerCountDelayMs + m.cfg.bannerCountMs + 32);
    expect(m.text('marble-banner-value')).toBe('+55');
    expect(m.text('marble-banner-eggs')).toBe('×2');
    expect(m.text('marble-banner-skins')).toBe('×1');
  });
  it('ECO-R24 Rare, Epic and "?" shards and skins are counted apart; a pack that completes a skin counts as both', () => {
    const egg = (gives: ShotGives): Reward => ({ slot: 2, ...gives });
    const epic = eggOf('epic', { kind: 'shards', gain: { tier: 'epic', skinId: 'otter', from: 0, to: 10, need: 200, unlocked: false } });
    const m = series([egg(shardEgg('capy')), egg(skinEgg('otter', 'rare')), egg(epic), egg(wildEgg()), skin('pup'), coins(25)]);
    m.eggOpens();
    expect(eggNames(m)).toHaveLength(5);
    const items = [...m.root.querySelectorAll<HTMLElement>('.mm-banner-item')].filter(n => !n.hidden).map(n => n.textContent);
    expect(items).toEqual(['×6', '×5', '×2', '+20', '+10', '+10']); // marbles, eggs, skins, Rare, Epic, "?"
    expect(m.text('marble-banner-wild')).toBe('+10');
  });
  it('ECO-R24 a small series says its shards in the bar', () => {
    const m = series([{ slot: 2, ...shardEgg('capy') }, coins(25)]);
    m.eggOpens();
    eggNames(m);
    expect([m.text('marble-total-value'), m.text('marble-total-rare'), m.q('marble-total-epic')!.hidden]).toEqual(['+25', '+10', true]);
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
