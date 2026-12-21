import { describe, expect, it } from 'vitest';
import { skinAnimMode } from '../../src/game/art/skinAnimMode';
import { shouldUseSkinRig } from '../../src/game/art/snakeRigModel';
import { createSkinFx, skinFxEat, skinFxTrail } from '../../src/game/render/skinFxModel';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const cfg = b.skinAnim;
const fx = b.juice.skinFx;

describe('SKA-R9 SKA-R10 fallback matrix (Reduce Motion x WebGL)', () => {
  it('SKA-R9 Reduce Motion wins on WebGL and non-WebGL: static head, no FX, static tail tip and marking, no unlock burst, SFX unchanged', () => {
    for (const webgl of [true, false]) {
      expect(skinAnimMode({ reduced: true, webgl }, cfg)).toEqual({
        rigHead: false, fx: false, fxCountScale: 0, tailTipShown: true, tailTipMotion: false, markingMotion: false, unlockBurst: false, ownSfx: true,
      });
    }
  });
  it('SKA-R10 non-WebGL with motion on: static head, tail-tip tweens on, FX counts scaled', () => {
    expect(skinAnimMode({ reduced: false, webgl: false }, cfg)).toEqual({
      rigHead: false, fx: true, fxCountScale: cfg.fx.nonWebglCountScale, tailTipShown: true, tailTipMotion: true, markingMotion: true, unlockBurst: true, ownSfx: true,
    });
  });
  it('SKA-R9 SKA-R10 WebGL with motion on keeps every layer at full counts', () => {
    expect(skinAnimMode({ reduced: false, webgl: true }, cfg)).toEqual({
      rigHead: true, fx: true, fxCountScale: 1, tailTipShown: true, tailTipMotion: true, markingMotion: true, unlockBurst: true, ownSfx: true,
    });
  });
  it('SKA-R9 SKA-R10 rigHead agrees with shouldUseSkinRig for a loaded rigged skin in all four cells', () => {
    for (const reduced of [true, false]) for (const webgl of [true, false]) {
      expect(skinAnimMode({ reduced, webgl }, cfg).rigHead).toBe(shouldUseSkinRig({ isWebGL: webgl, reduced, skin: 'capy', rigLoaded: true }));
    }
  });
  it('SKA-R10 capy eat sparks and the trail cap follow fxCountScale on non-WebGL', () => {
    const mode = skinAnimMode({ reduced: false, webgl: false }, cfg);
    const eat = createSkinFx(fx, { eat: { shape: 'star4', colour: null }, trail: null }, !mode.fx, mode.fxCountScale);
    skinFxEat(eat, 0, { x: 1, y: 1 }, () => 0.5);
    expect(eat.live).toHaveLength(Math.max(1, Math.round(fx.eat.count * cfg.fx.nonWebglCountScale)));
    const trail = createSkinFx(fx, { eat: null, trail: { shape: 'leaf', colour: null } }, !mode.fx, mode.fxCountScale);
    for (let i = 0; i < fx.trail.max * 2; i++) skinFxTrail(trail, i * fx.trail.everyMs, { x: 0, y: 0 }, true, () => 0.5);
    expect(trail.live.filter(p => p.shape === 'leaf')).toHaveLength(Math.max(1, Math.round(fx.trail.max * cfg.fx.nonWebglCountScale)));
  });
  it('SKA-R9 Reduce Motion spawns no particles', () => {
    const mode = skinAnimMode({ reduced: true, webgl: true }, cfg);
    const s = createSkinFx(fx, { eat: { shape: 'star4', colour: null }, trail: { shape: 'leaf', colour: null } }, !mode.fx, mode.fxCountScale);
    skinFxEat(s, 0, { x: 1, y: 1 }, () => 0.5);
    skinFxTrail(s, 0, { x: 0, y: 0 }, true, () => 0.5);
    expect(s.live).toHaveLength(0);
  });
});
