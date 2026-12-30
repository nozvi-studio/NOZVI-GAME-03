import { describe, expect, it } from 'vitest';
import {
  canStart,
  mixOutput,
  reduceMix,
  type LiveVoice,
  type MixEvent,
  type MixState,
} from '../../src/game/audio/mixModel';
import { defaultSettings, validSettings } from '../../src/meta';
import { loadBalance } from '../support/balance';
import { menuPlaying, roundAudio } from '../support/mix';

const audioCfg = () => roundAudio(loadBalance().audio);

function run(state: MixState, events: MixEvent[]): MixState {
  return events.reduce((s, e) => reduceMix(s, e), state);
}

describe('Audio v1 QA — mixModel & settings (AUD-R3, R5..R12)', () => {
  it('AUD-R3/R9: defaults, gain = slider^2, slider 0 -> not playing, raising resumes', () => {
    const cfg = audioCfg();
    let s = menuPlaying(cfg, 0);
    let out = mixOutput(s);
    expect(out.track).toBe('menu');
    expect(out.playing).toBe(true);
    expect(out.musicGain).toBeCloseTo(cfg.defaults.music ** 2, 5);
    expect(out.sfxGain).toBeCloseTo(cfg.defaults.sfx ** 2, 5);

    // Slider 0.5 -> gain 0.25
    s = reduceMix(s, { type: 'setVolumes', music: 0.5, sfx: 0.4, atMs: 100 });
    out = mixOutput(s);
    expect(out.musicGain).toBeCloseTo(0.25, 5);
    expect(out.sfxGain).toBeCloseTo(0.16, 5);
    expect(out.playing).toBe(true);

    // Slider 0 -> gain 0 and not playing
    s = reduceMix(s, { type: 'setVolumes', music: 0, sfx: 0, atMs: 200 });
    out = mixOutput(s);
    expect(out.musicGain).toBe(0);
    expect(out.sfxGain).toBe(0);
    expect(out.playing).toBe(false);
    expect(out.tracks.menu.playing).toBe(false);

    // Raising music from 0 to 0.5 resumes with resumeFadeMs fade-in
    s = reduceMix(s, { type: 'setVolumes', music: 0.5, sfx: 0.95, atMs: 500 });
    expect(mixOutput(s).playing).toBe(true);
    s = reduceMix(s, { type: 'tick', nowMs: 500 + cfg.resumeFadeMs });
    expect(mixOutput(s).musicGain).toBeCloseTo(0.25, 5);
  });

  it('AUD-R5/R20: one track leaves, then the other rises (gains at each half) and same-screen no-restart', () => {
    const cfg = audioCfg();
    const base = cfg.defaults.music ** 2;
    let s = menuPlaying(cfg, 0);
    s = reduceMix(s, { type: 'tick', nowMs: 1000 });
    const startsBefore = mixOutput(s).tracks.menu.starts;
    // Same screen must not restart
    s = reduceMix(s, { type: 'setScreen', screen: 'menu', atMs: 1200 });
    expect(mixOutput(s).tracks.menu.starts).toBe(startsBefore);
    expect(mixOutput(s).tracks.menu.positionMs).toBe(1200);

    // Switch menu -> game
    s = reduceMix(s, { type: 'setScreen', screen: 'game', atMs: 2000 });
    let out = mixOutput(s);
    expect(out.track).toBe('gameplay');
    expect(out.tracks.menu.gain).toBeCloseTo(base, 5);
    expect(out.tracks.gameplay.gain).toBeCloseTo(0, 5);
    expect(out.tracks.gameplay.starts).toBe(1);
    expect(out.tracks.gameplay.positionMs).toBe(0);

    // Half of the way out: the new track is still silent
    s = reduceMix(s, { type: 'tick', nowMs: 2000 + cfg.musicOutMs / 2 });
    out = mixOutput(s);
    expect(out.tracks.menu.gain).toBeCloseTo(base * 0.5, 5);
    expect(out.tracks.menu.playing).toBe(true);
    expect(out.tracks.gameplay.playing).toBe(false);

    // Half of the way in: the old track is gone
    s = reduceMix(s, { type: 'tick', nowMs: 2000 + cfg.musicOutMs + cfg.musicInMs / 2 });
    out = mixOutput(s);
    expect(out.tracks.menu.playing).toBe(false);
    expect(out.tracks.gameplay.gain).toBeCloseTo(base * 0.5, 5);

    // End
    s = reduceMix(s, { type: 'tick', nowMs: 2000 + cfg.musicOutMs + cfg.musicInMs });
    out = mixOutput(s);
    expect(out.tracks.menu.gain).toBeCloseTo(0, 5);
    expect(out.tracks.menu.playing).toBe(false);
    expect(out.tracks.gameplay.gain).toBeCloseTo(base, 5);
    expect(out.tracks.gameplay.playing).toBe(true);
  });

  it('AUD-R6: pause fades over pauseFadeMs then pauses; resume fades in over 300 ms from same position', () => {
    const cfg = audioCfg();
    const base = cfg.defaults.music ** 2;
    let s = run(menuPlaying(cfg, 0), [
      { type: 'setScreen', screen: 'game', atMs: 0 },
      { type: 'tick', nowMs: 2000 },
      { type: 'pause', atMs: 2000 },
    ]);
    // Mid-pause fade (100 ms)
    s = reduceMix(s, { type: 'tick', nowMs: 2000 + cfg.pauseFadeMs / 2 });
    expect(mixOutput(s).musicGain).toBeCloseTo(base * 0.5, 5);
    expect(mixOutput(s).playing).toBe(true);

    // End of pause fade (pauseFadeMs)
    s = reduceMix(s, { type: 'tick', nowMs: 2000 + cfg.pauseFadeMs });
    let out = mixOutput(s);
    expect(out.musicGain).toBeCloseTo(0, 5);
    expect(out.playing).toBe(false);
    const pausedPos = out.tracks.gameplay.positionMs;
    const startsAtPause = out.tracks.gameplay.starts;

    // Wait while paused -> position must not advance
    s = reduceMix(s, { type: 'tick', nowMs: 5000 });
    expect(mixOutput(s).tracks.gameplay.positionMs).toBe(pausedPos);
    expect(mixOutput(s).playing).toBe(false);

    // Resume -> continues from same position, no restart, fades in over 300 ms
    s = reduceMix(s, { type: 'resume', atMs: 5000 });
    out = mixOutput(s);
    expect(out.playing).toBe(true);
    expect(out.tracks.gameplay.starts).toBe(startsAtPause);
    expect(out.tracks.gameplay.positionMs).toBe(pausedPos);

    s = reduceMix(s, { type: 'tick', nowMs: 5000 + cfg.resumeFadeMs / 2 });
    expect(mixOutput(s).musicGain).toBeCloseTo(base * 0.5, 5);

    s = reduceMix(s, { type: 'tick', nowMs: 5000 + cfg.resumeFadeMs });
    out = mixOutput(s);
    expect(out.musicGain).toBeCloseTo(base, 5);
    expect(out.tracks.gameplay.positionMs).toBe(pausedPos + cfg.resumeFadeMs);
  });

  it('AUD-R7: hidden fades in 10 ms to 0; visible resumes only if volume > 0 and not paused', () => {
    const cfg = audioCfg();
    const base = cfg.defaults.music ** 2;
    // Case 1: playing in game -> hidden -> visible resumes
    let s = run(menuPlaying(cfg, 0), [
      { type: 'setScreen', screen: 'game', atMs: 0 },
      { type: 'tick', nowMs: 1000 },
      { type: 'hidden', atMs: 1000 },
    ]);
    s = reduceMix(s, { type: 'tick', nowMs: 1000 + cfg.hiddenFadeMs });
    expect(mixOutput(s).musicGain).toBe(0);
    expect(mixOutput(s).playing).toBe(false);

    s = reduceMix(s, { type: 'visible', atMs: 2000 });
    expect(mixOutput(s).playing).toBe(true);
    s = reduceMix(s, { type: 'tick', nowMs: 2000 + cfg.resumeFadeMs });
    expect(mixOutput(s).musicGain).toBeCloseTo(base, 5);

    // Case 2: paused in game -> hidden -> visible stays paused
    let sPaused = run(menuPlaying(cfg, 0), [
      { type: 'setScreen', screen: 'game', atMs: 0 },
      { type: 'tick', nowMs: 1000 },
      { type: 'pause', atMs: 1000 },
      { type: 'tick', nowMs: 1300 },
      { type: 'hidden', atMs: 1300 },
      { type: 'tick', nowMs: 1400 },
      { type: 'visible', atMs: 2000 },
      { type: 'tick', nowMs: 2500 },
    ]);
    expect(mixOutput(sPaused).playing).toBe(false);
    expect(mixOutput(sPaused).musicGain).toBe(0);

    // Case 3: volume 0 -> hidden -> visible stays not playing
    let sMuted = run(menuPlaying(cfg, 0), [
      { type: 'setVolumes', music: 0, sfx: 0.5, atMs: 100 },
      { type: 'hidden', atMs: 200 },
      { type: 'tick', nowMs: 250 },
      { type: 'visible', atMs: 500 },
      { type: 'tick', nowMs: 1000 },
    ]);
    expect(mixOutput(sMuted).playing).toBe(false);
    expect(mixOutput(sMuted).musicGain).toBe(0);
  });

  it('AUD-R8: death fades over 250 ms; Results menu track starts after 900 ms; quick replay cancels menu delay', () => {
    const cfg = audioCfg();
    const base = cfg.defaults.music ** 2;
    let s = run(menuPlaying(cfg, 0), [
      { type: 'setScreen', screen: 'game', atMs: 0 },
      { type: 'tick', nowMs: 2000 },
      { type: 'died', atMs: 2000 },
    ]);
    s = reduceMix(s, { type: 'tick', nowMs: 2000 + cfg.deathFadeMs / 2 });
    expect(mixOutput(s).musicGain).toBeCloseTo(base * 0.5, 5);
    s = reduceMix(s, { type: 'tick', nowMs: 2000 + cfg.deathFadeMs });
    expect(mixOutput(s).musicGain).toBe(0);
    expect(mixOutput(s).playing).toBe(false);

    // Transition to Results (menu) at t = 3000
    s = reduceMix(s, { type: 'setScreen', screen: 'menu', atMs: 3000 });
    // Before 900 ms delay
    s = reduceMix(s, { type: 'tick', nowMs: 3000 + cfg.resultsMusicDelayMs - 1 });
    expect(mixOutput(s).tracks.menu.playing).toBe(false);
    expect(mixOutput(s).tracks.menu.gain).toBe(0);

    // At 900 ms delay: menu starts fading in
    s = reduceMix(s, { type: 'tick', nowMs: 3000 + cfg.resultsMusicDelayMs });
    expect(mixOutput(s).tracks.menu.playing).toBe(true);
    s = reduceMix(s, { type: 'tick', nowMs: 3000 + cfg.resultsMusicDelayMs + cfg.musicInMs });
    expect(mixOutput(s).tracks.menu.gain).toBeCloseTo(base, 5);

    // Quick replay (< 900 ms after Results): menu must never start over new run
    let sQuick = run(menuPlaying(cfg, 0), [
      { type: 'setScreen', screen: 'game', atMs: 0 },
      { type: 'tick', nowMs: 2000 },
      { type: 'died', atMs: 2000 },
      { type: 'setScreen', screen: 'menu', atMs: 3000 },
      { type: 'setScreen', screen: 'game', atMs: 3400 },
      { type: 'tick', nowMs: 4200 },
    ]);
    const outQuick = mixOutput(sQuick);
    expect(outQuick.track).toBe('gameplay');
    expect(outQuick.tracks.menu.playing).toBe(false);
    expect(outQuick.tracks.menu.gain).toBe(0);
    expect(outQuick.tracks.gameplay.playing).toBe(true);
  });

  it('AUD-R10: ducking 50 ms attack / 800 ms hold / 300 ms release, nested duck extends hold, bounds [0.5, 1]', () => {
    const cfg = audioCfg();
    const base = cfg.defaults.music ** 2;
    let s = menuPlaying(cfg, 0);

    // Non-duck cue does nothing
    s = reduceMix(s, { type: 'duck', cue: 'eat', atMs: 100 });
    expect(mixOutput(s).duckFactor).toBe(1);

    // Duck cue at t = 1000
    s = reduceMix(s, { type: 'duck', cue: 'marbleTotal', atMs: 1000 });
    expect(mixOutput(s).duckFactor).toBeCloseTo(1, 5);

    // Mid-attack (25 ms)
    s = reduceMix(s, { type: 'tick', nowMs: 1000 + cfg.duckAttackMs / 2 });
    expect(mixOutput(s).duckFactor).toBeCloseTo(0.75, 5);

    // End of attack (50 ms)
    s = reduceMix(s, { type: 'tick', nowMs: 1000 + cfg.duckAttackMs });
    expect(mixOutput(s).duckFactor).toBeCloseTo(cfg.duckLevel, 5);
    expect(mixOutput(s).musicGain).toBeCloseTo(base * cfg.duckLevel, 5);

    // Duck inside a duck at t = 1400 -> extends hold, never below 0.5x
    s = reduceMix(s, { type: 'duck', cue: 'checkpoint', atMs: 1400 });
    expect(mixOutput(s).duckFactor).toBeCloseTo(cfg.duckLevel, 5);

    // Original release time (1000 + 850 = 1850) must still be held at 0.5
    s = reduceMix(s, { type: 'tick', nowMs: 1850 });
    expect(mixOutput(s).duckFactor).toBeCloseTo(cfg.duckLevel, 5);

    // Extended release starts at 1400 + 850 = 2250
    s = reduceMix(s, { type: 'tick', nowMs: 2250 });
    expect(mixOutput(s).duckFactor).toBeCloseTo(cfg.duckLevel, 5);

    // Mid-release (2250 + 150 = 2400)
    s = reduceMix(s, { type: 'tick', nowMs: 2250 + cfg.duckReleaseMs / 2 });
    expect(mixOutput(s).duckFactor).toBeCloseTo(0.75, 5);

    // End of release (2250 + 300 = 2550) -> back to 1.0, never louder
    s = reduceMix(s, { type: 'tick', nowMs: 2250 + cfg.duckReleaseMs });
    expect(mixOutput(s).duckFactor).toBeCloseTo(1, 5);
    expect(mixOutput(s).musicGain).toBeCloseTo(base, 5);

    // Duck during release: re-ducks cleanly, never below 0.5x, never louder
    s = reduceMix(s, { type: 'duck', cue: 'unlock', atMs: 3000 });
    s = reduceMix(s, { type: 'tick', nowMs: 3000 + cfg.duckCues.unlock!.untilMs + cfg.duckReleaseMs / 2 });
    expect(mixOutput(s).duckFactor).toBeCloseTo(0.75, 5);
    const reDuckAt = 3000 + cfg.duckCues.unlock!.untilMs + cfg.duckReleaseMs / 2;
    s = reduceMix(s, { type: 'duck', cue: 'biome', atMs: reDuckAt });
    expect(mixOutput(s).duckFactor).toBeGreaterThanOrEqual(cfg.duckLevel);
    expect(mixOutput(s).duckFactor).toBeLessThanOrEqual(1);
    s = reduceMix(s, { type: 'tick', nowMs: reDuckAt + cfg.duckAttackMs });
    expect(mixOutput(s).duckFactor).toBeCloseTo(cfg.duckLevel, 5);
  });

  it('AUD-R6/R7: quit from pause switches to menu; visible during Results delay waits for 900 ms', () => {
    const cfg = audioCfg();
    const base = cfg.defaults.music ** 2;
    // Quit from pause
    let s = run(menuPlaying(cfg, 0), [
      { type: 'setScreen', screen: 'game', atMs: 0 },
      { type: 'tick', nowMs: 1000 },
      { type: 'pause', atMs: 1000 },
      { type: 'tick', nowMs: 1300 },
      { type: 'setScreen', screen: 'menu', atMs: 1300 },
      { type: 'tick', nowMs: 1300 + cfg.musicOutMs + cfg.musicInMs },
    ]);
    expect(mixOutput(s).track).toBe('menu');
    expect(mixOutput(s).playing).toBe(true);
    expect(mixOutput(s).musicGain).toBeCloseTo(base, 5);

    // Hidden & visible during Results 900 ms delay
    let sRes = run(menuPlaying(cfg, 0), [
      { type: 'setScreen', screen: 'game', atMs: 0 },
      { type: 'tick', nowMs: 1000 },
      { type: 'died', atMs: 1000 },
      { type: 'setScreen', screen: 'menu', atMs: 1300 },
      { type: 'hidden', atMs: 1500 },
      { type: 'visible', atMs: 1700 },
      { type: 'tick', nowMs: 2100 },
    ]);
    // 1300 + 900 = 2200 -> at 2100 menu should still not be playing
    expect(mixOutput(sRes).tracks.menu.playing).toBe(false);
    sRes = reduceMix(sRes, { type: 'tick', nowMs: 2200 });
    expect(mixOutput(sRes).tracks.menu.playing).toBe(true);
  });

  it('AUD-R11: voice caps 3 per sample / 12 total, newest always admitted, oldest stolen', () => {
    const cfg = audioCfg();
    const live: LiveVoice[] = [
      { id: 'e1', sample: 'eat', startedAtMs: 10 },
      { id: 'e2', sample: 'eat', startedAtMs: 20 },
    ];
    expect(canStart('eat', live, cfg)).toEqual({ start: true });

    live.push({ id: 'e3', sample: 'eat', startedAtMs: 30 });
    // 4th 'eat' steals oldest 'eat' (e1)
    expect(canStart('eat', live, cfg)).toEqual({ start: true, steal: 'e1' });

    // Total cap 12 across different samples
    const twelve: LiveVoice[] = Array.from({ length: 12 }, (_, i) => ({
      id: `v${i}`,
      sample: `s${i % 6}`,
      startedAtMs: 100 + i * 10,
    }));
    // 13th voice (new sample 'orb') steals globally oldest (v0)
    expect(canStart('orb', twelve, cfg)).toEqual({ start: true, steal: 'v0' });
  });

  it('AUD-R12: legacy settings migration, clamping, and 0.05 rounding', () => {
    const d = defaultSettings();
    expect(d.musicVolume).toBe(0.65);
    expect(d.sfxVolume).toBe(0.95);

    // Legacy sound:false -> both 0
    const muted = validSettings({ sound: false });
    expect(muted.musicVolume).toBe(0);
    expect(muted.sfxVolume).toBe(0);

    // Legacy sound:true -> defaults 0.65 / 0.95
    const unmuted = validSettings({ sound: true });
    expect(unmuted.musicVolume).toBe(0.65);
    expect(unmuted.sfxVolume).toBe(0.95);

    // Clamping & invalid numbers
    const clamped = validSettings({ musicVolume: -0.4, sfxVolume: 1.8 });
    expect(clamped.musicVolume).toBe(0);
    expect(clamped.sfxVolume).toBe(1);

    const invalid = validSettings({ musicVolume: Number.NaN, sfxVolume: Number.POSITIVE_INFINITY });
    expect(invalid.musicVolume).toBe(0.65);
    expect(invalid.sfxVolume).toBe(0.95);

    // Rounding to 0.05
    const rounded = validSettings({ musicVolume: 0.32, sfxVolume: 0.38 });
    expect(rounded.musicVolume).toBe(0.3);
    expect(rounded.sfxVolume).toBe(0.4);
  });
});
