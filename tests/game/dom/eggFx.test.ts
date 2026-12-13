// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { createEggFx, type EggFxCfg, type EggFxRarity } from '../../../src/game/dom/screens/eggFx';
import { FakeClock } from './fakeClock';

const CFG: EggFxCfg = {
  tapShakePx: 3, boomShakePx: 10, chipsPerTap: 3, preBoomMs: 400, flashMs: 220, shockwaveMs: 600, raysMs: 9000,
  particleCount: 24, particleLifeMs: 900, boomShakeMs: 420, nameSlamMs: 380, rareParticleBonus: 12, eggTaps: 3, eggTapShakeMs: 320,
};
afterEach(() => document.body.replaceChildren());
function setup(rarity: EggFxRarity = 'common') {
  const overlay = document.createElement('div');
  const spot = document.createElement('div');
  overlay.appendChild(spot);
  document.body.appendChild(overlay);
  const clock = new FakeClock();
  const fx = createEggFx({ overlay, spot, clock, cfg: CFG, rarity });
  const all = (qa: string) => Array.from(overlay.querySelectorAll<HTMLElement>(`[data-qa="${qa}"]`));
  return { overlay, spot, clock, fx, all };
}

describe('MM-R58 per-tap build-up', () => {
  it('MM-R58 a tap shakes the reveal layer (stronger each tap), spawns chips, a ray leak and a backdrop dim step', () => {
    const { overlay, fx, all } = setup();
    fx.tap(1);
    expect(overlay.classList.contains('is-fx-shake')).toBe(true);
    expect(overlay.style.getPropertyValue('--mm-shake-px')).toBe(`${CFG.tapShakePx}px`);
    expect(all('marble-fx-particle')).toHaveLength(CFG.chipsPerTap);
    expect(all('marble-fx-dim')[0]?.dataset.step).toBe('1');
    expect(all('marble-fx-leak')[0]?.dataset.step).toBe('1');
    fx.tap(3);
    expect(overlay.style.getPropertyValue('--mm-shake-px')).toBe(`${CFG.tapShakePx * 3}px`);
    expect(all('marble-fx-dim')).toHaveLength(1);
    expect(all('marble-fx-dim')[0]?.dataset.step).toBe('3');
    expect(all('marble-fx-leak')[0]?.dataset.step).toBe('3');
  });
  it('MM-R58 the chips and the shake are cleaned up after their life; the dim and leak stay until the BOOM', () => {
    const { overlay, clock, fx, all } = setup();
    fx.tap(1);
    clock.advance(CFG.particleLifeMs);
    expect(all('marble-fx-particle')).toHaveLength(0);
    expect(overlay.classList.contains('is-fx-shake')).toBe(false);
    expect(all('marble-fx-dim')).toHaveLength(1);
    fx.boom();
    expect(all('marble-fx-dim')).toHaveLength(0);
    expect(all('marble-fx-leak')).toHaveLength(0);
  });
});

describe('MM-R61 polish', () => {
  it('MM-R61 a newer shake is not cut short by the older removal timer', () => {
    const { overlay, clock, fx } = setup();
    fx.preBoom(); // preBoomMs
    clock.advance(CFG.preBoomMs / 2);
    fx.boom(); // boomShakeMs from now
    clock.advance(CFG.preBoomMs / 2); // the old timer would have fired here
    expect(overlay.classList.contains('is-fx-shake')).toBe(true);
    clock.advance(CFG.boomShakeMs);
    expect(overlay.classList.contains('is-fx-shake')).toBe(false);
  });
  it('MM-R61 the slot is measured once: later shakes reuse the first measurement', () => {
    const { spot, fx, all } = setup();
    let left = 100;
    spot.getBoundingClientRect = () => ({ left, top: 50, width: 200, height: 200, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) });
    fx.tap(1);
    left = 120; // the shake moved the slot
    fx.boom();
    expect(all('marble-fx-rays')[0]?.parentElement?.style.getPropertyValue('--mm-fx-x')).toBe('200px');
  });
});

describe('MM-R59 pre-BOOM and BOOM', () => {
  it('MM-R59 the pre-BOOM is a hard shake that lasts preBoomMs', () => {
    const { overlay, clock, fx } = setup();
    fx.preBoom();
    expect(overlay.style.getPropertyValue('--mm-shake-px')).toBe(`${CFG.boomShakePx}px`);
    expect(overlay.style.getPropertyValue('--mm-shake-ms')).toBe(`${CFG.preBoomMs}ms`);
    clock.advance(CFG.preBoomMs - 1);
    expect(overlay.classList.contains('is-fx-shake')).toBe(true);
    clock.advance(1);
    expect(overlay.classList.contains('is-fx-shake')).toBe(false);
  });
  it('MM-R59 BOOM creates a flash, a shockwave, a blue ray fan and the particle burst, then removes the transient ones after their life', () => {
    const { overlay, clock, fx, all } = setup('common');
    fx.boom();
    expect(all('marble-fx-flash')).toHaveLength(1);
    expect(all('marble-fx-shockwave')).toHaveLength(1);
    expect((all('marble-fx-rays')[0] as HTMLImageElement).src).toMatch(/rays-blue\.png$/);
    expect(all('marble-fx-rays')[0]?.classList.contains('is-common')).toBe(true);
    expect(all('marble-fx-particle')).toHaveLength(CFG.particleCount);
    expect(overlay.style.getPropertyValue('--mm-shake-px')).toBe(`${CFG.boomShakePx * 2}px`);
    clock.advance(CFG.flashMs);
    expect(all('marble-fx-flash')).toHaveLength(0);
    clock.advance(CFG.shockwaveMs - CFG.flashMs);
    expect(all('marble-fx-shockwave')).toHaveLength(0);
    clock.advance(CFG.particleLifeMs);
    expect(all('marble-fx-particle')).toHaveLength(0);
    expect(overlay.classList.contains('is-fx-shake')).toBe(false);
    expect(all('marble-fx-rays')).toHaveLength(1); // the fan keeps turning behind the skin
    expect(clock.pending()).toBe(0);
  });
  it('MM-R59 a rare BOOM fans purple rays', () => {
    const { fx, all } = setup('rare');
    fx.boom();
    expect((all('marble-fx-rays')[0] as HTMLImageElement).src).toMatch(/rays-purple\.png$/);
    expect(all('marble-fx-rays')[0]?.classList.contains('is-rare')).toBe(true);
  });
});

describe('MM-R60 reveal burst', () => {
  it('MM-R60 a rare burst adds the RARE ribbon and rareParticleBonus more particles; a common one adds nothing', () => {
    const r = setup('rare');
    r.fx.boom(); r.fx.burst();
    expect(r.all('marble-fx-ribbon')).toHaveLength(1);
    expect(r.all('marble-fx-particle')).toHaveLength(CFG.particleCount + CFG.rareParticleBonus);
    r.fx.burst();
    expect(r.all('marble-fx-ribbon')).toHaveLength(1);
    const c = setup('common');
    c.fx.boom(); c.fx.burst();
    expect(c.all('marble-fx-ribbon')).toHaveLength(0);
    expect(c.all('marble-fx-particle')).toHaveLength(CFG.particleCount);
  });
  it('MM-R60 settle drops every transient node and timer but keeps the ribbon of a rare skin', () => {
    const r = setup('rare');
    r.fx.tap(1); r.fx.boom(); r.fx.settle();
    expect(r.all('marble-fx-particle')).toHaveLength(0);
    expect(r.all('marble-fx-flash')).toHaveLength(0);
    expect(r.all('marble-fx-ribbon')).toHaveLength(1);
    expect(r.clock.pending()).toBe(0);
    expect(r.overlay.classList.contains('is-fx-shake')).toBe(false);
    const c = setup('common');
    c.fx.boom(); c.fx.settle();
    expect(c.all('marble-fx-ribbon')).toHaveLength(0);
  });
});

describe('MM-R61 pooling and cleanup', () => {
  it('MM-R61 one particle pool: repeated bursts reuse the same sprites and never exceed the pool size', () => {
    const { clock, fx, all } = setup('rare');
    const seen = new Set<Element>();
    for (let i = 0; i < 4; i++) {
      fx.tap(1); fx.boom(); fx.burst();
      for (const n of all('marble-fx-particle')) seen.add(n);
      clock.advance(CFG.particleLifeMs);
    }
    expect(seen.size).toBeLessThanOrEqual(CFG.particleCount + CFG.rareParticleBonus + CFG.chipsPerTap * CFG.eggTaps);
    expect(all('marble-fx-particle')).toHaveLength(0);
  });
  it('MM-R61 dispose mid-anything removes every VFX node and leaves no timers', () => {
    const { overlay, clock, fx } = setup('rare');
    fx.tap(2); fx.boom(); fx.burst();
    fx.dispose();
    expect(overlay.querySelector('.mm-fx-layer')).toBeNull();
    expect(overlay.querySelector('[data-qa^="marble-fx"]')).toBeNull();
    expect(overlay.classList.contains('is-fx-shake')).toBe(false);
    expect(clock.pending()).toBe(0);
    clock.advance(10000);
    expect(overlay.querySelector('[data-qa^="marble-fx"]')).toBeNull();
  });
  it('MM-R61 the back layer sits before the slot and the front layer after it (rays behind the skin, flash above)', () => {
    const { overlay, spot, fx } = setup();
    fx.boom();
    expect(overlay.firstElementChild?.classList.contains('is-back')).toBe(true);
    expect(overlay.lastElementChild?.classList.contains('is-front')).toBe(true);
    expect(overlay.contains(spot)).toBe(true);
    expect(overlay.querySelector('.is-back')?.getAttribute('aria-hidden')).toBe('true');
  });
});
