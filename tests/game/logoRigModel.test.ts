import { describe, expect, it } from 'vitest';
import { loadBalance } from '../support/balance';
import {
  logoPlacement,
  requestTap,
  startIntro,
  startLoopStill,
  stepLogo,
  type LogoTiming,
} from '../../src/game/art/logoRigModel';

const T: LogoTiming = { introS: 3, loopS: 4, tapS: 1.6, tapMixS: 0.2 };

describe('LOGO-R6 playback model', () => {
  it('LOGO-R6 intro starts at 0 and hands over to loop at the exact end with the remainder', () => {
    expect(startIntro()).toEqual({ anim: 'intro', time: 0 });
    const exact = stepLogo(startIntro(), 3, T, false);
    expect(exact.switched).toBe(true);
    expect(exact.state).toEqual({ anim: 'loop', time: 0 });
    const r = stepLogo(startIntro(), 3.1, T, false);
    expect(r.switched).toBe(true);
    expect(r.state.anim).toBe('loop');
    expect(r.state.time).toBeCloseTo(0.1, 6);
    const mid = stepLogo(startIntro(), 1, T, false);
    expect(mid.switched).toBe(false);
    expect(mid.state).toEqual({ anim: 'intro', time: 1 });
  });

  it('LOGO-R6 loop wraps at loopS', () => {
    const r = stepLogo({ anim: 'loop', time: 3.9 }, 0.35, T, false);
    expect(r.state.anim).toBe('loop');
    expect(r.state.time).toBeCloseTo(0.25, 6);
    expect(r.switched).toBe(false);
  });

  it('LOGO-R7 tap is accepted only from loop and never when reduced', () => {
    expect(requestTap(startIntro(), false)).toBeNull();
    expect(requestTap({ anim: 'tap', time: 0.3 }, false)).toBeNull();
    expect(requestTap({ anim: 'loop', time: 1.2 }, true)).toBeNull();
    expect(requestTap({ anim: 'loop', time: 1.2 }, false)).toEqual({ anim: 'tap', time: 0 });
  });

  it('LOGO-R7 tap ends into loop t = 0 plus the remainder', () => {
    const r = stepLogo({ anim: 'tap', time: 0 }, 1.65, T, false);
    expect(r.switched).toBe(true);
    expect(r.state.anim).toBe('loop');
    expect(r.state.time).toBeCloseTo(0.05, 6);
  });

  it('LOGO-R8 reduced motion: loop still at t = 0, never advances', () => {
    expect(startLoopStill()).toEqual({ anim: 'loop', time: 0 });
    const r = stepLogo(startLoopStill(), 10, T, true);
    expect(r.state).toEqual({ anim: 'loop', time: 0 });
    expect(r.switched).toBe(false);
  });

  it('LOGO-R6 non-positive dt does not move the state', () => {
    const s = { anim: 'loop' as const, time: 1 };
    expect(stepLogo(s, 0, T, false)).toEqual({ state: s, switched: false });
    expect(stepLogo(s, -1, T, false).state).toEqual(s);
  });
});

describe('LOGO-R4 logoPlacement', () => {
  const slot = { left: 100, top: 50, width: 200, height: 100 };
  const canvas = { left: 0, top: 0, width: 400, height: 800 };

  it('LOGO-R4 maps the slot centre to camera px and scales by slot width / unitsW', () => {
    const p = logoPlacement(slot, canvas, 400, 800, 887);
    expect(p.visible).toBe(true);
    expect(p.x).toBeCloseTo(200, 6);
    expect(p.y).toBeCloseTo(100, 6);
    expect(p.scale).toBeCloseTo(200 / 887, 6);
  });

  it('LOGO-R4 accounts for an offset canvas', () => {
    const p = logoPlacement(slot, { left: 20, top: 10, width: 400, height: 800 }, 400, 800, 887);
    expect(p.x).toBeCloseTo(180, 6);
    expect(p.y).toBeCloseTo(90, 6);
  });

  it('LOGO-R4 accounts for a scaled canvas (camera px != CSS px)', () => {
    const p = logoPlacement(slot, { left: 0, top: 0, width: 200, height: 400 }, 400, 800, 887);
    expect(p.x).toBeCloseTo(400, 6);
    expect(p.y).toBeCloseTo(200, 6);
    expect(p.scale).toBeCloseTo(400 / 887, 6);
  });

  it('LOGO-R4 is invisible when the slot or canvas is missing or zero-sized', () => {
    expect(logoPlacement(null, canvas, 400, 800, 887).visible).toBe(false);
    expect(logoPlacement(slot, null, 400, 800, 887).visible).toBe(false);
    expect(logoPlacement(slot, undefined, 400, 800, 887).visible).toBe(false);
    expect(logoPlacement({ ...slot, width: 0 }, canvas, 400, 800, 887).visible).toBe(false);
    expect(logoPlacement({ ...slot, height: 0 }, canvas, 400, 800, 887).visible).toBe(false);
    expect(logoPlacement(slot, { ...canvas, width: 0 }, 400, 800, 887).visible).toBe(false);
    expect(logoPlacement(slot, canvas, 400, 800, 0).visible).toBe(false);
  });
});

describe('LOGO-R6 ui.logoRig balance', () => {
  it('LOGO-R6 ships the owner values', () => {
    expect(loadBalance().ui.logoRig).toEqual({ introS: 3, loopS: 4, tapS: 1.6, tapMixS: 0.2, unitsW: 887 });
  });
  it('LOGO-R6 rejects non-positive values', () => {
    for (const key of ['introS', 'loopS', 'tapS', 'tapMixS', 'unitsW'] as const) {
      for (const v of [0, -1]) {
        expect(() => loadBalance(j => { j.ui.logoRig[key] = v; })).toThrow(`ui.logoRig.${key}`);
      }
    }
  });
});

describe('LOGO-R6 non-finite dt', () => {
  it('LOGO-R6 a non-finite dt does not advance or corrupt time', () => {
    for (const dt of [NaN, Infinity, -Infinity]) {
      const r = stepLogo({ anim: 'loop', time: 1.5 }, dt, T, false);
      expect(r.state).toEqual({ anim: 'loop', time: 1.5 });
      expect(r.switched).toBe(false);
    }
  });
});
