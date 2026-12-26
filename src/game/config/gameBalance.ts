// src/game/config/gameBalance.ts — the whole balance the app runs on: the rules part from core plus the presentation sections (CA-04). GDD-7
import { check, fail, parseBalance, type Balance, type RigEatPropBalance } from '../../core';
import { GAME_SPEC } from './spec';
import type { GameTuning } from './types';

export * from './types';
export type GameBalance = Balance & GameTuning;

/** Validates balance JSON, rules and presentation sections alike. GDD-7 */
export function parseGameBalance(json: unknown): GameBalance {
  const rules = parseBalance(json);
  check(json, GAME_SPEC, '');
  const b = rules as GameBalance;
  // AUD-R17 a varied cue needs a file: tones have no playback rate.
  for (const cue of Object.keys(b.audio.cueVary)) if (!(cue in b.audio.cueSamples)) fail(`audio.cueVary.${cue}`, 'must name a cue with a file');
  // AUD-R11 a single sample cap cannot exceed the total voice budget.
  if (b.audio.maxVoicesPerSample > b.audio.maxVoices) fail('audio.maxVoices', 'must cover maxVoicesPerSample');
  // SKA-R7 the fidget cadence range [minIdleLoops, maxIdleLoops] must not be empty.
  if (b.skinAnim.fidget.maxIdleLoops < b.skinAnim.fidget.minIdleLoops) fail('skinAnim.fidget.maxIdleLoops', 'must be >= minIdleLoops');
  if (b.ui.capy.blinkMaxGapMs < b.ui.capy.blinkMinGapMs) fail('ui.capy.blinkMaxGapMs', 'must be >= blinkMinGapMs');
  if (b.ui.capy.tongueMaxGapMs < b.ui.capy.tongueMinGapMs) fail('ui.capy.tongueMaxGapMs', 'must be >= tongueMinGapMs');
  // ANIM-SNAKE-R1 / ANIM-CAT-R2 Rigby2D eat-prop window ordering for base rig and per-skin overrides.
  const checkEatPropWindow = (eatMs: number, ep: RigEatPropBalance, prefix: string): void => {
    if (ep.mangoPullStartMs >= ep.mangoEndMs) fail(`${prefix}.mangoPullStartMs`, 'must be < mangoEndMs');
    if (ep.mangoFadeStartMs >= ep.mangoEndMs) fail(`${prefix}.mangoFadeStartMs`, 'must be < mangoEndMs');
    if (ep.mangoEndMs > eatMs) fail(`${prefix}.mangoEndMs`, 'must be <= eatMs');
    if (ep.burstStartMs >= ep.burstEndMs) fail(`${prefix}.burstStartMs`, 'must be < burstEndMs');
    if (ep.burstEndMs > eatMs) fail(`${prefix}.burstEndMs`, 'must be <= eatMs');
    if (ep.burstPeakFrac <= 0 || ep.burstPeakFrac >= 1) fail(`${prefix}.burstPeakFrac`, 'must be in (0, 1)');
  };
  // SKA-W1-R2 eat-prop window per skin entry: its own eatMs, shared eatProp merged with the entry's overrides.
  const sr = b.ui.snakeRig;
  if (Object.hasOwn(sr, 'skins')) fail('ui.snakeRig.skins', 'not allowed: per-skin rig tuning lives in skins.list[].rig');
  b.skins.list.forEach((e, i) => {
    if (e.rigSpec) checkEatPropWindow(e.rigSpec.clips.eatMs, { ...sr.eatProp, ...e.rigSpec.eatProp }, `skins.list[${i}].rig.eatProp`);
  });
  // MOT-0 motion token cross-field rules (spec section 4).
  const mo = b.motion;
  if (mo.pressScale >= 1) fail('motion.pressScale', 'must be < 1');
  if (mo.releaseOvershoot <= 1) fail('motion.releaseOvershoot', 'must be > 1');
  if (mo.hoverScale <= 1) fail('motion.hoverScale', 'must be > 1');
  if (mo.popFromScale >= 1) fail('motion.popFromScale', 'must be < 1');
  if (mo.staggerCapMs < mo.staggerMs) fail('motion.staggerCapMs', 'must be >= staggerMs');
  if (mo.telegraphHzEnd <= mo.telegraphHzStart) fail('motion.telegraphHzEnd', 'must be > telegraphHzStart');
  if (mo.telegraphSnapScale <= 1 || mo.telegraphSnapScale >= 2) fail('motion.telegraphSnapScale', 'must be in (1, 2)');
  if (mo.telegraphAlphaMin <= 0 || mo.telegraphAlphaMin >= 1) fail('motion.telegraphAlphaMin', 'must be in (0, 1)');
  if (mo.digitPopScale <= 1 || mo.digitPopScale >= 2) fail('motion.digitPopScale', 'must be in (1, 2)');
  if (mo.disabledAlpha >= 1) fail('motion.disabledAlpha', 'must be < 1');
  if (mo.idleBreathAmp >= mo.pulseAmp) fail('motion.idleBreathAmp', 'must be < pulseAmp');
  if (mo.resultsSeqMs < 200 + mo.countUpMs + mo.popInMs) fail('motion.resultsSeqMs', 'must be >= 200 + countUpMs + popInMs');
  // D3-R23 touch feedback cross-field rules.
  const d3 = mo.d3;
  if (d3.burstToScale <= d3.burstFromScale) fail('motion.d3.burstToScale', 'must be > burstFromScale');
  if (d3.burstSparks > d3.burstMaxParticles) fail('motion.d3.burstSparks', 'must be <= burstMaxParticles');
  if (d3.burstSparkEndScale >= 1) fail('motion.d3.burstSparkEndScale', 'must be < 1');
  // P3a-R7 death sequence <= 1.5 s (GDD §10.4, spec §4) and reduced-motion limits (P3a-R8).
  const jd = b.juice.death;
  if (jd.totalMs > 1500) fail('juice.death.totalMs', 'must be <= 1500');
  if (b.juice.reduced.deathTotalMs > 1500) fail('juice.reduced.deathTotalMs', 'must be <= 1500');
  if (jd.cardInMs >= jd.totalMs) fail('juice.death.cardInMs', 'must be < totalMs');
  if (b.juice.reduced.deathTotalMs <= jd.cardInMs) fail('juice.death.cardInMs', 'must be < reduced.deathTotalMs');
  if (jd.cardInMs + jd.skipLockMs >= jd.totalMs) fail('juice.death.skipLockMs', 'cardInMs + skipLockMs must be < totalMs');
  if (jd.cardInMs + jd.skipLockMs >= b.juice.reduced.deathTotalMs) fail('juice.death.skipLockMs', 'cardInMs + skipLockMs must be < reduced.deathTotalMs');
  if (b.juice.reduced.flashAlphaMax > 0.25) fail('juice.reduced.flashAlphaMax', 'must be <= 0.25 (no big flashes)');
  // MOT-3-R2 event feedback stays inside the particle budget and the run-over hold.
  const ev = b.juice.events, pf = b.juice.perf;
  if (ev.winGlowMs > jd.totalMs) fail('juice.events.winGlowMs', 'must be <= juice.death.totalMs');
  if (ev.shieldBreakBurst > pf.maxParticles) fail('juice.events.shieldBreakBurst', 'must be <= juice.perf.maxParticles');
  if (ev.winBurstCount + 4 * ev.winCornerBurst > pf.maxParticles) fail('juice.events.winBurstCount', 'head + 4 corner bursts must be <= juice.perf.maxParticles');
  if (ev.landDust * ev.landCellsMax > pf.maxParticles) fail('juice.events.landDust', 'landDust * landCellsMax must be <= juice.perf.maxParticles');
  if (ev.sparkleMax > pf.maxParticles) fail('juice.events.sparkleMax', 'must be <= juice.perf.maxParticles');
  if (ev.ringScale <= 1) fail('juice.events.ringScale', 'must be > 1');
  if (ev.turnBodyBulge <= 1) fail('juice.events.turnBodyBulge', 'must be > 1');
  if (ev.unlockPopFactor < 1) fail('juice.events.unlockPopFactor', 'must be >= 1');
  return b;
}
