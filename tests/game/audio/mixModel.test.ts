import { describe, expect, it } from 'vitest';
import { loadBalance } from '../../support/balance';
import { menuPlaying, roundAudio } from '../../support/mix';
import { canStart, mixOutput, reduceMix, type MixEvent, type MixState, type LiveVoice } from '../../../src/game/audio/mixModel';

const config = roundAudio(loadBalance().audio);
const send = (s: MixState, ...events: MixEvent[]) => events.reduce(reduceMix, s);
const tick = (s: MixState, nowMs: number) => reduceMix(s, { type: 'tick', nowMs });
const full = () => reduceMix(menuPlaying(config), { type: 'setVolumes', music: 1, sfx: 1, atMs: 0 });
const game = () => { // at full level at 600 ms, from its beginning
  const s = full(), silent = { from: 0, to: 0, startMs: 0, durMs: 0 };
  return tick(reduceMix({ ...s, tracks: { ...s.tracks, menu: { ...s.tracks.menu, fade: silent } } }, { type: 'setScreen', screen: 'game', atMs: 0 }), 600);
};

describe('AUD-R14 pure mix clock', () => {
  it('AUD-R3 squares sliders and mutes playback at zero', () => {
    let s = reduceMix(full(), { type: 'setVolumes', music: 0.5, sfx: 0.5, atMs: 0 });
    expect(mixOutput(s).musicGain).toBe(0.25);
    expect(mixOutput(s).sfxGain).toBe(0.25);
    s = reduceMix(s, { type: 'setVolumes', music: 0, sfx: 0, atMs: 0 });
    expect(mixOutput(s)).toMatchObject({ playing: false, musicGain: 0, sfxGain: 0 });
    s = reduceMix(s, { type: 'setVolumes', music: 1, sfx: 1, atMs: 0 });
    expect(mixOutput(tick(s, 150)).musicGain).toBe(0.5);
    expect(mixOutput(tick(s, 300)).musicGain).toBe(1);
  });

  it('AUD-R9 starts with the configured perceptual defaults', () => {
    expect(mixOutput(menuPlaying(config)).musicGain).toBeCloseTo(0.4225, 12);
    expect(mixOutput(menuPlaying(config)).sfxGain).toBeCloseTo(0.9025, 12);
  });

  it('AUD-R5 AUD-R20 the old track leaves in 600 ms, then the new one rises; the same screen keeps the position', () => {
    const s = reduceMix(tick(full(), 1000), { type: 'setScreen', screen: 'game', atMs: 1000 });
    expect(mixOutput(s).ramps).toEqual([
      { bus: 'menu', from: 1, to: 0, startMs: 1000, durMs: 600 },
      { bus: 'gameplay', from: 0, to: 1, startMs: 1600, durMs: 600 },
    ]);
    expect(mixOutput(tick(s, 1300)).tracks).toMatchObject({ menu: { gain: 0.5, playing: true }, gameplay: { gain: 0, playing: false, positionMs: 0 } });
    const end = tick(s, 2200);
    expect(mixOutput(end).tracks).toMatchObject({ menu: { gain: 0, playing: false }, gameplay: { gain: 1, playing: true } });
    expect(mixOutput(reduceMix(end, { type: 'setScreen', screen: 'game', atMs: 2300 })).tracks.gameplay.positionMs).toBe(700);
  });

  it('AUD-R16 the machine has its own track; the menu music goes on where it was', () => {
    let s = reduceMix(tick(full(), 5000), { type: 'setScreen', screen: 'marble', atMs: 5000 });
    expect(mixOutput(s).ramps).toEqual([
      { bus: 'menu', from: 1, to: 0, startMs: 5000, durMs: 600 },
      { bus: 'marble', from: 0, to: 1, startMs: 5600, durMs: 600 },
    ]);
    s = tick(s, 9000);
    expect(mixOutput(s)).toMatchObject({ track: 'marble', musicGain: 1,
      tracks: { menu: { playing: false, positionMs: 5600 }, marble: { playing: true, starts: 1 }, gameplay: { playing: false } } });
    const starts = mixOutput(s).tracks.menu.starts;
    s = reduceMix(s, { type: 'setScreen', screen: 'menu', atMs: 9000 });
    expect(mixOutput(s).tracks.menu).toMatchObject({ playing: false, positionMs: 5600, starts });
    s = tick(s, 10200);
    expect(mixOutput(s).tracks).toMatchObject({ menu: { gain: 1, positionMs: 6200 }, marble: { playing: false } });
    s = reduceMix(s, { type: 'setScreen', screen: 'marble', atMs: 10200 });
    expect(mixOutput(s).tracks.marble).toMatchObject({ positionMs: 0, starts: 2 });
  });

  it('AUD-R16 from the machine straight into a run, and to it before the Results music has begun', () => {
    const run = send(full(), { type: 'setScreen', screen: 'marble', atMs: 0 }, { type: 'setScreen', screen: 'game', atMs: 2000 });
    expect(mixOutput(tick(run, 3200)).tracks).toMatchObject({ menu: { playing: false }, marble: { playing: false }, gameplay: { gain: 1 } });
    const early = send(game(), { type: 'died', atMs: 1000 }, { type: 'setScreen', screen: 'menu', atMs: 2000 }, { type: 'setScreen', screen: 'marble', atMs: 2300 });
    expect(mixOutput(tick(early, 4000)).tracks).toMatchObject({ menu: { playing: false, positionMs: 0 }, marble: { gain: 1 }, gameplay: { playing: false } });
    const back = tick(reduceMix(early, { type: 'setScreen', screen: 'menu', atMs: 4000 }), 5200);
    expect(mixOutput(back).tracks).toMatchObject({ menu: { gain: 1, positionMs: 600 }, marble: { playing: false } });
  });

  it('AUD-R7 AUD-R16 the machine music stops in the background and comes back', () => {
    const s = send(full(), { type: 'setScreen', screen: 'marble', atMs: 0 }, { type: 'hidden', atMs: 1000 }, { type: 'visible', atMs: 2000 });
    expect(mixOutput(tick(s, 2300)).tracks).toMatchObject({ menu: { playing: false }, marble: { gain: 1, playing: true, starts: 1 } });
  });

  it('AUD-R6 pauses after the pause fade and resumes the same position over the resume fade', () => {
    const pf = config.pauseFadeMs, rf = config.resumeFadeMs;
    const s = reduceMix(game(), { type: 'pause', atMs: 1000 });
    expect(mixOutput(tick(s, 1000 + pf / 2)).musicGain).toBe(0.5);
    expect(mixOutput(tick(s, 1000 + pf)).playing).toBe(false);
    const resume = reduceMix(tick(s, 2000), { type: 'resume', atMs: 2000 });
    expect(mixOutput(resume).tracks.gameplay.positionMs).toBe(1000 + pf);
    expect(mixOutput(tick(resume, 2000 + rf / 2)).musicGain).toBe(0.5);
    expect(mixOutput(tick(resume, 2000 + rf)).tracks.gameplay).toMatchObject({ gain: 1, positionMs: 1000 + pf + rf });
  });

  it('AUD-R6 the pause fade is long enough to be heard as a fade (owner verify 2026-12-13)', () => {
    expect(config.pauseFadeMs).toBeGreaterThanOrEqual(500);
  });

  it('AUD-R6 quit from pause starts menu music', () => {
    const s = send(game(), { type: 'pause', atMs: 600 }, { type: 'setScreen', screen: 'menu', atMs: 800 });
    expect(mixOutput(tick(s, 2000))).toMatchObject({ track: 'menu', playing: true, musicGain: 1 });
  });

  it('AUD-R7 hides with a 10 ms ramp and resumes only when eligible', () => {
    const hidden = reduceMix(game(), { type: 'hidden', atMs: 600 });
    expect(mixOutput(tick(hidden, 605)).musicGain).toBe(0.5);
    expect(mixOutput(tick(hidden, 610)).playing).toBe(false);
    const visible = reduceMix(hidden, { type: 'visible', atMs: 1000 });
    expect(mixOutput(tick(visible, 1150)).musicGain).toBe(0.5);
    for (const event of [{ type: 'pause', atMs: 610 }, { type: 'setVolumes', music: 0, sfx: 1, atMs: 610 }] as const) {
      expect(mixOutput(send(hidden, event, { type: 'visible', atMs: 1000 })).playing).toBe(false);
    }
  });

  it('AUD-R8 death fades in 250 ms; Results waits 900 ms then fades menu in', () => {
    const dead = reduceMix(game(), { type: 'died', atMs: 1000 });
    expect(mixOutput(tick(dead, 1125)).musicGain).toBe(0.5);
    expect(mixOutput(tick(dead, 1250)).playing).toBe(false);
    const results = reduceMix(dead, { type: 'setScreen', screen: 'menu', atMs: 1500 });
    expect(mixOutput(tick(results, 2399)).playing).toBe(false);
    expect(mixOutput(tick(results, 2400))).toMatchObject({ track: 'menu', playing: true, musicGain: 0 });
    expect(mixOutput(tick(results, 2700)).musicGain).toBe(0.5);
    expect(mixOutput(tick(results, 3000)).musicGain).toBe(1);
    expect(mixOutput(tick(results, 3000)).tracks.menu.positionMs).toBe(600);
  });

  it('AUD-R10 ducks attack, hold and release without raising slider gain', () => {
    const s = reduceMix(full(), { type: 'duck', cue: 'checkpoint', atMs: 0 });
    for (const [time, gain] of [[0, 1], [25, 0.75], [50, 0.5], [850, 0.5], [1000, 0.75], [1150, 1]]) {
      expect(mixOutput(tick(s, time)).musicGain).toBe(gain);
    }
    const quieter = reduceMix(tick(s, 50), { type: 'setVolumes', music: 0.5, sfx: 1, atMs: 50 });
    expect(mixOutput(quieter).musicGain).toBe(0.125);
    expect(mixOutput(tick(quieter, 1150)).musicGain).toBe(0.25);
    const muted = reduceMix(quieter, { type: 'setVolumes', music: 0, sfx: 1, atMs: 60 });
    expect(mixOutput(tick(muted, 1000)).musicGain).toBe(0);
    expect(mixOutput(reduceMix(full(), { type: 'duck', cue: 'eat', atMs: 0 })).musicGain).toBe(1);
  });

  it('AUD-R10 repeated ducks extend hold, including attack and release, without stacking', () => {
    const first = reduceMix(full(), { type: 'duck', cue: 'unlock', atMs: 0 });
    const attack = reduceMix(first, { type: 'duck', cue: 'biome', atMs: 25 });
    expect(mixOutput(tick(attack, 50)).musicGain).toBe(0.5);
    const hold = reduceMix(attack, { type: 'duck', cue: 'marbleSkin', atMs: 500 });
    expect(mixOutput(tick(hold, 1350)).musicGain).toBe(0.5);
    expect(mixOutput(tick(hold, 1500)).musicGain).toBe(0.75);
    const release = reduceMix(first, { type: 'duck', cue: 'marbleTotal', atMs: 1000 });
    expect(mixOutput(release).musicGain).toBe(0.75);
    expect(mixOutput(tick(release, 1025)).musicGain).toBe(0.625);
    expect(mixOutput(tick(release, 1050)).musicGain).toBe(0.5);
  });

  it('AUD-R14 leaves prior reducer states unchanged and tolerates late clock samples', () => {
    const s = game();
    const before = structuredClone(s);
    reduceMix(s, { type: 'hidden', atMs: 800 });
    expect(s).toEqual(before);
    expect(tick(s, 0)).toEqual(s);
  });

  it('AUD-R7 pause or death cannot extend an in-flight hidden-tab stop', () => {
    const hidden = reduceMix(game(), { type: 'hidden', atMs: 600 });
    for (const type of ['pause', 'died'] as const) {
      const s = reduceMix(hidden, { type, atMs: 605 });
      expect(mixOutput(tick(s, 610)).playing).toBe(false);
      expect(mixOutput(reduceMix(tick(s, 1000), { type: 'visible', atMs: 1000 })).playing).toBe(false);
    }
  });

  it('AUD-R5 an interrupted change starts the incoming track from the beginning', () => {
    const s = send(full(), { type: 'setScreen', screen: 'game', atMs: 0 }, { type: 'setScreen', screen: 'menu', atMs: 900 });
    expect(mixOutput(s).tracks.menu).toMatchObject({ positionMs: 0, starts: 2, gain: 0 });
    expect(mixOutput(tick(s, 1200)).tracks).toMatchObject({ menu: { gain: 0 }, gameplay: { gain: 0.25 } });
    expect(mixOutput(tick(s, 1800)).tracks).toMatchObject({ menu: { gain: 0.5 }, gameplay: { playing: false } });
  });

  it('AUD-R10 ducking multiplies the fades and does not lift a paused fade', () => {
    const short = reduceMix(menuPlaying({ ...config, pauseFadeMs: 200, musicOutMs: 400, musicInMs: 200 }), { type: 'setVolumes', music: 1, sfx: 1, atMs: 0 });
    const s = send(short, { type: 'setScreen', screen: 'game', atMs: 0 }, { type: 'duck', cue: 'unlock', atMs: 0 });
    expect(mixOutput(tick(s, 200)).tracks).toMatchObject({ menu: { gain: 0.25 }, gameplay: { gain: 0 } });
    expect(mixOutput(tick(s, 500)).tracks).toMatchObject({ menu: { gain: 0 }, gameplay: { gain: 0.25 } });
    const paused = reduceMix(tick(s, 600), { type: 'pause', atMs: 600 });
    expect(mixOutput(tick(paused, 700)).musicGain).toBe(0.25);
    expect(mixOutput(tick(paused, 1150)).musicGain).toBe(0);
  });

  it('AUD-R14 uses supplied tuning and clamps invalid volume inputs', () => {
    let s = menuPlaying({ ...config, musicOutMs: 100, musicInMs: 100, duckLevel: 0.25, duckAttackMs: 20 });
    s = send(s, { type: 'setVolumes', music: 2, sfx: -1, atMs: 0 },
      { type: 'setScreen', screen: 'game', atMs: 0 }, { type: 'duck', cue: 'biome', atMs: 0 });
    expect(mixOutput(tick(s, 150))).toMatchObject({ musicGain: 0.125, sfxGain: 0 });
    expect(mixOutput(tick(s, 100)).tracks.menu.playing).toBe(false);
    expect(mixOutput(reduceMix(s, { type: 'setVolumes', music: NaN, sfx: Infinity, atMs: 0 })))
      .toMatchObject({ musicGain: 0, sfxGain: 0, playing: false });
  });
});

describe('AUD-R11 voice admission', () => {
  it('AUD-R11 fourth sample voice steals its oldest, regardless of array order', () => {
    const voices = [3, 1, 2].map(n => ({ id: `v${n}`, sample: 'eat', startedAtMs: n }));
    expect(canStart('eat', voices, config)).toEqual({ start: true, steal: 'v1' });
  });
  it('AUD-R11 thirteenth overall voice steals the oldest', () => {
    const voices = Array.from({ length: 12 }, (_, i) => ({ id: `v${i}`, sample: `s${i}`, startedAtMs: i }));
    expect(canStart('eat', voices, config)).toEqual({ start: true, steal: 'v0' });
  });
  it('AUD-R11 ten rapid cues all start and newest is never dropped', () => {
    let voices: LiveVoice[] = [];
    for (let i = 0; i < 10; i++) {
      const decision = canStart('eat', voices, config);
      expect(decision.start).toBe(true);
      voices = voices.filter(v => v.id !== decision.steal);
      voices.push({ id: `v${i}`, sample: 'eat', startedAtMs: i * 100 });
      expect(voices.length).toBeLessThanOrEqual(3);
    }
    expect(voices.map(v => v.id)).toEqual(['v7', 'v8', 'v9']);
  });
});
