// @vitest-environment happy-dom
// MM-R70..R79 several marbles at once: firing, the limit, the answer to every landing, the sum and the Mystery queue.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { MODEL_CHANGED } from '../../../src/game/dom/screenEvents';
import { simulateShot } from '../../../src/game/marble/marbleSim';
import { t } from '../../../src/game/text';
import {
  bumperShot, cleanUp, coins, coinsInEgg, eggNames, fakeShot, mount, ptr, skin, visibility,
} from './marbleMultiShotHarness';
import { shardEgg, skinEgg, wildEgg, type ShotGives } from '../../support/shots';

vi.mock('../../../src/game/marble/marbleSim', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../src/game/marble/marbleSim')>()),
  simulateShot: vi.fn(),
}));
beforeEach(() => { vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot)); });
afterEach(cleanUp);


describe('MM-R70 / MM-R73 firing', () => {
  it('MM-R70 ten quick taps fire ten marbles, the marble counter dropping at each press', () => {
    const m = mount();
    const start = m.marbles();
    for (let i = 0; i < 10; i++) {
      m.tap();
      expect(m.text('marble-marbles')).toBe(String(start - i - 1));
      m.clock.advance(32);
    }
    expect(m.shoot).toHaveBeenCalledTimes(10);
    expect(m.lit()).toEqual([]);
    expect(m.all('marble-ball').filter(b => !(b as HTMLImageElement).hidden)).toHaveLength(10);
  });
  it('MM-R73 one dot per running marble, hidden when none runs, decorative', () => {
    const m = mount();
    const row = m.q('marble-dots')!;
    expect(row.hidden).toBe(true);
    expect(m.q('marble-run')!.getAttribute('aria-hidden')).toBe('true');
    expect(row.children).toHaveLength(m.cfg.maxInFlight);
    const on = () => row.querySelectorAll('.is-on').length;
    m.tap(); m.tap(); m.tap(); // the second and third path wait for their frame and still count
    expect([row.hidden, on()]).toEqual([false, 3]);
    m.settle();
    expect([row.hidden, on()]).toEqual([true, 0]);
  });
});

describe('MM-R71 limit', () => {
  it('MM-R71 the eleventh tap costs nothing and only shakes the button', () => {
    const m = mount();
    for (let i = 0; i < 10; i++) m.tap();
    const left = m.marbles();
    expect(m.push.getAttribute('aria-disabled')).toBe('true');
    expect(m.push.dataset.state).toBe('pressed');
    m.synth.play.mockClear();
    m.play.mockClear();
    m.tap();
    expect(m.shoot).toHaveBeenCalledTimes(10);
    expect(m.marbles()).toBe(left);
    expect(m.push.classList.contains('is-full-a')).toBe(true);
    m.tap();
    expect([...m.push.classList].filter(c => c.startsWith('is-full'))).toEqual(['is-full-b']); // it shakes again
    expect(m.text('marble-toast')).toBe('');
    expect(m.play).not.toHaveBeenCalled();
    expect(m.synth.play).not.toHaveBeenCalled();
    m.clock.advance(m.cfg.fullShakeMs);
    expect([...m.push.classList].filter(c => c.startsWith('is-full'))).toEqual([]);
    m.settle();
    expect(m.push.getAttribute('aria-disabled')).toBe('false');
    m.tap();
    expect(m.shoot).toHaveBeenCalledTimes(11);
  });
  it('MM-R71 a held button fires one batch and stops: a landing makes no room, the next batch needs a new press', () => {
    const m = mount({ cfg: { maxInFlight: 3 } });
    m.hold();
    for (let i = 0; i < 6; i++) m.clock.advance(m.cfg.holdRepeatMs);
    expect(m.shoot).toHaveBeenCalledTimes(3);
    expect([...m.push.classList].filter(c => c.startsWith('is-full'))).toEqual([]);
    expect(m.all('marble-ball')).toHaveLength(3); // MM-R79 a fixed pool
    m.settle();
    m.clock.advance(8000);
    expect(m.shoot).toHaveBeenCalledTimes(3); // the finger is still down
    m.release();
    m.tap(); // the click the browser sends with that release
    expect(m.shoot).toHaveBeenCalledTimes(3);
    m.tap();
    expect(m.shoot).toHaveBeenCalledTimes(4);
  });
  it('MM-R71 / MM-R88 ten a batch: with marbles down but others running a press only shakes, and the bar only gets shorter', () => {
    const m = mount();
    for (let i = 0; i < 10; i++) m.tap();
    const on = (): number => m.q('marble-dots')!.querySelectorAll('.is-on').length;
    const seen = [on()];
    for (let i = 0; i < 600 && !m.q('marble-dots')!.hidden; i++) {
      m.clock.advance(16);
      if (on() > 0 && on() !== seen.at(-1)) {
        seen.push(on());
        m.tap();
        expect(m.push.getAttribute('aria-disabled')).toBe('true');
      }
    }
    expect(seen.length).toBeGreaterThan(3);
    expect(seen).toEqual([...seen].sort((x, y) => y - x));
    expect(m.shoot).toHaveBeenCalledTimes(10);
  });
  it('AUD-R18 a held PUSH taps once: the shots of the stream have only their launch sound', () => {
    const m = mount();
    m.hold();
    m.clock.advance(m.cfg.holdRepeatMs * 3);
    expect(m.shoot.mock.calls.length).toBeGreaterThan(2);
    expect(m.sounds('uiTap')).toBe(1);
    m.release();
  });
  it('MM-R70 out of marbles in the middle of a hold ends the hold with no notice', () => {
    const m = mount({ leave: 3 });
    m.hold();
    m.clock.advance(5000);
    expect(m.shoot).toHaveBeenCalledTimes(3);
    expect(m.text('marble-toast')).toBe('');
    expect(m.push.dataset.state).toBe('disabled');
  });
});

describe('MM-R79 speed', () => {
  it('MM-R79 at most one path per frame: a second shot in the same frame is paid at once and solved in the next', () => {
    const m = mount();
    vi.mocked(simulateShot).mockClear();
    const start = m.marbles();
    m.tap(); m.tap(); m.tap();
    expect(m.marbles()).toBe(start - 3);
    expect(simulateShot).toHaveBeenCalledTimes(1);
    m.clock.advance(16);
    expect(simulateShot).toHaveBeenCalledTimes(2);
    m.clock.advance(16);
    expect(simulateShot).toHaveBeenCalledTimes(3);
  });
  it('MM-R79 a waiting shot with no trajectory lands at once; the marbles in the air keep flying', () => {
    vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot, slot !== 1));
    const m = mount({ script: [coins(10), coins(25), coins(10)] });
    m.tap(); m.tap(); m.tap();
    m.clock.advance(16);
    expect(m.lit()).toEqual([1]);
    expect(m.q('marble-dots')!.querySelectorAll('.is-on')).toHaveLength(2);
    m.settle();
    expect(m.text('marble-result')).toBe('+45 coins');
  });
  it('MM-R20 one shot with no trajectory does not take the flying marbles off the board', () => {
    let calls = 0;
    vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot, ++calls !== 2));
    const m = mount();
    m.tap();
    m.clock.advance(400);
    m.tap(); // no trajectory: lands at once
    expect(m.all('marble-ball').filter(b => !(b as HTMLImageElement).hidden)).toHaveLength(1);
    expect(m.all('marble-plus').filter(p => !p.hidden)).toHaveLength(1);
    expect(m.text('marble-result')).toBe(''); // the series is not over
  });
});

describe('MM-R74 the answer to every landing', () => {
  it('MM-R74 the counter shows only what has landed, at every step of a mixed series', () => {
    const m = mount({ script: [coins(10), coins(25), coinsInEgg(25), coins(10)] });
    const base = m.shownCoins();
    const gap = 600; // longer than the counter's own count-up, shorter than a flight
    for (let i = 0; i < 4; i++) { m.tap(); m.clock.advance(gap); if (i === 0) expect(m.shownCoins()).toBe(base); }
    // the last shot was fired at 3 * gap; marble 1 and 2 have landed long ago
    expect(m.shownCoins()).toBe(base + 35);
    m.clock.advance(gap);
    expect(m.shownCoins()).toBe(base + 45); // the egg is not open: its 25 stay out
    m.eggOpens();
    m.openEgg();
    m.clock.advance(m.balance.ui.marble.prizeAutoCloseMs + m.balance.ui.marble.prizeFadeMs + 500);
    expect(m.shownCoins()).toBe(base + 70);
  });
  it('MM-R74 each landing lights its pocket and throws "+N" from it; different pockets are independent', () => {
    const m = mount({ script: [coins(10, 0), coins(25, 1), coins(10, 4)] });
    m.tap(); m.tap(); m.tap();
    m.clock.advance(1200);
    expect(m.lit()).toEqual([0, 1, 4]);
    expect(m.pluses()).toEqual(['+10', '+25', '+10']);
    m.clock.advance(m.cfg.plusRiseMs);
    expect(m.pluses()).toEqual([]);
  });
  it('MM-R74 landings in one pocket within mergeMs become one "+25 ×2"; a later one is a new "+25"', () => {
    for (const [frames, expected] of [[10, ['+25×2']], [11, ['+25']]] as const) {
      const m = mount({ script: [coins(25), coins(25)], cfg: { mergeMs: 160 } });
      m.tap();
      m.clock.advance(16 * frames);
      m.tap();
      m.clock.advance(1100);
      expect(m.pluses(), `${frames} frames apart`).toEqual(expected);
      cleanUp();
    }
  });
  it('MM-R74 the merged answer keeps growing and stays its own time after the last marble', () => {
    const m = mount({ script: [coins(25), coins(25), coins(25)], cfg: { mergeMs: 250 } });
    for (let i = 0; i < 3; i++) { m.tap(); m.clock.advance(160); }
    m.clock.advance(1000);
    expect(m.pluses()).toEqual(['+25×3']);
    expect(m.all('marble-plus').find(p => !p.hidden)!.dataset.marbles).toBe('3');
  });
  it('MM-R74 a pocket shows one label at a time, and neighbouring pockets never share a line', () => {
    const m = mount({ script: [coins(10, 0), coins(10, 0), coins(25, 1), coins(25, 3), coins(10, 4)], cfg: { mergeMs: 16 } });
    m.tap();
    m.clock.advance(160);
    for (let i = 0; i < 4; i++) m.tap();
    m.clock.advance(1100);
    expect(m.pluses()).toEqual(['+10', '+25', '+25', '+10']); // the second landing in pocket 0 replaced the first label
    expect(m.all('marble-plus').map(p => p.classList.contains('is-raised'))).toEqual([false, true, false, true, false]);
  });
  it('MM-R74 a pocket stays lit while landings keep coming', () => {
    const m = mount({ script: [coins(10), coins(10)], cfg: { landingLightMs: 300 } });
    m.tap();
    m.clock.advance(200);
    m.tap();
    m.clock.advance(752); // 952 ms: both have landed (about 720 and 920)
    expect(m.lit()).toEqual([0]);
    m.clock.advance(140); // past the first light's end (about 1020), before the second's (about 1220)
    expect(m.lit()).toEqual([0]);
    m.clock.advance(300);
    expect(m.lit()).toEqual([]);
  });
  it('MM-R74 one win sound per landing, at most one per winSoundGapMs', () => {
    for (const [frames, wins] of [[4, 1], [5, 2]] as const) { // 64 ms and 80 ms against a 70 ms gap
      const m = mount();
      m.tap();
      m.clock.advance(16 * frames);
      m.tap();
      m.clock.advance(1300);
      expect(m.sounds('marbleWin'), `${frames} frames apart`).toBe(wins);
      cleanUp();
    }
  });
  it('AUD-R16 the coin and the egg pocket sound different, and a coin in the same moment never hides the egg', () => {
    const m = mount({ script: [coins(10), skin()] });
    m.tap(); m.clock.advance(16); m.tap();
    m.settle();
    expect([m.sounds('marbleWin'), m.sounds('marbleEgg')]).toEqual([1, 1]);
  });
  it('MM-R74 launch and bumper cues have one limit for all marbles', () => {
    vi.mocked(simulateShot).mockImplementation(slot => bumperShot(slot));
    const m = mount();
    for (let i = 0; i < 3; i++) m.tap(); // paths one frame apart: all inside one limit
    m.settle();
    expect(m.sounds('marbleLaunch')).toBe(1);
    expect(m.sounds('marbleBumper')).toBe(1);
  });
});

describe('MM-R75 the sum', () => {
  it('MM-R75 one line and one reaction when the last marble is down', () => {
    const m = mount({ script: [coins(25), coins(10), coins(25), coins(25)] });
    for (let i = 0; i < 4; i++) { m.tap(); m.clock.advance(300); }
    m.play.mockClear();
    expect(m.text('marble-result')).toBe('');
    m.settle();
    expect(m.text('marble-result')).toBe('+85 coins');
    expect(m.play.mock.calls.filter(c => c[0] !== 'idle')).toEqual([['poke']]);
  });
  it('MM-R80 a single marble is read as before (nothing drawn), and the next series starts from an empty line', () => {
    const m = mount({ script: [coins(10), coins(25)] });
    m.tap();
    m.settle();
    expect(m.text('marble-result')).toBe('+10 coins');
    m.tap();
    expect(m.text('marble-result')).toBe('');
    m.settle();
    expect(m.text('marble-result')).toBe('+25 coins');
  });
});

describe('MM-R76 Mystery', () => {
  it('MM-R76 a Mystery in a stream stops firing, keeps its egg waiting, lets the others land, then opens its egg', () => {
    const m = mount({ script: [skin(), coins(10), coins(10), coins(10), coins(10), coins(10), coins(10), coins(10), coins(10)] });
    m.hold();
    for (let i = 0; i < 200 && !m.q('marble-egg-fx'); i++) m.clock.advance(16);
    const fired = m.shoot.mock.calls.length;
    expect(fired).toBeGreaterThan(3);
    expect(m.q('marble-pocket-2')!.classList.contains('is-waiting')).toBe(true);
    expect(m.push.getAttribute('aria-disabled')).toBe('true');
    expect(m.q('marble-reveal')).toBeNull();
    m.tap();
    expect(m.shoot).toHaveBeenCalledTimes(fired);
    for (let i = 0; i < 200 && !m.q('marble-dots')!.hidden; i++) m.clock.advance(16);
    expect(m.q('marble-reveal')).toBeNull(); // the last answers stay readable for a moment
    expect(m.text('marble-result')).toBe(''); // MM-R40 nothing told before the reveal closes
    m.tap();
    expect(m.shoot).toHaveBeenCalledTimes(fired);
    m.eggOpens();
    expect(m.q('marble-reveal')).not.toBeNull();
    expect(m.shoot).toHaveBeenCalledTimes(fired);
  });
  it('MM-R76 ECO-R21 several eggs wait side by side, each in its own colour, the first to open in the middle', () => {
    vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot, true, slot === 0 ? 400 : 10)); // the coin marble runs on
    const m = mount({ script: [{ slot: 2, ...shardEgg() }, skin('pup'), { slot: 2, ...shardEgg('otter', 50) }, coins(10)] });
    for (let i = 0; i < 4; i++) m.tap();
    for (let i = 0; i < 600 && m.all('marble-waiting-egg').length < 3; i++) m.clock.advance(16);
    const eggs = m.all('marble-waiting-egg');
    expect(eggs.map(e => /is-tier-(\w+)/.exec(e.className)![1])).toEqual(['rare', 'common', 'rare']);
    expect(eggs.map(e => e.querySelector('img')!.getAttribute('src')!.split('/').pop())).toEqual(['egg-rare-whole.webp', 'egg-common-whole.webp', 'egg-rare-whole.webp']);
    expect(eggs.map(e => Number.parseFloat(e.style.getPropertyValue('--mm-fan-x')))).toEqual([0, 17, -17].map(x => expect.closeTo(x)));
    m.settle();
    expect(m.all('marble-waiting-egg').map(e => /is-tier-(\w+)/.exec(e.className)![1])).toEqual(['common', 'rare']);
  });
  it('MM-R76 eggs open one after another in the order of the shots; focus, counter and line once after the last', () => {
    // the second marble lands before the first one
    let paths = 0; // the first marble gets a long path
    vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot, true, paths++ === 0 ? 30 : 10));
    const m = mount({ script: [skin('pup'), coinsInEgg(25), skin('ginger'), coins(10)] });
    const base = m.shownCoins();
    const focus = vi.spyOn(m.push, 'focus');
    for (let i = 0; i < 4; i++) { m.tap(); m.clock.advance(32); }
    m.settle();
    const names = eggNames(m);
    expect(names).toEqual([t('skin.pup.name'), 'coins', t('skin.ginger.name')]);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(m.q('marble-pocket-mark')).toBeNull();
    expect(m.shownCoins()).toBe(base + 35);
    expect(m.text('marble-result')).toBe('+35 coins');
    expect(m.push.getAttribute('aria-disabled')).toBe('false');
    expect(m.play.mock.calls.filter(c => c[0] === 'celebrate')).toHaveLength(1);
  });
  it('ECO-R24 eggs of all colours open in order: shards, the pack that completes a skin, "?" and coins; only coins move the counter', () => {
    const egg = (gives: ShotGives) => ({ slot: 2, ...gives });
    const m = mount({ script: [egg(shardEgg('capy')), egg(skinEgg('otter', 'rare')), egg(wildEgg()), coinsInEgg(160)] });
    const base = m.shownCoins(), counts: number[] = [], names: string[] = [];
    for (let i = 0; i < 4; i++) m.tap();
    m.settle();
    for (let i = 0; i < 4; i++) {
      expect(m.text('marble-reveal-count')).toBe(`${i + 1} / 4`);
      m.openEgg();
      names.push(m.text('marble-reveal-name'));
      counts.push(m.shownCoins() - base);
      if (m.q('marble-reveal-plus')) m.clock.advance(m.cfg.prizeAutoCloseMs + m.cfg.prizeFadeMs);
      else m.closeReveal();
    }
    const [capy, otter] = [t('skin.capy.name'), t('skin.otter.name')];
    const line = (name: string, have: number) => t('marble.result.shards', { name, n: 10, have, need: 80 });
    expect(names).toEqual([line(capy, 50), line(otter, 80), t('marble.reveal.wildFits'), t('marble.reveal.allOwned', { rarity: t('rarity.common') })]);
    expect(counts.slice(0, 3)).toEqual([0, 0, 0]);
    expect(m.q('marble-reveal')).toBeNull();
    expect(m.shownCoins()).toBe(base + 160);
  });
  it.each([
    ['shards', shardEgg('capy'), () => t('marble.result.shards', { name: t('skin.capy.name'), n: 10, have: 50, need: 80 })],
    ['the last shards', skinEgg('otter', 'rare'), () => t('marble.result.skin', { name: t('skin.otter.name') })],
    ['"?" shards', wildEgg(), () => t('marble.result.wild', { n: 10 })],
  ])('ECO-R5 MM-R75 a screen reader is told what one egg held: %s', (_name, gives, line) => {
    const m = mount({ script: [{ slot: 2, ...gives }] });
    m.tap();
    m.settle();
    eggNames(m);
    expect(m.text('marble-result')).toBe(line());
  });
  it('MM-R76 "1 / 3" stands above each egg, and only when there is more than one', () => {
    const one = mount({ script: [skin()] });
    one.tap();
    one.settle();
    expect(one.q('marble-reveal')).not.toBeNull();
    expect(one.q('marble-reveal-count')).toBeNull();
    cleanUp();
    const m = mount({ script: [skin('pup'), coinsInEgg(25), skin('ginger')] });
    for (let i = 0; i < 3; i++) m.tap();
    m.settle();
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      seen.push(m.text('marble-reveal-count'));
      expect(m.q('marble-reveal')!.getAttribute('aria-describedby')).toContain('mm-reveal-count');
      m.openEgg();
      if (i === 1) m.clock.advance(m.cfg.prizeAutoCloseMs + m.cfg.prizeFadeMs);
      else m.closeReveal();
    }
    expect(seen).toEqual(['1 / 3', '2 / 3', '3 / 3']);
  });
  it('MM-R76 the first egg takes three taps, each further one a single tap that still cracks and sounds', () => {
    const m = mount({ script: [skin('pup'), skin('ginger')] });
    m.tap(); m.tap();
    m.settle();
    const land = () => m.clock.advance(m.cfg.landEggDelayMs + m.cfg.landEggMs);
    const hit = () => { m.q('marble-reveal-egg-btn')!.click(); m.clock.advance(m.cfg.eggTapShakeMs); };
    const src = () => m.q('marble-reveal-egg')?.getAttribute('src') ?? '';
    land();
    hit(); hit();
    m.clock.advance(3000);
    expect(m.q('marble-reveal-egg-btn')).not.toBeNull(); // two taps are not enough
    hit();
    m.openEgg();
    m.closeReveal();
    land();
    m.synth.play.mockClear();
    m.q('marble-reveal-egg-btn')!.click();
    expect(src()).toMatch(/egg-common-crack3/);
    expect(m.sounds('eggTap3')).toBe(1);
    expect(m.sounds('eggTap1')).toBe(0);
    m.clock.advance(m.cfg.eggTapShakeMs + m.cfg.preBoomMs);
    expect(m.sounds('eggBoom')).toBe(1);
  });
  it('MM-R76 the machine does not show between two eggs', () => {
    const m = mount({ script: [skin('pup'), coinsInEgg(25), skin('ginger')] });
    for (let i = 0; i < 3; i++) m.tap();
    m.settle();
    const screen = m.root.querySelector('.mm-screen')!;
    let uncovered = 0;
    const real = screen.classList.remove.bind(screen.classList);
    vi.spyOn(screen.classList, 'remove').mockImplementation((...names) => {
      if (names.includes('is-reveal-cover')) uncovered++;
      real(...names);
    });
    m.openEgg();
    m.q('marble-reveal')!.click(); // fading out, a further egg follows
    expect(m.q('marble-reveal')!.classList.contains('is-chained')).toBe(true);
    m.clock.advance(m.cfg.closeFadeMs);
    m.openEgg();
    m.clock.advance(m.cfg.prizeAutoCloseMs + m.cfg.prizeFadeMs);
    expect(uncovered).toBe(0);
    m.openEgg();
    m.q('marble-reveal')!.click();
    expect(m.q('marble-reveal')!.classList.contains('is-chained')).toBe(false); // the last one fades as a whole
    m.clock.advance(m.cfg.closeFadeMs);
    expect(screen.classList.contains('is-reveal-cover')).toBe(false);
    expect(m.q('marble-reveal')).toBeNull();
  });
  it('MM-R76 the CSS keeps the dim of a chained egg and fades only what is on it', () => {
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    expect(css).toMatch(/\.mm-reveal\.is-leaving\.is-chained \{ animation: none; \}/);
    expect(css).toMatch(/\.mm-reveal\.is-leaving\.is-chained > :not\(\.mm-rv-scrim, \.mm-rv-blur\) \{ animation: mm-rv-out/);
  });
  it('MM-R75 a single Mystery marble reads as before', () => {
    const m = mount({ script: [skin()] });
    m.tap();
    m.settle();
    expect(m.q('marble-reveal')).not.toBeNull(); // MM-R89 after its hit was shown
    m.openEgg();
    m.closeReveal();
    expect(m.text('marble-result')).toBe(`New skin: ${t('skin.ginger.name')}`);
    expect(m.play.mock.calls.filter(c => c[0] === 'celebrate')).toHaveLength(0);
  });
});

describe('MM-R77 leaving and the hidden tab', () => {
  it('MM-R77 coming back lands every marble at once: one answer per pocket, one sound, the sum', () => {
    const m = mount({ script: [coins(25), coins(10), coins(25), coins(25), coins(10), coins(10)] });
    for (let i = 0; i < 4; i++) { m.tap(); m.clock.advance(48); }
    m.tap(); m.tap(); // the path of the sixth is still waiting
    visibility('hidden');
    m.clock.advance(3000);
    expect(m.lit()).toEqual([]);
    m.synth.play.mockClear();
    m.play.mockClear();
    visibility('visible');
    expect(m.lit()).toEqual([0, 1]);
    expect(m.pluses().sort()).toEqual(['+10×3', '+25×3']);
    expect(m.sounds('marbleWin')).toBe(1);
    expect(m.text('marble-result')).toBe('+105 coins');
    expect(m.play.mock.calls.filter(c => c[0] !== 'idle')).toEqual([['poke']]);
  });
  it('MM-R77 leaving with marbles in the air leaves no element, timer, frame or listener', () => {
    const m = mount({ script: [coins(25), skin(), coins(10)] });
    for (let i = 0; i < 3; i++) m.tap();
    m.clock.advance(16);
    m.cleanup();
    expect(m.clock.pending()).toBe(0);
    expect(m.root.querySelector('.mm-screen')).toBeNull();
    visibility('hidden');
    visibility('visible');
    expect(m.clock.pending()).toBe(0);
  });
  it('MM-R77 leaving while eggs wait, and while one is open, leaves nothing', () => {
    for (const wait of [1150, 4000]) {
      const m = mount({ script: [coins(25), skin(), skin('pup')] });
      for (let i = 0; i < 3; i++) { m.tap(); m.clock.advance(16); }
      m.clock.advance(wait);
      m.cleanup();
      expect(m.clock.pending(), `after ${wait}`).toBe(0);
      expect(document.querySelector('[data-qa="marble-reveal"]')).toBeNull();
      cleanUp();
    }
  });
});

describe('MM-R76 / NAV-R10 dialog, debug change and Reduce Motion', () => {
  it('MM-R76 a dialog opened in mid-stream ends the hold, lets the marbles land and closes before the first egg', () => {
    const m = mount({ script: [coins(10), skin(), coins(10), coins(10)] });
    m.hold();
    m.clock.advance(m.cfg.holdRepeatMs * 2);
    const fired = m.shoot.mock.calls.length;
    m.q('marble-info')!.click();
    m.tap();
    m.clock.advance(16 * 80);
    expect(m.shoot).toHaveBeenCalledTimes(fired);
    expect(m.q('marble-odds-sheet')).not.toBeNull();
    expect(m.q('marble-dots')!.hidden).toBe(true); // they all landed under the sheet
    m.eggOpens();
    expect(m.q('marble-odds-sheet')).toBeNull();
    expect(m.q('marble-reveal')).not.toBeNull();
  });
  it('DBG-R3 MM-R74 a save changed in mid-stream still leaves the marbles in the air out of the counter', () => {
    const m = mount({ script: [coins(25), coins(10)] });
    const base = m.shownCoins();
    m.tap(); m.tap();
    m.root.dispatchEvent(new CustomEvent(MODEL_CHANGED));
    m.clock.advance(500);
    expect(m.shownCoins()).toBe(base);
    m.settle();
    expect(m.shownCoins()).toBe(base + 35);
  });
  it('MM-R86 Reduce Motion: each press answers at once; the sum runs on and the mascot answers once', () => {
    const m = mount({ reduced: true, script: [coins(25), coins(25), coins(10)] });
    m.play.mockClear();
    m.tap();
    expect(m.lit()).toEqual([1]);
    expect(m.pluses()).toEqual(['+25']);
    expect(m.q('marble-dots')!.hidden).toBe(true);
    m.clock.advance(400);
    m.tap();
    expect(m.text('marble-total-value')).toBe('+50');
    m.clock.advance(400);
    m.tap();
    expect(m.text('marble-total-value')).toBe('+60');
    expect(m.text('marble-result')).toBe(''); // MM-R80 one text per series, at its end
    expect(m.play).not.toHaveBeenCalled();
    m.clock.advance(m.cfg.landingLightMs);
    expect(m.play.mock.calls.filter(c => c[0] !== 'idle')).toEqual([['poke']]);
    expect(m.text('marble-result')).toBe('+60 coins');
  });
  it('MM-R78 Reduce Motion hold fires at the slow pace and counts one series', () => {
    const m = mount({ reduced: true, script: [coins(10), coins(10), coins(10)] });
    m.hold();
    expect(m.shoot).toHaveBeenCalledTimes(1);
    m.clock.advance(m.cfg.autoFireGapReducedMs - 1);
    expect(m.shoot).toHaveBeenCalledTimes(1);
    m.clock.advance(1);
    expect(m.shoot).toHaveBeenCalledTimes(2);
    expect(m.text('marble-total-value')).toBe('+20');
    m.release();
    ptr(m.push, 'pointerup');
  });
  it('MM-R78 Reduce Motion: a Mystery stops the hold and its egg follows the earlier answers', () => {
    const m = mount({ reduced: true, script: [coins(10), skin()] });
    m.hold();
    m.clock.advance(m.cfg.autoFireGapReducedMs);
    expect(m.q('marble-pocket-mark')).not.toBeNull();
    m.clock.advance(m.cfg.autoFireGapReducedMs * 3);
    expect(m.shoot).toHaveBeenCalledTimes(2);
    expect(m.q('marble-reveal')).not.toBeNull();
  });
});
