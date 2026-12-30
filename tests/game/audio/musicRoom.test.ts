// AUD-R20 the music makes room (owner 2026-12-26): silent while loading, one track at a time, almost gone under a reward.
import { describe, expect, it } from 'vitest';
import { loadBalance } from '../../support/balance';
import { createMixState, mixOutput, reduceMix, type MixEvent, type MixState } from '../../../src/game/audio/mixModel';

const c = loadBalance().audio;
const send = (s: MixState, ...events: MixEvent[]) => events.reduce(reduceMix, s);
const at = (s: MixState, nowMs: number) => mixOutput(reduceMix(s, { type: 'tick', nowMs }));
const loading = () => send(createMixState(c), { type: 'setVolumes', music: 1, sfx: 1, atMs: 0 });
/** The menu music at full level at t = 0 + musicInMs. */
const T = c.musicInMs;
const menu = () => send(loading(), { type: 'setScreen', screen: 'menu', atMs: 0 }, { type: 'tick', nowMs: T });

describe('AUD-R20 loading is silent, music rises slowly', () => {
  it('nothing plays before the first screen, then the menu music rises over musicInMs', () => {
    expect(at(loading(), 9000)).toMatchObject({ track: null, playing: false, musicGain: 0 });
    const s = reduceMix(loading(), { type: 'setScreen', screen: 'menu', atMs: 1000 });
    expect(at(s, 1000 + T / 2).musicGain).toBeCloseTo(0.5);
    expect(at(s, 1000 + T).musicGain).toBe(1);
    expect(T).toBeGreaterThanOrEqual(1000);
  });
  it('the first touch, which lets a browser play, starts the music from silence', () => {
    const s = reduceMix(send(menu(), { type: 'tick', nowMs: 20000 }), { type: 'unlocked', atMs: 20000 });
    expect(at(s, 20000).musicGain).toBe(0);
    expect(at(s, 20000 + T / 2).tracks.menu).toMatchObject({ gain: 0.5, positionMs: T / 2 });
    expect(mixOutput(send(loading(), { type: 'unlocked', atMs: 5 })).playing).toBe(false);
  });
  it('PLAY: the menu music leaves, the cover is silent, the run music rises when the countdown starts', () => {
    const s = reduceMix(menu(), { type: 'setScreen', screen: 'loading', atMs: T });
    expect(at(s, T + c.musicOutMs)).toMatchObject({ playing: false });
    const run = reduceMix(send(s, { type: 'tick', nowMs: T + 2000 }), { type: 'setScreen', screen: 'game', atMs: T + 2000 });
    expect(at(run, T + 2000)).toMatchObject({ track: 'gameplay', musicGain: 0, playing: true }); // nothing to wait for
    expect(at(run, T + 2000 + T).musicGain).toBe(1);
  });
});

describe('AUD-R20 one track at a time', () => {
  it('to the machine: the menu music is gone before the machine music begins', () => {
    const s = reduceMix(menu(), { type: 'setScreen', screen: 'marble', atMs: T });
    for (let t = 0; t <= c.musicOutMs + T; t += 50) {
      const { menu: a, marble: b } = at(s, T + t).tracks;
      expect(Math.min(a.gain, b.gain)).toBe(0);
    }
    expect(at(s, T + c.musicOutMs + T).tracks.marble.gain).toBe(1);
  });
  it('back at once: the menu music rises again from where it is, without a hole', () => {
    const s = send(menu(), { type: 'setScreen', screen: 'marble', atMs: T }, { type: 'setScreen', screen: 'menu', atMs: T + c.musicOutMs / 2 });
    expect(at(s, T + c.musicOutMs / 2).tracks.menu.gain).toBeCloseTo(0.5);
    expect(at(s, T + c.musicOutMs / 2 + T / 2).tracks.menu.gain).toBeCloseTo(0.75);
  });
  it('Results: the menu music waits as long as the screen asks', () => {
    const s = send(menu(), { type: 'setScreen', screen: 'game', atMs: T }, { type: 'died', atMs: 9000 }, { type: 'setScreen', screen: 'menu', delayMs: 3580, atMs: 10400 });
    expect(at(s, 10400 + 3579).playing).toBe(false);
    expect(at(s, 10400 + 3580 + T).musicGain).toBe(1);
  });
});

describe('AUD-R20 rewards: the music almost disappears and stays away as long as the sound', () => {
  const duck = (s: MixState, cue: 'checkpoint' | 'unlock' | 'biome' | 'marbleBanner' | 'marbleTotal' | 'marbleCoinsIn' | 'skinGet', ms: number) => reduceMix(s, { type: 'duck', cue, atMs: T + ms });
  it('goes down to a tenth or less', () => { expect(c.duckLevel).toBeLessThanOrEqual(0.1); });
  it('a sound that starts with silence lowers the music later', () => {
    const { fromMs, untilMs } = c.duckCues.checkpoint!;
    const s = duck(menu(), 'checkpoint', 0);
    expect(at(s, T + fromMs).duckFactor).toBe(1);
    expect(at(s, T + fromMs + c.duckAttackMs).duckFactor).toBeCloseTo(c.duckLevel);
    expect(at(s, T + untilMs).duckFactor).toBeCloseTo(c.duckLevel);
    expect(at(s, T + untilMs + c.duckReleaseMs).duckFactor).toBe(1);
  });
  it('a sound that starts now does not wait for one that is still silent', () => {
    const s = duck(duck(menu(), 'checkpoint', 0), 'biome', 0);
    expect(at(s, T + c.duckAttackMs).duckFactor).toBeCloseTo(c.duckLevel);
    expect(at(s, T + c.duckCues.checkpoint!.untilMs).duckFactor).toBeCloseTo(c.duckLevel);
  });
  it('the total banner, its chord and the coins are one long moment', () => {
    const b = loadBalance().ui.marble;
    const total = b.bannerCountDelayMs + b.bannerCountMs - b.bannerTotalLeadMs, coins = b.bannerCoinsAtMs + b.sumCoinFlyMs - b.coinsInLeadMs;
    const steps = [['marbleBanner', 0], ['marbleTotal', total], ['marbleCoinsIn', coins]] as const;
    for (let t = c.duckAttackMs; t <= coins + 900; t += 50) {
      const heard = steps.filter(([, ms]) => ms <= t).reduce((s, [cue, ms]) => duck(s, cue, ms), menu());
      expect(at(heard, T + t).duckFactor, `${t} ms`).toBeCloseTo(c.duckLevel);
    }
  });
  it('a new skin: down until the animal has called', () => {
    expect(c.duckCues.skinGet!.untilMs).toBeGreaterThanOrEqual(loadBalance().ui.skinReveal.voiceDelayMs + 900);
  });
});
