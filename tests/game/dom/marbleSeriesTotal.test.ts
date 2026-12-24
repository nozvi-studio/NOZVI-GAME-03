// @vitest-environment happy-dom
// MM-R80..R86 the total of a series: one label under the machine that grows with the series and never bothers a single marble.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { simulateShot } from '../../../src/game/marble/marbleSim';
import { t } from '../../../src/game/text';
import { cleanUp, fakeShot, mount, type MountOpts, type Mounted, type Reward, visibility } from './marbleMultiShotHarness';

vi.mock('../../../src/game/marble/marbleSim', async importOriginal => ({
  ...(await importOriginal<typeof import('../../../src/game/marble/marbleSim')>()),
  simulateShot: vi.fn(),
}));
beforeEach(() => { vi.mocked(simulateShot).mockImplementation(slot => fakeShot(slot)); });
afterEach(cleanUp);

const coins = (amount: number, slot = amount === 25 ? 1 : 0): Reward => ({ slot, reward: { kind: 'coins', amount } });
const skin = (skinId = 'ginger'): Reward => ({ slot: 2, reward: { kind: 'skin', skinId, rarity: 'common' } });
const duplicate = (amount = 25): Reward => ({ slot: 2, reward: { kind: 'duplicate', rarity: 'common', amount } });
const tens = (n: number): Reward[] => Array.from({ length: n }, () => coins(10));

/** happy-dom has no layout; the coin flight needs one. */
const withLayout = (): void => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 40, 20));
};
const label = (m: Mounted) => m.q('marble-total')!;
const shown = (m: Mounted) => !label(m).hidden && !label(m).classList.contains('is-aside');
const value = (m: Mounted) => (m.q('marble-total-value')!.hidden ? '' : m.text('marble-total-value'));
const marblesItem = (m: Mounted) => (m.q('marble-total-marbles')!.hidden ? '' : m.text('marble-total-marbles'));
const skinsItem = (m: Mounted) => (m.q('marble-total-skins')!.hidden ? '' : m.text('marble-total-skins'));
const scale = (m: Mounted) => Number(label(m).style.getPropertyValue('--mm-total-scale') || 1);
const bumps = (m: Mounted) => [...label(m).querySelector('.mm-total-box')!.classList].filter(c => /^is-(bump|pop)/.test(c));
const flying = (m: Mounted) => m.all('marble-total-coin').length;
const counter = (m: Mounted) => m.q('marble-coins')!;

/** Until no marble is left in the air; no time passes after the last landing but the frame it landed in. */
const landAll = (m: Mounted): void => {
  for (let i = 0; i < 600 && !m.q('marble-dots')!.hidden; i++) m.clock.advance(16);
};
/** Fires `n` marbles, one per `gapMs`. */
const fire = (m: Mounted, n: number, gapMs = 16): void => {
  for (let i = 0; i < n; i++) { m.tap(); m.clock.advance(gapMs); }
};
function series(n: number, opts: MountOpts = {}): Mounted {
  const m = mount({ script: tens(n), ...opts });
  fire(m, n);
  landAll(m);
  return m;
}

describe('MM-R80 one marble', () => {
  it('MM-R80 one marble: no label and no coins at any time, the result only for a screen reader', () => {
    withLayout();
    const m = mount({ script: [coins(25)] });
    m.tap();
    for (let i = 0; i < 120; i++) {
      m.clock.advance(32);
      expect([label(m).hidden, flying(m)]).toEqual([true, 0]);
    }
    const result = m.q('marble-result')!;
    expect(result.textContent).toBe('+25 coins');
    expect(result.getAttribute('role')).toBe('status');
    expect(result.classList.contains('d4-sr-only')).toBe(true);
  });
  it('MM-R80 one Mystery marble, new skin or duplicate: no label, the reveal was its answer', () => {
    for (const reward of [skin(), duplicate(25)]) {
      const m = mount({ script: [reward] });
      m.tap();
      m.clock.advance(1200);
      m.openEgg();
      expect(label(m).hidden).toBe(true);
      m.closeReveal();
      m.clock.advance(m.balance.ui.marble.dupAutoCloseMs + 500);
      expect(label(m).hidden).toBe(true);
      expect(m.text('marble-result')).not.toBe('');
      cleanUp();
    }
  });
});

describe('MM-R81 the running total', () => {
  it('MM-R81 two marbles: it appears with the second landing and shows what has landed', () => {
    const m = mount({ script: [coins(25), coins(10)] });
    m.tap();
    m.clock.advance(320);
    m.tap();
    m.clock.advance(560); // the first is down
    expect(m.lit()).toEqual([1]);
    expect(label(m).hidden).toBe(true);
    landAll(m);
    expect(shown(m)).toBe(true);
    expect(value(m)).toBe('+35');
    expect([marblesItem(m), skinsItem(m)]).toEqual(['', '']);
    expect(label(m).classList.contains('is-big')).toBe(false);
    expect(scale(m)).toBe(1);
  });
  it('MM-R81 it counts up with every further landing and is not read out', () => {
    const m = mount({ script: [coins(25), coins(10), coins(25), coins(10)] });
    fire(m, 4, 320);
    const seen = new Set<string>();
    for (let i = 0; i < 200 && !m.q('marble-dots')!.hidden; i++) {
      m.clock.advance(16);
      if (shown(m)) seen.add(value(m));
      expect(m.text('marble-result') === '' || m.q('marble-dots')!.hidden).toBe(true); // no text per landing
    }
    expect([...seen]).toEqual(['+35', '+60', '+70']);
    expect(label(m).getAttribute('aria-hidden')).toBe('true');
    expect(m.text('marble-result')).toBe('+70 coins');
  });
  it('MM-R81 two landings in one frame count both', () => {
    const m = mount({ script: [coins(25), coins(10)] });
    m.tap(); m.tap();
    visibility('hidden');
    visibility('visible');
    expect(value(m)).toBe('+35');
  });
});

describe('MM-R82 the big total', () => {
  it('MM-R82 four marbles stay small: no growth, no marble count', () => {
    const m = series(4);
    expect(value(m)).toBe('+40');
    expect(label(m).classList.contains('is-big')).toBe(false);
    expect([scale(m), marblesItem(m), bumps(m)]).toEqual([1, '', []]);
  });
  it('MM-R82 five marbles: grows one step, pops into the total with the marble picture and "×5"', () => {
    const m = series(5);
    const cfg = m.balance.ui.marble;
    expect(value(m)).toBe('+50');
    expect(label(m).classList.contains('is-big')).toBe(true);
    expect(label(m).classList.contains('is-final')).toBe(true);
    expect(scale(m)).toBeCloseTo(1 + cfg.sumGrowStep);
    expect(marblesItem(m)).toBe('×5');
    expect(m.q('marble-total-marbles')!.querySelector('img')!.getAttribute('src')).toContain('marble.webp');
    expect(bumps(m)).toHaveLength(1);
    expect(bumps(m)[0]).toMatch(/^is-pop/);
  });
  it('MM-R82 ten marbles grow a step with each landing from the fifth, and say "×10"', () => {
    const m = mount({ script: tens(10) });
    fire(m, 10); // all in the air: the loop below sees every landing
    const steps: number[] = [];
    for (let i = 0; i < 400 && !m.q('marble-dots')!.hidden; i++) {
      m.clock.advance(16);
      if (shown(m) && steps.at(-1) !== scale(m)) steps.push(scale(m));
    }
    expect(steps.map(s => Math.round(s * 100))).toEqual([100, 104, 108, 112, 116, 120, 124]);
    expect([value(m), marblesItem(m)]).toEqual(['+100', '×10']);
  });
  it('MM-R82 a running big total bounces lightly at each landing', () => {
    const m = mount({ script: tens(7) });
    fire(m, 7, 200);
    const names: string[] = [];
    for (let i = 0; i < 300 && !m.q('marble-dots')!.hidden; i++) {
      m.clock.advance(16);
      if (!m.q('marble-dots')!.hidden && bumps(m)[0] && names.at(-1) !== bumps(m)[0]) names.push(bumps(m)[0]!);
    }
    expect(names).toEqual(['is-bump-a', 'is-bump-b']); // fifth and sixth landing; two names, so it starts again
  });
  it('MM-R82 a held stream of more than ten is one series with one final line, its growth stopping at sumGrowMax', () => {
    const m = mount({ script: tens(18), leave: 18 }); // past the 14th landing the maximum holds
    m.play.mockClear();
    m.hold();
    let finals = 0, was = false;
    for (let i = 0; i < 600 && (m.shoot.mock.calls.length < 18 || !m.q('marble-dots')!.hidden); i++) {
      m.clock.advance(16);
      const now = label(m).classList.contains('is-final');
      if (now && !was) finals++;
      was = now;
      expect(m.text('marble-result') === '' || m.q('marble-dots')!.hidden).toBe(true);
    }
    m.release();
    expect(finals).toBe(1);
    expect([value(m), marblesItem(m)]).toEqual(['+180', '×18']);
    expect(scale(m)).toBe(m.balance.ui.marble.sumGrowMax);
    expect(m.play.mock.calls.filter(c => c[0] !== 'idle')).toHaveLength(1);
  });
  it('MM-R82 running out of marbles ends the series with its final line, no notice', () => {
    const m = mount({ script: tens(6), leave: 6 });
    m.hold();
    landAll(m);
    expect([value(m), marblesItem(m)]).toEqual(['+60', '×6']);
    expect(m.text('marble-toast')).toBe('');
  });
});

describe('MM-R83 coins to the counter', () => {
  it('MM-R83 a big total sends sumCoinCount coins to the counter, which pulses; its number does not change', () => {
    withLayout();
    const m = mount({ script: tens(5) });
    const base = m.shownCoins();
    fire(m, 5);
    landAll(m);
    const cfg = m.balance.ui.marble;
    m.clock.advance(cfg.sumCoinStaggerMs * cfg.sumCoinCount);
    expect(flying(m)).toBe(cfg.sumCoinCount);
    expect(m.root.querySelector('.mm-total-coins')!.getAttribute('aria-hidden')).toBe('true');
    expect(counter(m).classList.contains('is-pulse')).toBe(false);
    m.clock.advance(cfg.sumCoinFlyMs);
    expect(flying(m)).toBe(0);
    expect(counter(m).classList.contains('is-pulse')).toBe(true);
    m.clock.advance(cfg.sumBigStayMs + cfg.sumFadeMs);
    expect(counter(m).classList.contains('is-pulse')).toBe(false);
    expect(m.shownCoins()).toBe(base + 50);
  });
  it('MM-R83 with the dock up its coin pill is the counter: the coins fly there and it pulses', () => {
    const pill = document.body.appendChild(document.createElement('span'));
    pill.innerHTML = '<span data-qa="nav-coins">0</span>';
    // the screen's own counter is not drawn while the dock is up
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this.getAttribute('data-qa') === 'marble-coins') return new DOMRect(0, 0, 0, 0);
      return this === pill ? new DOMRect(200, 5, 20, 10) : new DOMRect(10, 20, 40, 20);
    });
    const m = series(5);
    const coin = m.q('marble-total-coin')!;
    expect(coin.style.getPropertyValue('--mm-coin-dx')).toBe('180px');
    m.clock.advance(m.cfg.sumCoinFlyMs);
    expect(pill.classList.contains('is-pulse')).toBe(true);
    m.tap();
    expect(pill.classList.contains('is-pulse')).toBe(false);
  });
  it('MM-R83 a small total sends no coins', () => {
    withLayout();
    const m = series(4);
    m.clock.advance(100);
    expect(flying(m)).toBe(0);
  });
});

describe('MM-R84 never in the way', () => {
  it('MM-R84 a small total stays sumStayMs after the last landing, then fades and goes', () => {
    const m = series(2);
    const cfg = m.balance.ui.marble;
    m.clock.advance(cfg.sumStayMs - 32);
    expect(label(m).classList.contains('is-out')).toBe(false);
    m.clock.advance(32);
    expect(label(m).classList.contains('is-out')).toBe(true);
    expect(label(m).hidden).toBe(false);
    m.clock.advance(cfg.sumFadeMs);
    expect(label(m).hidden).toBe(true);
    expect(m.clock.pending()).toBe(0);
  });
  it('MM-R84 a big total stays sumBigStayMs', () => {
    const m = series(5);
    const cfg = m.balance.ui.marble;
    m.clock.advance(cfg.sumBigStayMs - 32);
    expect([label(m).hidden, label(m).classList.contains('is-out')]).toEqual([false, false]);
    m.clock.advance(32 + cfg.sumFadeMs);
    expect(label(m).hidden).toBe(true);
  });
  it('MM-R84 the next press removes a finished total at once, in mid-flight of its coins', () => {
    for (const wait of [0, 200]) {
      withLayout();
      const m = mount({ script: tens(6) });
      fire(m, 5);
      landAll(m);
      m.clock.advance(wait);
      if (wait) expect(flying(m)).toBeGreaterThan(0);
      m.tap();
      expect([label(m).hidden, flying(m), counter(m).classList.contains('is-pulse')]).toEqual([true, 0, false]);
      expect(m.text('marble-result')).toBe('');
      m.clock.advance(400);
      expect([label(m).hidden, flying(m)]).toEqual([true, 0]); // no coin of the old series comes late
      landAll(m);
      expect([label(m).hidden, m.text('marble-result')]).toEqual([true, '+10 coins']); // the new series has one marble
      cleanUp();
    }
  });
  it('MM-R84 a new series after a big one starts small again', () => {
    const m = series(6, { script: [...tens(6), coins(25), coins(25)] });
    fire(m, 2);
    landAll(m);
    expect([value(m), scale(m), marblesItem(m), bumps(m)]).toEqual(['+50', 1, '', []]);
    expect(label(m).classList.contains('is-big')).toBe(false);
  });
  it('MM-R84 the label takes no taps, has no control in it and sits in the band of the result line', () => {
    const m = series(5);
    expect(label(m).querySelector('button, a, [tabindex]')).toBeNull();
    expect(label(m).parentElement).toBe(m.q('marble-result')!.parentElement);
    const css = readFileSync('src/game/dom/styles/marbleTotal.css', 'utf8');
    expect(css).toMatch(/\.mm-total \{[^}]*pointer-events: none/);
    // over the whole screen, not in its flow: `.d4-screen > *` would set it `position: relative`
    expect(css).toMatch(/\.d4-screen\.mm-screen > \.mm-total-coins \{[^}]*position: absolute[^}]*inset: 0[^}]*pointer-events: none/);
    expect(css).toMatch(/\.mm-total-box \{[^}]*transform-origin: 50% 0/); // it grows away from the machine
  });
});

describe('MM-R85 eggs', () => {
  it('MM-R85 the running total stays while marbles land; duplicates join as their eggs open; the final line comes after the last', () => {
    const m = mount({ script: [coins(10), duplicate(25), coins(10)] });
    fire(m, 3);
    landAll(m);
    expect([shown(m), value(m), label(m).classList.contains('is-final')]).toEqual([true, '+20', false]);
    m.clock.advance(m.cfg.eggLeadMs);
    expect([value(m), label(m).classList.contains('is-final')]).toEqual(['+20', false]);
    m.openEgg();
    m.clock.advance(m.balance.ui.marble.dupAutoCloseMs + m.balance.ui.marble.dupFadeMs);
    expect([value(m), label(m).classList.contains('is-final'), skinsItem(m)]).toEqual(['+45', true, '']);
  });
  it('MM-R85 the running total takes a duplicate as soon as its egg is closed, before the next one', () => {
    const m = mount({ script: [coins(10), duplicate(25), skin('pup')] });
    fire(m, 3);
    landAll(m);
    expect(value(m)).toBe('+10');
    m.clock.advance(m.cfg.eggLeadMs);
    m.openEgg();
    m.clock.advance(m.balance.ui.marble.dupAutoCloseMs + m.balance.ui.marble.dupFadeMs);
    expect(m.q('marble-reveal')).not.toBeNull();
    expect([value(m), label(m).classList.contains('is-final')]).toEqual(['+35', false]);
  });
  it('MM-R85 new skins stand beside the coins as the skin picture with their number', () => {
    const m = mount({ script: [coins(10), skin('pup'), duplicate(25), skin('ginger'), coins(10)] });
    fire(m, 5);
    landAll(m);
    m.clock.advance(m.cfg.eggLeadMs);
    m.openEgg(); m.closeReveal();
    m.openEgg(); m.clock.advance(m.balance.ui.marble.dupAutoCloseMs + m.balance.ui.marble.dupFadeMs);
    m.openEgg(); m.closeReveal();
    expect([value(m), marblesItem(m), skinsItem(m)]).toEqual(['+45', '×5', '×2']);
    expect(m.q('marble-total-skins')!.querySelector('img')!.getAttribute('src')).toContain('/ui/nav/skins.webp');
    expect(m.text('marble-result')).toBe(t('marble.result.coins', { n: 45 }));
  });
  it('MM-R85 only skins: no coins are written and none fly, the skins stand alone', () => {
    withLayout();
    const m = mount({ script: [skin('pup'), skin('ginger')] });
    fire(m, 2);
    landAll(m);
    expect(label(m).hidden).toBe(true); // nothing to total yet
    m.clock.advance(m.cfg.eggLeadMs);
    m.openEgg(); m.closeReveal();
    m.openEgg(); m.closeReveal();
    expect([shown(m), value(m), marblesItem(m), skinsItem(m)]).toEqual([true, '', '', '×2']);
    expect(flying(m)).toBe(0);
  });
});

describe('MM-R84 the dialog, the notice, the hidden tab and leaving', () => {
  it('MM-R82 a dialog opened in mid-series does not stop the total', () => {
    const m = mount({ script: tens(5) });
    fire(m, 5, 100);
    m.q('marble-info')!.click();
    landAll(m);
    expect([value(m), marblesItem(m)]).toEqual(['+50', '×5']);
  });
  it('MM-R84 the "no marbles" notice after a series takes the place of the finished total and its coins', () => {
    withLayout();
    const m = mount({ script: tens(5), leave: 5 });
    fire(m, 5);
    landAll(m);
    m.clock.advance(100);
    expect(flying(m)).toBeGreaterThan(0);
    m.tap();
    expect(m.text('marble-toast')).toBe(t('marble.noMarbles'));
    expect([label(m).hidden, flying(m)]).toEqual([true, 0]);
    m.clock.advance(m.cfg.toastMs + 500);
    expect(label(m).hidden).toBe(true);
  });
  it('MM-R84 the notice in mid-series hides the running total, and the final line waits for it to go', () => {
    const m = mount({ script: tens(5), leave: 5 });
    fire(m, 5);
    expect(shown(m)).toBe(false);
    m.clock.advance(100);
    m.tap(); // no marble left, four still in the air
    expect(m.text('marble-toast')).toBe(t('marble.noMarbles'));
    landAll(m);
    expect(m.text('marble-toast')).not.toBe('');
    expect(shown(m)).toBe(false);
    m.clock.advance(m.cfg.toastMs);
    expect(m.text('marble-toast')).toBe('');
    expect([shown(m), value(m), marblesItem(m)]).toEqual([true, '+50', '×5']);
    m.clock.advance(m.cfg.sumBigStayMs + m.cfg.sumFadeMs);
    expect(label(m).hidden).toBe(true);
  });
  it('MM-R82 coming back to a hidden tab shows the final line, with one pop and no bounce left over', () => {
    const m = mount({ script: tens(6) });
    fire(m, 6, 48);
    visibility('hidden');
    m.clock.advance(5000);
    expect(label(m).hidden).toBe(true);
    visibility('visible');
    expect([value(m), marblesItem(m)]).toEqual(['+60', '×6']);
    expect(bumps(m)).toHaveLength(1);
    expect(bumps(m)[0]).toMatch(/^is-pop/);
  });
  it('MM-R84 leaving at every stage leaves no label, coin, pulse or timer', () => {
    withLayout();
    const stages: [string, (m: Mounted) => void][] = [
      ['in the air', m => m.clock.advance(100)],
      ['running total', m => { for (let i = 0; i < 100 && label(m).hidden; i++) m.clock.advance(16); }],
      ['coins flying', m => { landAll(m); m.clock.advance(100); }],
      ['counter pulsing', m => { landAll(m); m.clock.advance(600); }],
      ['fading', m => { landAll(m); m.clock.advance(m.cfg.sumBigStayMs + 50); }],
    ];
    for (const [name, to] of stages) {
      const m = mount({ script: tens(8) });
      fire(m, 8, 48);
      to(m);
      const el = label(m), chip = counter(m);
      m.cleanup();
      m.cleanup();
      expect(m.clock.pending(), name).toBe(0);
      expect(el.hidden, name).toBe(true);
      expect(chip.classList.contains('is-pulse'), name).toBe(false);
      expect(document.querySelector('[data-qa="marble-total-coin"]'), name).toBeNull();
      cleanUp();
      withLayout();
    }
  });
});

describe('MM-R86 Reduce Motion', () => {
  it('MM-R86 one tap: the pocket answers, no label', () => {
    withLayout();
    const m = mount({ reduced: true, script: [coins(25)] });
    m.tap();
    m.clock.advance(m.cfg.landingLightMs + 100);
    expect([label(m).hidden, flying(m)]).toEqual([true, 0]);
    expect(m.text('marble-result')).toBe('+25 coins');
  });
  it('MM-R86 taps within the light time: the number changes in place, then one final line that fades', () => {
    withLayout();
    const m = mount({ reduced: true, script: tens(6) });
    for (let i = 0; i < 6; i++) {
      m.tap();
      m.clock.advance(300);
      if (i >= 1) expect(value(m)).toBe(`+${(i + 1) * 10}`);
      expect([scale(m), bumps(m), flying(m), m.text('marble-result')]).toEqual([1, [], 0, '']);
    }
    m.clock.advance(m.cfg.landingLightMs);
    expect([value(m), marblesItem(m), scale(m), bumps(m), flying(m)]).toEqual(['+60', '×6', 1, [], 0]);
    expect(m.text('marble-result')).toBe('+60 coins');
    m.clock.advance(m.cfg.sumBigStayMs + m.cfg.sumFadeMs);
    expect(label(m).hidden).toBe(true);
  });
  it('MM-R86 a hold is one series with one final line', () => {
    const m = mount({ reduced: true, script: tens(5), leave: 5 });
    m.hold();
    m.clock.advance(m.cfg.autoFireGapReducedMs * 4);
    expect([value(m), label(m).classList.contains('is-final')]).toEqual(['+50', false]);
    m.clock.advance(m.cfg.landingLightMs);
    expect([value(m), marblesItem(m), label(m).classList.contains('is-final')]).toEqual(['+50', '×5', true]);
  });
  it('MM-R86 the CSS keeps a Reduce Motion label still and leaves it its fade', () => {
    const css = readFileSync('src/game/dom/styles/marbleTotal.css', 'utf8');
    expect(css).toMatch(/\.reduced-motion \.mm-total-box \{[^}]*animation: none[^}]*transform: none/);
    expect(css).toMatch(/\.mm-total\.is-out \{[^}]*opacity: 0/);
  });
});
