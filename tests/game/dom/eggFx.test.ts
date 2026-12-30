// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { createEggFx, type EggFxCfg } from '../../../src/game/dom/reveal/eggFx';
import type { SkinTier } from '../../../src/meta';
import balance from '../../../config/balance.json';
import { FakeClock } from './fakeClock';

const CFG: EggFxCfg = { ...balance.ui.marble }; // the real tuning (all the ui.marble keys)
const POOL = CFG.particleCount + CFG.rareParticleBonus + CFG.chipsPerTap * CFG.eggTaps + CFG.sparkleCount + CFG.confettiCount + CFG.rareTapSparks * (CFG.eggTaps * (CFG.eggTaps + 1)) / 2; // MM-R61 24 for the shipped tuning, not 36
afterEach(() => document.body.replaceChildren());
function setup(tier: SkinTier = 'common') {
  const overlay = document.createElement('div');
  const spot = document.createElement('div');
  overlay.appendChild(spot);
  document.body.appendChild(overlay);
  const clock = new FakeClock();
  const fx = createEggFx({ overlay, spot, clock, cfg: CFG, tier, ribbonText: `name of ${tier}` });
  const all = (qa: string) => Array.from(overlay.querySelectorAll<HTMLElement>(`[data-qa="${qa}"]`));
  return { overlay, spot, clock, fx, all };
}

describe('MM-R58 per-tap build-up', () => {
  it('MM-R58 a tap shakes the reveal layer (stronger each tap), spawns chips, a ray leak and a backdrop dim step', () => {
    const { overlay, fx, all } = setup();
    fx.tap(1);
    expect(overlay.classList.contains('is-fx-shake')).toBe(true);
    expect(overlay.style.getPropertyValue('--mm-shake-px')).toBe(`${CFG.tapShakePx}px`);
    expect(all('marble-fx-particle')).toHaveLength(CFG.chipsPerTap); // a common tap throws chips only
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
  it('MM-R59 BOOM creates a flash, a shockwave, a green ray fan and the particle burst, then removes the transient ones after their life', () => {
    const { overlay, clock, fx, all } = setup('common');
    fx.boom();
    expect(all('marble-fx-flash')).toHaveLength(1);
    expect(all('marble-fx-shockwave')).toHaveLength(1);
    expect(all('marble-fx-shockcore')).toHaveLength(1); // MM-R68 a bright radial flash at the ring centre
    expect((all('marble-fx-rays')[0] as HTMLImageElement).src).toMatch(/rays-green\.webp$/);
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
  it.each([['rare', ['rays-purple.webp', 'rays-purple.webp']], ['epic', ['rays-gold.webp', 'rays-gold.webp']]] as const)('MM-R65 ECO-R22 the BOOM of a %s egg: a double shockwave, two fans in its colour that turn against each other, a harder shake, and the white overlay fades out instead of the flash', (tier, fans) => {
    const { overlay, clock, fx, all } = setup(tier);
    fx.preBoom();
    expect(all('marble-fx-white')).toHaveLength(1);
    fx.boom();
    expect(all('marble-fx-shockwave')).toHaveLength(2);
    expect(all('marble-fx-shockwave').map(n => n.style.getPropertyValue('--mm-fx-delay'))).toEqual(['0ms', `${CFG.doubleShockDelayMs}ms`]);
    const rays = all('marble-fx-rays') as HTMLImageElement[];
    expect(rays.map(n => n.src.split('/').pop())).toEqual(fans);
    expect(rays[1]?.classList.contains('is-counter')).toBe(true);
    expect(all('marble-fx-flash')).toHaveLength(0);
    expect(all('marble-fx-white')[0]?.classList.contains('is-out')).toBe(true);
    expect(overlay.style.getPropertyValue('--mm-shake-px')).toBe(`${CFG.rareBoomShakePx}px`);
    clock.advance(CFG.boomShakeMs);
    expect(all('marble-fx-white')).toHaveLength(0);
  });
});

describe('ECO-R22 the break has the colour of the egg', () => {
  const RAYS = { common: 'rays-green.webp', rare: 'rays-purple.webp', epic: 'rays-gold.webp' } as const;
  it.each(['common', 'rare', 'epic'] as const)('ECO-R22 a %s egg: chips, stars, confetti and every ray, from the first tap to the burst', tier => {
    const { fx, all, overlay } = setup(tier);
    const seen = new Set<string>();
    const look = () => { for (const img of overlay.querySelectorAll('img')) seen.add(img.src.split('/').pop()!); };
    fx.landing(null); look();
    for (let n = 1; n <= CFG.eggTaps; n++) fx.tap(n);
    expect((all('marble-fx-leak')[0] as HTMLImageElement).src).toContain(RAYS[tier]);
    look();
    fx.boom(); look();
    fx.burst(); look();
    const neutral = tier === 'epic' ? ['sparkle', 'twinkle-1', 'spark-1', 'spark-2', 'shockwave', 'ribbon-epic-blank'] : ['sparkle', 'twinkle-white', 'shockwave', `ribbon-${tier}-blank`];
    const coloured = [...seen].filter(f => !neutral.includes(f.replace('.webp', '')) && f !== RAYS[tier]);
    expect([...new Set(coloured.map(file => file.replace(/(-\d)?\.webp$/, '')))].sort()).toEqual([`chip-${tier}`, `confetti-${tier}`, `star-${tier}`]);
  });
});

it('ECO-R22 the bright core of the BOOM takes the glow of the egg', () => {
  const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
  const core = /\n\.mm-fx-shockcore \{([^}]*)\}/.exec(css)![1]!;
  expect(core).toContain('var(--egg-glow)');
  expect(core).not.toMatch(/rgba\(255, (?!255)/);
});

describe('MM-R60 reveal burst', () => {
  it('MM-R60 a rare burst adds the ribbon with the name of its tier and rareParticleBonus more particles; a common one adds nothing', () => {
    const r = setup('rare');
    r.fx.boom(); r.fx.burst();
    expect(r.all('marble-fx-ribbon')).toHaveLength(1);
    expect(r.all('marble-fx-particle')).toHaveLength(CFG.particleCount + CFG.rareParticleBonus + CFG.sparkleCount + CFG.confettiCount);
    expect(r.all('marble-fx-particle').filter(n => n.classList.contains('is-confetti'))).toHaveLength(CFG.confettiCount);
    r.fx.burst();
    expect(r.all('marble-fx-ribbon')).toHaveLength(1);
    expect(r.all('marble-fx-ribbon')[0]!.textContent).toBe('name of rare');
    expect(r.all('marble-fx-ribbon')[0]!.querySelector('img')!.src).toMatch(/ribbon-rare-blank\.webp$/);
    const e = setup('epic');
    e.fx.burst();
    expect(e.all('marble-fx-ribbon')[0]!.querySelector('img')!.src).toMatch(/ribbon-epic-blank\.webp$/);
    const c = setup('common');
    c.fx.boom(); c.fx.burst();
    expect(c.all('marble-fx-ribbon')).toHaveLength(0);
    expect(c.all('marble-fx-particle')).toHaveLength(CFG.particleCount + CFG.sparkleCount); // MM-R63 the common burst adds the sparkle ring only
    expect(c.all('marble-fx-particle').some(n => n.classList.contains('is-confetti'))).toBe(false);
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

describe('MM-R62 landing beat and MM-R63 sparkle ring', () => {
  it('MM-R62 landing: rays around the rising egg, removed after their life', () => {
    const { overlay, clock, fx, all } = setup();
    fx.landing({ x: 120, y: 500 });
    expect(all('marble-fx-land-rays')).toHaveLength(1);
    expect(overlay.querySelector('.mm-fx-layer')?.getAttribute('style')).toContain('--mm-pk-x: 120px');
    clock.advance(CFG.landRaysMs);
    expect(all('marble-fx-land-rays')).toHaveLength(0);
    expect(clock.pending()).toBe(0);
  });
  it('MM-R63 the sparkle ring starts >= 0.75 slot-widths from the skin centre and sits behind the skin (back layer)', () => {
    const { fx, all } = setup();
    fx.burst();
    const ring = all('marble-fx-particle');
    expect(ring).toHaveLength(CFG.sparkleCount);
    for (const n of ring) {
      expect(n.classList.contains('is-ring')).toBe(true);
      expect(n.parentElement?.classList.contains('is-back')).toBe(true);
      expect(Math.hypot(Number(n.style.getPropertyValue('--mm-fx-dx')), Number(n.style.getPropertyValue('--mm-fx-dy')))).toBeGreaterThanOrEqual(0.75);
    }
  });
  it('MM-R65 each Rare tap adds sparks (4 x tap number); a common tap adds none', () => {
    const r = setup('rare');
    r.fx.tap(2);
    expect(r.all('marble-fx-particle').filter(n => n.classList.contains('is-ring'))).toHaveLength(CFG.rareTapSparks * 2);
    expect(setup('common').fx.tap(2)).toBeUndefined();
  });
  it('MM-R65 the Rare pre-BOOM adds the full-screen white overlay once, delayed so it peaks at the end of the pre-BOOM', () => {
    const { fx, all } = setup('rare');
    fx.preBoom(); fx.preBoom();
    expect(all('marble-fx-white')).toHaveLength(1);
    expect(all('marble-fx-white')[0]?.style.getPropertyValue('--mm-fx-delay')).toBe(`${CFG.preBoomMs - CFG.whiteHotMs}ms`);
    const c = setup('common'); c.fx.preBoom();
    expect(c.all('marble-fx-white')).toHaveLength(0);
  });
});

describe('MM-R61 pooling and cleanup', () => {
  it('MM-R61 one particle pool: repeated bursts reuse the same sprites and never exceed the pool size', () => {
    const { clock, fx, all } = setup('rare');
    const seen = new Set<Element>();
    for (let i = 0; i < 4; i++) {
      fx.tap(1); fx.boom(); fx.burst();
      for (const n of all('marble-fx-particle')) seen.add(n);
      clock.advance(Math.max(CFG.particleLifeMs, CFG.confettiMs));
    }
    expect(seen.size).toBeLessThanOrEqual(POOL);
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

describe('MM-R41 relayout', () => {
  it('MM-R41 relayout re-measures the slot and moves the pocket anchor', () => {
    const { overlay, spot, fx } = setup();
    let w = 200;
    const orig = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) { return { left: 0, top: 0, width: this === spot ? w : 400, height: 100, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect; };
    try {
      fx.landing({ x: 5, y: 6 });
      const layer = () => overlay.querySelector<HTMLElement>('.mm-fx-layer')!;
      expect(layer().style.getPropertyValue('--mm-fx-s')).toBe('200px');
      w = 300;
      fx.relayout({ x: 50, y: 60 });
      expect(layer().style.getPropertyValue('--mm-fx-s')).toBe('300px');
      expect(layer().style.getPropertyValue('--mm-pk-x')).toBe('50px');
    } finally { HTMLElement.prototype.getBoundingClientRect = orig; }
  });
});
