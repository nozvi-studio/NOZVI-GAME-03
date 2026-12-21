import { describe, expect, it } from 'vitest';
import { createSkinFx, shiftSkinFx, skinFxEat, skinFxStep, skinFxTrail } from '../../src/game/render/skinFxModel';
import { loadBalance } from '../support/balance';

const cfg = loadBalance().juice.skinFx, rnd = () => 0.5, at = { x: 3, y: 4 };
describe('MEC-011 rare skin effects', () => {
  it('MEC-011-R22 an eat spawns `count` sparks that die after lifeMs', () => {
    const s = createSkinFx(cfg, { eat: { shape: 'star4', colour: null }, trail: null }, false);
    skinFxEat(s, 1000, at, rnd);
    expect(skinFxStep(s, 1000).filter(p => p.shape === 'star4')).toHaveLength(cfg.eat.count);
    expect(skinFxStep(s, 1000 + cfg.eat.lifeMs + 1)).toHaveLength(0);
  });
  it('MEC-011-R23 the trail spawns one leaf per everyMs while moving and never more than max live leaves', () => {
    const s = createSkinFx(cfg, { eat: null, trail: { shape: 'leaf', colour: null } }, false);
    for (let t = 0; t <= cfg.trail.everyMs * 40; t += 16) { skinFxTrail(s, t, at, true, rnd); skinFxStep(s, t); }
    const live = skinFxStep(s, cfg.trail.everyMs * 40);
    expect(live.length).toBeGreaterThan(0); expect(live.length).toBeLessThanOrEqual(cfg.trail.max);
  });
  it('MEC-011-R23 no leaves while the snake does not move', () => {
    const s = createSkinFx(cfg, { eat: null, trail: { shape: 'leaf', colour: null } }, false);
    for (let t = 0; t <= 2000; t += 16) skinFxTrail(s, t, at, false, rnd);
    expect(skinFxStep(s, 2000)).toHaveLength(0);
  });
  it('MEC-011-R24 nothing spawns with reduced motion', () => {
    const s = createSkinFx(cfg, { eat: { shape: 'star4', colour: null }, trail: { shape: 'leaf', colour: null } }, true);
    skinFxEat(s, 0, at, rnd); for (let t = 0; t <= 2000; t += 16) skinFxTrail(s, t, at, true, rnd);
    expect(skinFxStep(s, 100)).toHaveLength(0);
  });
  it('MEC-011-R25 a skin without effects spawns nothing', () => {
    const s = createSkinFx(cfg, { eat: null, trail: null }, false);
    skinFxEat(s, 0, at, rnd); skinFxTrail(s, 500, at, true, rnd);
    expect(skinFxStep(s, 500)).toHaveLength(0);
  });
  it('GRID-R6 a grow shifts every live spark and leaf by +k cells and leaves velocity, size and age alone', () => {
    const s = createSkinFx(cfg, { eat: { shape: 'star4', colour: null }, trail: { shape: 'leaf', colour: null } }, false);
    skinFxEat(s, 0, at, rnd); skinFxTrail(s, 0, { x: 1.5, y: 2.5 }, true, rnd);
    const before = structuredClone(s.live);
    shiftSkinFx(s, 2);
    expect(s.live).toEqual(before.map(p => ({ ...p, x: p.x + 2, y: p.y + 2 })));
  });
  it('SKA-W1-R11 eat burst and trail particles carry the slot shape and colour', () => {
    const s = createSkinFx(cfg, { eat: { shape: 'coin', colour: 0xFFD84A }, trail: { shape: 'bubble', colour: 0x7FD6E8 } }, false);
    skinFxEat(s, 0, { x: 1, y: 1 }, rnd); skinFxTrail(s, 0, { x: 2, y: 2 }, true, rnd);
    expect(new Set(s.live.map(p => `${p.shape}:${p.colour}`))).toEqual(new Set([`coin:${0xFFD84A}`, `bubble:${0x7FD6E8}`]));
  });
});
