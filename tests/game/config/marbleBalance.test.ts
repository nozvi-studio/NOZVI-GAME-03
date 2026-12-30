// tests/game/config/marbleBalance.test.ts — Marble screen timings in ui.marble (CA-04), moved from tests/core.
import { describe, expect, it } from 'vitest';
import { loadBalance } from '../../support/balance';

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
    for (const k of ['tapShakePx', 'boomShakePx', 'chipsPerTap', 'preBoomMs', 'flashMs', 'shockwaveMs', 'raysMs', 'particleCount', 'particleLifeMs', 'boomShakeMs', 'nameSlamMs', 'rareParticleBonus'] as const) {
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
    for (const k of ['holdMs', 'maxInFlight', 'holdRepeatMs', 'mergeMs', 'winSoundGapMs', 'plusRiseMs', 'fullShakeMs', 'eggLeadMs', 'eggSoloLeadMs', 'eggHitMs', 'landSinkMs', 'bannerGuardMs', 'bannerCountDelayMs', 'bannerCountMs', 'bannerCoinsAtMs', 'sumFromMarbles', 'sumBigFromMarbles', 'sumStayMs', 'sumBigStayMs', 'sumFadeMs', 'sumCoinCount', 'sumCoinFlyMs', 'sumCoinStaggerMs', 'autoFireGapReducedMs', 'revealSplitMs', 'haloSpinMs', 'sparkFrameMs', 'sparkPool', 'eggTapShakeMs', 'boomMs', 'eggIdleBobMs', 'eggTaps',
      'shardMaxPieces', 'shardStaggerMs', 'shardFlyMs', 'unlockHoldMs', 'drawJumpMs', 'drawStepMs', 'drawTurns', 'drawNameMs', 'drawSettleMs'] as const) expect(m[k]).toBeGreaterThan(0); // MM-R55 / MM-R56 tap-to-open and twinkle timings
    expect(m.autoFireGapReducedMs).toBeGreaterThan(m.holdRepeatMs);
    expect(m.bannerCountDelayMs + m.bannerCountMs).toBeLessThanOrEqual(m.bannerCoinsAtMs); // MM-R90 the coins leave when the number is complete
    expect(m.bannerCoinsAtMs + m.sumCoinFlyMs + m.sumCoinCount * m.sumCoinStaggerMs).toBeLessThanOrEqual(m.sumBigStayMs);
  });
});
