// @vitest-environment happy-dom
// MM-R70..R79 several marbles at once: firing, the limit, the answer to every landing, the sum and the Mystery queue.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MODEL_CHANGED } from '../../../src/game/dom/screenEvents';
import { simulateShot } from '../../../src/game/marble/marbleSim';
import { t } from '../../../src/game/text';
import {
  bumperShot, cleanUp, eggNames, fakeShot, mount, ptr, type Reward, visibility,
} from './marbleMultiShotHarness';

vi.mock('../../../src/game/marble/marbleSim', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../src/game/marble/marbleSim')>()),
  simulateShot: vi.fn(),
}));
beforeEach(() => { vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot)); });
afterEach(cleanUp);

const coins = (amount: number, slot = amount === 25 ? 1 : 0): Reward => ({ slot, reward: { kind: 'coins', amount } });
const skin = (skinId = 'ginger'): Reward => ({ slot: 2, reward: { kind: 'skin', skinId, rarity: 'common' } });
const duplicate = (amount = 25): Reward => ({ slot: 2, reward: { kind: 'duplicate', rarity: 'common', amount } });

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
    expect(row.getAttribute('aria-hidden')).toBe('true');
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
  it('MM-R71 a held button waits at the limit without shaking and goes on when a marble has landed', () => {
    const m = mount({ cfg: { maxInFlight: 3 } });
    m.hold();
    for (let i = 0; i < 2; i++) m.clock.advance(m.cfg.holdRepeatMs);
    expect(m.shoot).toHaveBeenCalledTimes(3);
    m.clock.advance(m.cfg.holdRepeatMs * 2);
    expect(m.shoot).toHaveBeenCalledTimes(3);
    expect([...m.push.classList].filter(c => c.startsWith('is-full'))).toEqual([]);
    m.clock.advance(1200);
    expect(m.shoot.mock.calls.length).toBeGreaterThan(3);
    expect(m.all('marble-ball')).toHaveLength(3); // MM-R79 a fixed pool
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
    const m = mount({ script: [coins(10), coins(25), duplicate(25), coins(10)] });
    const base = m.shownCoins();
    const gap = 600; // longer than the counter's own count-up, shorter than a flight
    for (let i = 0; i < 4; i++) { m.tap(); m.clock.advance(gap); if (i === 0) expect(m.shownCoins()).toBe(base); }
    // the last shot was fired at 3 * gap; marble 1 and 2 have landed long ago
    expect(m.shownCoins()).toBe(base + 35);
    m.clock.advance(gap);
    expect(m.shownCoins()).toBe(base + 45); // the egg is not open: its 25 stay out
    m.openEgg();
    m.clock.advance(m.balance.ui.marble.dupAutoCloseMs + m.balance.ui.marble.dupFadeMs + 500);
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
  it('MM-R74 landings in one pocket within mergeMs become one "+25 ×2"; later than that they are two', () => {
    for (const [frames, expected] of [[10, ['+25×2']], [11, ['+25', '+25']]] as const) {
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
    expect(m.q('marble-plus')!.dataset.marbles).toBe('3');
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
  it('MM-R75 a single marble reads as before, and the next series starts from an empty line', () => {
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
  it('MM-R76 a Mystery in a stream stops firing, keeps a "?", lets the others land, then opens its egg', () => {
    const m = mount({ script: [skin(), coins(10), coins(10), coins(10), coins(10), coins(10), coins(10), coins(10), coins(10)] });
    m.hold();
    for (let i = 0; i < 200 && !m.q('marble-pocket-mark'); i++) m.clock.advance(16);
    const fired = m.shoot.mock.calls.length;
    expect(fired).toBeGreaterThan(3);
    expect(m.text('marble-pocket-mark')).toBe('?');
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
    m.clock.advance(m.cfg.eggLeadMs);
    expect(m.q('marble-reveal')).not.toBeNull();
    expect(m.shoot).toHaveBeenCalledTimes(fired);
  });
  it('MM-R76 two Mystery marbles in the pocket show "?×2"', () => {
    const m = mount({ script: [skin(), skin('pup')] });
    m.tap(); m.tap();
    m.clock.advance(1250);
    expect(m.text('marble-pocket-mark')).toBe('?×2');
  });
  it('MM-R76 eggs open one after another in the order of the shots; focus, counter and line once after the last', () => {
    // the second marble lands before the first one
    const m = mount({ script: [skin('pup'), duplicate(25), skin('ginger'), coins(10)], frames: [30, 10, 10, 10] });
    const base = m.shownCoins();
    const focus = vi.spyOn(m.push, 'focus');
    for (let i = 0; i < 4; i++) { m.tap(); m.clock.advance(32); }
    m.settle();
    const names = eggNames(m);
    expect(names).toEqual([t('skin.pup.name'), 'duplicate', t('skin.ginger.name')]);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(m.q('marble-pocket-mark')).toBeNull();
    expect(m.shownCoins()).toBe(base + 35);
    expect(m.text('marble-result')).toBe('+35 coins');
    expect(m.push.getAttribute('aria-disabled')).toBe('false');
    expect(m.play.mock.calls.filter(c => c[0] === 'celebrate')).toHaveLength(1);
  });
  it('MM-R75 a single Mystery marble reads as before', () => {
    const m = mount({ script: [skin()] });
    m.tap();
    m.clock.advance(1200);
    expect(m.q('marble-reveal')).not.toBeNull(); // no beat for one marble
    m.openEgg();
    m.closeReveal();
    expect(m.text('marble-result')).toBe(`New skin: ${t('skin.ginger.name')}`);
    expect(m.play.mock.calls.filter(c => c[0] === 'celebrate')).toHaveLength(0);
  });
});

describe('MM-R77 leaving and the hidden tab', () => {
  it('MM-R77 coming back lands every marble at once: one answer per pocket, one sound, the sum', () => {
    const m = mount({ script: [coins(25), coins(10), coins(25), coins(25), coins(10)] });
    for (let i = 0; i < 5; i++) { m.tap(); m.clock.advance(48); }
    m.tap(); // a sixth whose path is still waiting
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
    m.clock.advance(m.cfg.eggLeadMs);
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
  it('MM-R78 Reduce Motion: each press answers at once; the sum runs on and the mascot answers once', () => {
    const m = mount({ reduced: true, script: [coins(25), coins(25), coins(10)] });
    m.play.mockClear();
    m.tap();
    expect(m.lit()).toEqual([1]);
    expect(m.pluses()).toEqual(['+25']);
    expect(m.q('marble-dots')!.hidden).toBe(true);
    m.clock.advance(400);
    m.tap();
    expect(m.text('marble-result')).toBe('+50 coins');
    m.clock.advance(400);
    m.tap();
    expect(m.text('marble-result')).toBe('+60 coins');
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
    expect(m.text('marble-result')).toBe('+20 coins');
    m.release();
    ptr(m.push, 'pointerup');
  });
  it('MM-R78 Reduce Motion: a Mystery stops the hold and its egg follows the earlier answers', () => {
    const m = mount({ reduced: true, script: [coins(10), skin()] });
    m.hold();
    m.clock.advance(m.cfg.autoFireGapReducedMs);
    expect(m.text('marble-pocket-mark')).toBe('?');
    m.clock.advance(m.cfg.autoFireGapReducedMs * 3);
    expect(m.shoot).toHaveBeenCalledTimes(2);
    expect(m.q('marble-reveal')).not.toBeNull();
  });
});
