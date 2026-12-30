import { describe, expect, it } from 'vitest';
import { skinFxCountScale } from '../../src/game/art/skinAnimMode';
import { createSkinFx, skinFxEat, skinFxTrail } from '../../src/game/render/skinFxModel';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const cfg = b.skinAnim;
const fx = b.juice.skinFx;

describe('SKA-R10 skin effects without WebGL', () => {
  it('SKA-R10 WebGL keeps the full counts, without it they are scaled', () => {
    expect(skinFxCountScale(true, cfg)).toBe(1);
    expect(skinFxCountScale(false, cfg)).toBe(cfg.fx.nonWebglCountScale);
  });
  it('SKA-R10 capy eat sparks and the trail cap follow the scale on non-WebGL', () => {
    const scale = skinFxCountScale(false, cfg);
    const eat = createSkinFx(fx, { eat: { shape: 'star4', colour: null }, trail: null }, scale);
    skinFxEat(eat, 0, { x: 1, y: 1 }, () => 0.5);
    expect(eat.live).toHaveLength(Math.max(1, Math.round(fx.eat.count * cfg.fx.nonWebglCountScale)));
    const trail = createSkinFx(fx, { eat: null, trail: { shape: 'leaf', colour: null } }, scale);
    for (let i = 0; i < fx.trail.max * 2; i++) skinFxTrail(trail, i * fx.trail.everyMs, { x: 0, y: 0 }, true, () => 0.5);
    expect(trail.live.filter(p => p.shape === 'leaf')).toHaveLength(Math.max(1, Math.round(fx.trail.max * cfg.fx.nonWebglCountScale)));
  });
});
