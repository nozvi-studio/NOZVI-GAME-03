// @vitest-environment happy-dom
// Small things of the skin reveal a player would notice, which the flow tests do not see.
import { afterEach, describe, expect, it, vi } from 'vitest';
import balance from '../../../config/balance.json';
import { openReveal, openSkinReveal, type RevealCard } from '../../../src/game/dom/reveal/skinReveal';
import { t } from '../../../src/game/text';
import { FakeClock } from './fakeClock';

const FX = balance.ui.marble;
const TUNE = balance.ui.skinReveal;
const LAND = FX.landEggDelayMs + FX.landEggMs;
afterEach(() => { vi.restoreAllMocks(); document.body.replaceChildren(); });

const skin: RevealCard = { kind: 'skin', skinId: 'ginger', rarity: 'common' };
const dup: RevealCard = { kind: 'duplicate', skinId: 'ginger', rarity: 'common', amount: 25 };

function base() {
  const host = document.createElement('div'); document.body.appendChild(host);
  const clock = new FakeClock();
  const onClose = vi.fn(), onCue = vi.fn();
  const opts = {
    host, reduced: false, clock, t, haloSpinMs: FX.haloSpinMs, boomMs: FX.boomMs, eggTapShakeMs: FX.eggTapShakeMs, eggTaps: FX.eggTaps,
    fx: FX, tune: TUNE, onSound: () => {}, onCue, onClose,
  };
  const q = (qa: string) => host.querySelector<HTMLElement>(`[data-qa="marble-reveal${qa}"]`);
  return { host, clock, opts, onClose, q };
}
function egg(card: RevealCard) {
  const r = base();
  openReveal({ ...r.opts, card, splitMs: FX.revealSplitMs, eggIdleBobMs: FX.eggIdleBobMs, onPop: () => {}, onCoins: () => {}, onEquip: () => {} });
  return r;
}
function bought() {
  const r = base();
  openSkinReveal({ ...r.opts, skinId: 'ginger', rarity: 'common' });
  return r;
}
const enter = (node: HTMLElement) => node.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));

describe('the skin reveal, details', () => {
  it('MM-R52 the skin stays hidden until the BOOM', () => {
    const r = egg(skin);
    r.clock.advance(LAND);
    expect(r.host.querySelector<HTMLElement>('.mm-reveal-hero')!.hidden).toBe(true);
    expect(bought().host.querySelector<HTMLElement>('.mm-reveal-hero')!.hidden).toBe(true);
  });
  it('META3-R49 a duplicate is announced with its name line, the OWNED stamp and the +N', () => {
    expect(egg(dup).q('')!.getAttribute('aria-describedby')).toBe('mm-reveal-name mm-reveal-owned mm-reveal-plus');
  });
  it('META3-R41 a bought skin shows the button as already done', () => {
    const classes = bought().q('-equip')!.classList;
    expect([classes.contains('is-done'), classes.contains('is-close')]).toEqual([true, true]);
    expect(egg(skin).q('-equip')!.classList.contains('is-done')).toBe(false);
  });
  it('MM-R59 a skip removes the BOOM flash from the final state', () => {
    const r = bought();
    r.clock.advance(TUNE.introPauseMs + TUNE.shakePauseMs + TUNE.buildUpMs);
    expect(r.host.querySelector('.mm-reveal-boom')).not.toBeNull();
    r.q('')!.click();
    expect(r.host.querySelector('.mm-reveal-boom')).toBeNull();
  });
  it('MM-R63 Enter on a button is the button\'s own: it does not also close the reveal', () => {
    const r = bought();
    r.q('')!.click();
    r.q('')!.click(); // skip the build-up, then the burst: the buttons are in
    enter(r.q('-equip')!);
    r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).not.toHaveBeenCalled();
  });
  it('MM-R62 MM-R64 measured points are turned into layout px when the UI host scales the stage', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(200); // the overlay is 400 px on screen: scale 2
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const w = this.classList.contains('mm-reveal-spot') ? 100 : 400;
      return { left: 0, top: 0, width: w, height: w, right: w, bottom: w, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
    });
    const r = base();
    openReveal({
      ...r.opts, card: skin, splitMs: FX.revealSplitMs, eggIdleBobMs: FX.eggIdleBobMs, origin: () => ({ x: 100, y: 300 }),
      onPop: () => {}, onCoins: () => {}, onEquip: () => {},
    });
    const stage = r.host.querySelector<HTMLElement>('.mm-reveal-egg-stage')!;
    expect([stage.style.getPropertyValue('--mm-arc-dx'), stage.style.getPropertyValue('--mm-arc-dy')]).toEqual(['75px', '275px']);
  });
});
