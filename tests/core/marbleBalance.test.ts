import { describe, expect, it } from 'vitest';
import { loadBalance } from '../support/balance';

describe('MEC-010 marbleMachine balance', () => {
  it('MEC-010-R15 ships GDD 8.2 odds: 10/25/Mystery/25/10, weights out of 1000, pity 40', () => {
    const m = loadBalance().marbleMachine;
    expect(m.slots.map(s => s.kind)).toEqual(['coins', 'coins', 'mystery', 'coins', 'coins']);
    expect(m.slots.map(s => s.amount)).toEqual([10, 25, 0, 25, 10]);
    expect(m.slots.map(s => s.weight)).toEqual([300, 175, 50, 175, 300]);
    expect(m.weightTotal).toBe(1000); expect(m.pityLimit).toBe(40); expect(m.shotCost).toBe(1);
  });
  it('MEC-010-R15 rejects a slot list that is not 5 long', () => {
    expect(() => loadBalance(j => { j.marbleMachine.slots.pop(); })).toThrow(/marbleMachine\.slots/);
  });
  it('MEC-010-R15 rejects zero or two Mystery slots', () => {
    expect(() => loadBalance(j => { j.marbleMachine.slots[2].kind = 'coins'; })).toThrow(/exactly one mystery/);
    expect(() => loadBalance(j => { j.marbleMachine.slots[0].kind = 'mystery'; })).toThrow(/exactly one mystery/);
  });
  it('MEC-010-R15 rejects weights that do not add up to weightTotal', () => {
    expect(() => loadBalance(j => { j.marbleMachine.slots[0].weight = 299; })).toThrow(/weightTotal/);
  });
  it('MEC-010-R15 rejects an unknown slot kind and a zero rarity total', () => {
    expect(() => loadBalance(j => { j.marbleMachine.slots[0].kind = 'wheel'; })).toThrow(/coins|mystery/);
    expect(() => loadBalance(j => { j.marbleMachine.rarityWeights = { common: 0, rare: 0 }; })).toThrow(/rarityWeights/);
  });
});

it('MM-R4 ui.marble has the S2 timings and hit size', () => {
  const m = loadBalance().ui.marble;
  expect(m.landingLightMs).toBeGreaterThan(0);
  expect(m.toastMs).toBeGreaterThan(0);
  expect(m.minTapPx).toBeGreaterThanOrEqual(44);
});

it('MM-R21 / MM-R22 replay timings are positive and ordered', () => {
  const m = loadBalance().ui.marble;
  for (const v of [m.springMs, m.laneStartMs, m.laneRunMs, m.hitFlashMs, m.pegTickGapMs, m.settleMs, m.artWaitMs, m.coinBurstFrameMs, m.coinBurstFadeMs, m.pushBounceMs, m.pushRippleMs]) expect(v).toBeGreaterThan(0);
  expect(m.springMs).toBeLessThan(m.laneStartMs);
});

describe('MM-R58..R61 egg wow tuning', () => {
  it('MM-R58..R61 ui.marble has positive integer egg-wow keys, the shake grows and the rare bonus exists', () => {
    const m = loadBalance().ui.marble;
    for (const k of ['tapShakePx', 'boomShakePx', 'chipsPerTap', 'preBoomMs', 'flashMs', 'shockwaveMs', 'raysMs', 'particleCount', 'particleLifeMs', 'boomShakeMs', 'silhouetteMs', 'nameSlamMs', 'rareParticleBonus'] as const) {
      expect(Number.isInteger(m[k]), k).toBe(true);
      expect(m[k], k).toBeGreaterThan(0);
    }
    expect(m.boomShakePx).toBeGreaterThan(m.tapShakePx * m.eggTaps); // MM-R59 the BOOM shakes harder than the last tap
    expect(m.chipsPerTap).toBeGreaterThanOrEqual(2); // MM-R58 2-4 chips per tap
    expect(m.chipsPerTap).toBeLessThanOrEqual(4);
    expect(m.particleCount).toBeGreaterThanOrEqual(20); // MM-R59 20-30 particles
    expect(m.particleCount).toBeLessThanOrEqual(30);
  });
});

describe('MM-R44 S4 timings', () => {
  it('MM-R44 / MM-R42 / MM-R40 ui.marble has positive S4 timings', () => {
    const m = loadBalance().ui.marble;
    for (const k of ['holdMs', 'autoFireGapMs', 'autoFireGapReducedMs', 'revealSplitMs', 'haloSpinMs', 'sparkFrameMs', 'sparkPool', 'eggTapShakeMs', 'boomMs', 'eggIdleBobMs', 'haloTwinkleMs', 'eggTaps'] as const) expect(m[k]).toBeGreaterThan(0); // MM-R55 / MM-R56 tap-to-open and twinkle timings
    expect(m.autoFireGapReducedMs).toBeGreaterThan(m.autoFireGapMs);
  });
});
