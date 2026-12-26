import { describe, expect, it } from 'vitest';
import json from '../../config/balance.json';
import { parseGameBalance } from '../../src/game/config/gameBalance';
import { coverScale, loadingLayout, loadingMangoMode, mangoX, shownProgress } from '../../src/game/ui/loadingLayout';

const cfg = parseGameBalance(structuredClone(json)).ui.loading;

describe('loading screen v2 layout', () => {
  it('LOAD-R3 logo centred at 19% height (mockup), 98% width (owner 2026-12-21: larger new logo)', () => {
    const { logo } = loadingLayout(540, 960, cfg);
    expect(logo.cx).toBeCloseTo(270);
    expect(logo.top).toBeCloseTo(182.4);
    expect(logo.w).toBeCloseTo(529.2);
  });

  it('LOAD-R4 bar 74% wide centred at 64% height', () => {
    const { bar } = loadingLayout(540, 960, cfg);
    expect(bar.w).toBeCloseTo(399.6);
    expect(bar.x).toBeCloseTo(70.2);
    expect(bar.y).toBeCloseTo(614.4);
    expect(bar.h).toBeCloseTo(36.0, 0);
  });

  it('LOAD-R3/R4 fits 960, 1200 and 1320 canvases', () => {
    for (const h of [960, 1200, 1320]) {
      const l = loadingLayout(540, h, cfg);
      expect(l.label.cy + l.label.font).toBeLessThan(h);
      expect(l.bar.y).toBeGreaterThan(l.logo.top + 0.3 * h);
    }
  });

  it('LOAD-R5 mango rides the fill edge, clamped to the bar', () => {
    const { bar, mango } = loadingLayout(540, 960, cfg);
    expect(mangoX(bar, 0)).toBeCloseTo(bar.x);
    expect(mangoX(bar, 0.5)).toBeCloseTo(bar.x + bar.w / 2);
    expect(mangoX(bar, 1)).toBeCloseTo(bar.x + bar.w);
    expect(mangoX(bar, -0.2)).toBeCloseTo(bar.x);
    expect(mangoX(bar, 1.4)).toBeCloseTo(bar.x + bar.w);
    expect(mangoX(bar, Number.NaN)).toBeCloseTo(bar.x);
    expect(mango.rigScale).toBeCloseTo(mango.size / 268);
  });

  it('LOAD-R2 cover scale never stretches', () => {
    expect(coverScale(941, 1672, 540, 960)).toBeCloseTo(Math.max(540 / 941, 960 / 1672));
    expect(coverScale(941, 1672, 540, 1200)).toBeCloseTo(1200 / 1672);
  });

  it('LOAD-R6 mango mode: the rig only on WebGL, motion on, rig loaded', () => {
    for (const webgl of [true, false]) for (const reduced of [true, false]) for (const loaded of [true, false]) {
      expect(loadingMangoMode(webgl, reduced, loaded)).toBe(webgl && !reduced && loaded ? 'rig' : 'static');
    }
  });

  it('LOAD-R9 bar art and label shadow come from config', () => {
    const l = loadingLayout(540, 960, cfg);
    expect(l.label.shadow).toBeCloseTo(cfg.labelShadow * l.label.font);
    expect(l.bar.art).toEqual({ glossInset: cfg.glossInset, glossTop: cfg.glossTop, glossHeight: cfg.glossHeight, stripePitch: cfg.stripePitch });
  });

  it('LOAD-R10 shown progress is the slower of the real load and the minimum show time', () => {
    expect(shownProgress(1, 1250, 2500)).toBeCloseTo(0.5);
    expect(shownProgress(0.3, 5000, 2500)).toBeCloseTo(0.3);
    expect(shownProgress(1, 9999, 2500)).toBe(1);
    expect(shownProgress(Number.NaN, 1000, 2500)).toBe(0);
    expect(shownProgress(0.7, 100, 0)).toBeCloseTo(0.7);
    expect(cfg.minShowMs).toBe(2500);
  });
});
