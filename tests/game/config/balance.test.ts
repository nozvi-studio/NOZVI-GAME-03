// tests/game/config/balance.test.ts — the presentation sections of the balance (CA-04), moved from tests/core.
import { expect, it } from 'vitest';
import json from '../../../config/balance.json';
import { parseGameBalance } from '../../../src/game/config/gameBalance';
import { loadBalance } from '../../support/balance';

const mutate = (fn: (j: any) => void): unknown => { const j = structuredClone(json) as any; fn(j); return j; };

it('AUD-R2 validates master headroom and Web Audio knee and attack ranges', () => {
  for (const [key, values] of [
    ['knee', [-1, 41, NaN, Infinity, undefined, '0']],
    ['attackSec', [-0.001, 1.001, NaN, Infinity, undefined, '0.001']],
  ] as const) {
    for (const value of values)
      expect(() => loadBalance(j => { j.audio.limiter[key] = value; })).toThrow(`audio.limiter.${key}`);
  }
  for (const value of [-0.1, 1.1, NaN, Infinity, undefined, '0.9'])
    expect(() => loadBalance(j => { j.audio.masterGain = value; })).toThrow('audio.masterGain');
  expect(() => loadBalance(j => { j.audio.masterGain = 0; j.audio.limiter.knee = 40; j.audio.limiter.attackSec = 1; })).not.toThrow();
});

it('AUD-R1 AUD-R9 validates audio paths and default volumes', () => {
  expect(loadBalance().audio.defaults).toEqual({ music: 0.65, sfx: 0.95 });
  for (const path of ['audio.samples.eat', 'audio.music.menu']) {
    expect(() => loadBalance(j => {
      const [, group, key] = path.split('.'); j.audio[group][key] = 'public/audio/bad.wav';
    })).toThrow(/audio/);
  }
  expect(() => loadBalance(j => { j.audio.samples.eat = undefined; })).toThrow(/audio.samples.eat/);
  expect(() => loadBalance(j => { j.audio.samples.unknown = 'audio/sfx/unknown.wav'; })).toThrow(/audio.samples/);
});

it('AUD-R14 rejects invalid audio tuning, cues and voice limits', () => {
  for (const key of ['musicOutMs', 'musicInMs', 'pauseFadeMs', 'resumeFadeMs', 'deathFadeMs', 'resultsMusicDelayMs',
    'hiddenFadeMs', 'voiceStealFadeMs', 'duckAttackMs', 'duckReleaseMs', 'maxVoices', 'maxVoicesPerSample']) {
    for (const value of [-1, NaN, Infinity, '50', undefined]) {
      expect(() => loadBalance(j => { j.audio[key] = value; })).toThrow(new RegExp(`audio.${key}`));
    }
  }
  for (const value of [-0.1, 1.1, NaN, Infinity]) {
    expect(() => loadBalance(j => { j.audio.duckLevel = value; })).toThrow(/audio.duckLevel/);
    expect(() => loadBalance(j => { j.audio.defaults.music = value; })).toThrow(/audio.defaults.music/);
    expect(() => loadBalance(j => { j.audio.defaults.sfx = value; })).toThrow(/audio.defaults.sfx/);
  }
  expect(() => loadBalance(j => { j.audio.duckCues.eat = { fromMs: 0, untilMs: 9 }; })).toThrow(/audio.duckCues.eat/);
  expect(() => loadBalance(j => { j.audio.duckCues.biome.untilMs = 0; })).toThrow(/audio.duckCues.biome/);
  expect(() => loadBalance(j => { j.audio.duckCues.unlock.fromMs = 5000; })).toThrow(/audio.duckCues.unlock.untilMs/);
  expect(() => loadBalance(j => { j.audio.maxVoices = 2; })).toThrow(/audio.maxVoices/);
});

it('P3-0-R3 balance.ui has font timeout and min shrink', () => {
  const b = parseGameBalance(structuredClone(json));
  expect(b.ui.fontLoadTimeoutMs).toBe(2000);
  expect(b.ui.minShrink).toBe(0.85);
  expect(() => parseGameBalance(mutate(j => { j.ui.minShrink = 1.5; }))).toThrow(/ui.minShrink/);
});

it('P3b2-R5 balance.ui.hud validates', () => {
  const b = parseGameBalance(structuredClone(json));
  expect(b.ui.hud).toEqual({ rejectShakeMs: 200, rejectShakeAmpPx: 6 });
  const bad = structuredClone(json) as any; bad.ui.hud.rejectShakeMs = 0;
  expect(() => parseGameBalance(bad)).toThrow(/ui.hud.rejectShakeMs/);
});

it('RIG-BOARD-R11 ui.boardRig and ui.pickupRig are declared and validated', () => {
  const b = loadBalance();
  expect(b.ui.boardRig).toEqual({ maxLive: 32, maxApply: 32, cellUnits: { mango: 200, golden: 200, orb: 200 } });
  expect(b.ui.pickupRig).toEqual({ appearMs: 400, idleMs: { mango: 2400, golden: 2400, orb: 2000 }, urgentLoopMs: 600,
    urgentLeft: 0.3, orbBlinkLeft: 0.25, mixInMs: 150, mixOutMs: 120, expireMs: 450, expireMixMs: 200 });
  expect(() => parseGameBalance(mutate(j => { j.ui.pickupRig.urgentLeft = 2; }))).toThrow(/ui\.pickupRig\.urgentLeft/);
});

it('NAV-R6 ui.nav.toastMs is a positive integer', () => {
  expect(loadBalance().ui.nav.toastMs).toBe(1600);
  expect(() => loadBalance(j => { j.ui.nav.toastMs = 0; })).toThrow(/ui\.nav\.toastMs/);
});

it('MEC-003-R7 balance has no level.transitionMs (no level-up freeze; banner uses ui.bannerMs)', () => {
  const b = loadBalance();
  expect('transitionMs' in b.level).toBe(false);
  expect(b.ui.bannerMs).toBeGreaterThan(0);
});

it('SKA-W1-R1 ui.snakeRig holds only shared rig tuning', () => {
  expect(Object.keys(loadBalance().ui.snakeRig).sort()).toEqual(['deathDimAlpha', 'deathDimColor', 'designHeight', 'eatProp', 'heads', 'metaFeetFrac', 'metaHeadFrac', 'metaPedestalHeightFrac', 'metaPedestalOverlapFrac', 'metaPedestalWidthFrac']);
  expect(() => loadBalance(j => { j.ui.snakeRig.skins = {}; })).toThrow(/ui\.snakeRig\.skins/);
});
