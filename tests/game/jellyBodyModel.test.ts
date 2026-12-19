import { describe, expect, it } from 'vitest';
import { loadBalance } from '../support/balance';
import { SKIN_IDS, skinBody } from '../../src/game/art/skins';
import {
  computeJellyBeads,
  createJellyBodyState,
  evalGulpWave,
  evalManaSheen,
  resetJellyBodyState,
  triggerGulp,
} from '../../src/game/render/jellyBodyModel';

const balance = loadBalance();
const cfg = balance.ui.jellyBody;
const CELL = 36;

function straightSpine(cells: number, cell = CELL): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= cells; i++) pts.push({ x: (cells - i + 0.5) * cell, y: 3.5 * cell });
  return pts;
}

describe('BODY-JELLY-R1..R8 pure jelly body model', () => {
  it('BODY-JELLY-R1 balance ui.jellyBody has valid positive tuning numbers', () => {
    expect(cfg.minBeads).toBeGreaterThanOrEqual(7);
    expect(cfg.beadsPerCell).toBeGreaterThan(1);
    expect(cfg.baseRadiusFrac).toBeCloseTo(0.35, 3);
    expect(cfg.taperAmount).toBeCloseTo(0.7, 3);
  });

  it('BODY-JELLY-R2 all 5 skins define distinct palettes, tip colours, and per-skin wag traits', () => {
    for (const id of SKIN_IDS) {
      const spec = skinBody(id);
      expect(spec.body).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(spec.bodyB).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(spec.tip).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(spec.pattern).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(spec.wagFreq).toBeGreaterThan(0);
      expect(spec.wagAmpFrac).toBeGreaterThan(0);
    }
    expect(skinBody('ginger').marking).toBe('tabby');
    expect(skinBody('pup').marking).toBe('spots');
    expect(skinBody('capy').marking).toBe('spineDots');
    expect(skinBody('capy').rare).toBe(true);
    expect(skinBody('tuxedo').tipBelly).toBe(false);
    expect(skinBody('pup').wagFreq).toBeGreaterThan(skinBody('snake').wagFreq);
    expect(skinBody('capy').wagFreq).toBeLessThan(skinBody('snake').wagFreq);
  });

  it('BODY-JELLY-R3 resamples spine into max(minBeads, round(len * beadsPerCell)) with quadratic tail taper', () => {
    const state = createJellyBodyState();
    const shortSpine = straightSpine(3);
    const shortCount = computeJellyBeads(state, shortSpine, shortSpine.length, CELL, 0, 'snake', cfg, true, false);
    expect(shortCount).toBe(cfg.minBeads);

    const longSpine = straightSpine(10);
    const longCount = computeJellyBeads(state, longSpine, longSpine.length, CELL, 0, 'snake', cfg, true, false);
    expect(longCount).toBe(Math.round(10 * cfg.beadsPerCell));

    const headBead = state.beads[0]!;
    const tailBead = state.beads[longCount - 1]!;
    expect(headBead.t).toBe(0);
    expect(tailBead.t).toBe(1);
    expect(headBead.r).toBeCloseTo(CELL * cfg.baseRadiusFrac, 4);
    expect(tailBead.r).toBeCloseTo(CELL * cfg.baseRadiusFrac * (1 - cfg.taperAmount), 4);
    expect(headBead.ang).toBeCloseTo(0, 3); // facing +x
    expect(tailBead.isTip).toBe(true);
    expect(headBead.isTip).toBe(false);
  });

  it('BODY-JELLY-R4 bouncy gummy squash-and-stretch oscillates stretchX and stretchY inversely over time', () => {
    const state = createJellyBodyState();
    const spine = straightSpine(8);
    const count = computeJellyBeads(state, spine, spine.length, CELL, 250, 'snake', cfg, false, false);
    const b0 = state.beads[0]!;
    const wave = Math.sin(0.25 * cfg.bounceFreq);
    expect(b0.stretchX).toBeCloseTo(cfg.baseStretchX + wave * cfg.bounceAmpX, 5);
    expect(b0.stretchY).toBeCloseTo(cfg.baseStretchY - wave * cfg.bounceAmpY, 5);
    expect(count).toBeGreaterThan(cfg.minBeads);
  });

  it('BODY-JELLY-R5 tail wag displaces only beads past wagStartT and scales with skin wag amplitude', () => {
    const spine = straightSpine(9);
    const baseY = 3.5 * CELL;
    const sSnake = createJellyBodyState();
    const sPup = createJellyBodyState();
    // Pick a time where sin(timeSec * freq - 1 * wagPhase) is non-zero for both
    const nSnake = computeJellyBeads(sSnake, spine, spine.length, CELL, 400, 'snake', cfg, false, false);
    const nPup = computeJellyBeads(sPup, spine, spine.length, CELL, 400, 'pup', cfg, false, false);
    expect(nSnake).toBe(nPup);
    // Head and mid-body (t <= wagStartT) have zero lateral offset
    expect(sSnake.beads[0]!.y).toBeCloseTo(baseY, 5);
    const mid = sSnake.beads[Math.floor(nSnake / 2)]!;
    expect(mid.t).toBeLessThanOrEqual(cfg.wagStartT);
    expect(mid.y).toBeCloseTo(baseY, 5);
    // Tail tip is displaced laterally
    const tipSnake = sSnake.beads[nSnake - 1]!;
    const tipPup = sPup.beads[nPup - 1]!;
    expect(Math.abs(tipSnake.y - baseY)).toBeGreaterThan(0.01);
    expect(Math.abs(tipPup.y - baseY)).toBeGreaterThan(0.01);
  });

  it('BODY-JELLY-R6 gulp wave travels head->tail on eat, boosts radius, sets goldenGlow, and fires tipPop on arrival', () => {
    const state = createJellyBodyState();
    const bodyLen = 9;
    const durSec = Math.min(cfg.gulpMaxDurSec, cfg.gulpBaseDurSec + bodyLen * cfg.gulpPerCellSec);
    triggerGulp(state, 1000, true, cfg);

    const out = { boost: 0, goldenGlow: 0, tipPop: 0 };
    // At halfway through duration, wave is at t = 0.5
    evalGulpWave(state.gulps, 0.5, 1000 + durSec * 500, bodyLen, CELL, cfg, false, out);
    expect(out.boost).toBeCloseTo(cfg.gulpBoostFrac * CELL, 4);
    expect(out.goldenGlow).toBeCloseTo(1, 4);
    expect(out.tipPop).toBe(0);

    // Far from wave (t = 0) at halfway -> no boost
    evalGulpWave(state.gulps, 0, 1000 + durSec * 500, bodyLen, CELL, cfg, false, out);
    expect(out.boost).toBe(0);
    expect(out.goldenGlow).toBe(0);

    // Just after arrival -> tipPop active
    evalGulpWave(state.gulps, 1, 1000 + durSec * 1000 + cfg.tipPopDurSec * 500, bodyLen, CELL, cfg, false, out);
    expect(out.tipPop).toBeCloseTo(0.5, 3);

    // Normal eat sets goldenGlow = 0
    resetJellyBodyState(state);
    triggerGulp(state, 2000, false, cfg);
    evalGulpWave(state.gulps, 0.5, 2000 + durSec * 500, bodyLen, CELL, cfg, false, out);
    expect(out.boost).toBeGreaterThan(0);
    expect(out.goldenGlow).toBe(0);
  });

  it('BODY-JELLY-R7 mana sheen sweeps head->tail when manaReady is true and is 0 when false', () => {
    const tPos = (1.0 * cfg.manaSpeed) % cfg.manaPeriod;
    expect(evalManaSheen(tPos, 1.0, true, false, cfg)).toBeCloseTo(cfg.manaAlpha, 4);
    expect(evalManaSheen(tPos, 1.0, false, false, cfg)).toBe(0);
    expect(evalManaSheen(tPos, 1.0, true, true, cfg)).toBe(0);
  });

  it('BODY-JELLY-R8 reduce motion disables bounce, tail wag, gulp swell/glow/pop, and mana sheen', () => {
    const state = createJellyBodyState();
    const spine = straightSpine(9);
    const baseY = 3.5 * CELL;
    triggerGulp(state, 0, true, cfg);
    const count = computeJellyBeads(state, spine, spine.length, CELL, 300, 'pup', cfg, true, true);
    for (let i = 0; i < count; i++) {
      const bd = state.beads[i]!;
      expect(bd.y).toBeCloseTo(baseY, 5);
      expect(bd.stretchX).toBe(cfg.baseStretchX);
      expect(bd.stretchY).toBe(cfg.baseStretchY);
      expect(bd.goldenGlow).toBe(0);
      expect(bd.tipPop).toBe(0);
      expect(bd.manaGlow).toBe(0);
    }
    // Head radius has no gulp boost
    expect(state.beads[0]!.r).toBeCloseTo(CELL * cfg.baseRadiusFrac, 4);
  });

  it('BODY-JELLY-R3 reuses bead objects across frames without reallocating', () => {
    const state = createJellyBodyState();
    const spine = straightSpine(8);
    computeJellyBeads(state, spine, spine.length, CELL, 0, 'snake', cfg, false, false);
    const firstRef = state.beads[0];
    computeJellyBeads(state, spine, spine.length, CELL, 100, 'snake', cfg, false, false);
    expect(state.beads[0]).toBe(firstRef);
  });
});
