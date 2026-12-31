// AUD-R15 the in-run and Results cues play the owner's takes (files declared in `audio.cueSamples` / `audio.samples`).
import { describe, expect, it } from 'vitest';
import { loadBalance } from '../../support/balance';
import { readRepoBytes } from '../dom/readText';

const CUES = {
  go: 'go', land: 'land', level: 'level-up', biome: 'biome', checkpoint: 'checkpoint', skillShield: 'skill-shield',
  shieldBreak: 'shield-break', skillSlowmo: 'skill-slowmo',
  victory: 'victory', unlock: 'unlock', uiGo: 'ui-go', nope: 'nope', // AUD-R19
} as const;
const WAITS = ['checkpoint', 'unlock']; // after the level / biome cue of the same moment
const audio = loadBalance().audio;
/** 10 ms peaks (0..1) of a 16-bit WAV. */
async function peaks(path: string): Promise<number[]> {
  const b = await readRepoBytes(`public/${path}`), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const step = v.getUint32(28, true) / 100, out: number[] = [];
  for (let at = 44; at + step <= b.length; at += step) { let m = 0; for (let i = at; i < at + step; i += 2) m = Math.max(m, Math.abs(v.getInt16(i, true))); out.push(m / 32768); }
  return out;
}
/** Hits: windows near full level that rise out of a much quieter one. */
const hits = (p: number[]): number => p.filter((x, i) => x > 0.3 && (i === 0 || p[i - 1]! < x / 3)).length;

describe('AUD-R15 gameplay cue files', () => {
  it.each(Object.entries(CUES))('AUD-R15 %s has its own file that starts at once', async (cue, file) => {
    expect(audio.cueSamples[cue]).toBe(`audio/sfx/${file}.wav`);
    const p = await peaks(audio.cueSamples[cue]!);
    const onset = p.findIndex(x => x > 0.05) * 10;
    if (WAITS.includes(cue)) { expect(onset).toBeGreaterThanOrEqual(530); expect(onset).toBeLessThanOrEqual(700); }
    else { expect(onset).toBeGreaterThanOrEqual(0); expect(onset).toBeLessThanOrEqual(30); }
  });
  it('AUD-R15 the countdown has one hit per number and one for GO', async () => {
    expect(hits(await peaks(audio.samples.tick))).toBe(1);
    expect(hits(await peaks(audio.cueSamples.go!))).toBe(1);
  });
  it.each(Object.entries({
    marbleLaunch: 'marble-launch', marblePeg: 'marble-peg', marbleBumper: 'marble-bumper', marbleWin: 'marble-coin', marbleEgg: 'marble-egg',
    marbleBanner: 'marble-banner', marbleCoinsIn: 'marble-coins-in',
    marbleFly: 'marble-fly', marbleStar: 'marble-star', marbleTotal: 'marble-total', newBest: 'new-best',
  }))('AUD-R16 %s has its own file that starts at once', async (cue, file) => {
    expect(audio.cueSamples[cue]).toBe(`audio/sfx/${file}.wav`);
    expect((await peaks(audio.cueSamples[cue]!)).findIndex(x => x > 0.05)).toBeLessThanOrEqual(3);
  });
  it('AUD-R16 the peg, up to 16 a second, is the quietest marble sound; the total the loudest', async () => {
    const top = async (cue: string) => Math.max(...await peaks(audio.cueSamples[cue]!));
    const [peg, coin, bumper, launch, total] = await Promise.all(['marblePeg', 'marbleWin', 'marbleBumper', 'marbleLaunch', 'marbleTotal'].map(top));
    expect(peg!).toBeLessThan(Math.min(coin!, bumper!, launch!));
    expect(total!).toBeGreaterThan(Math.max(coin!, bumper!, launch!));
  });
  it('AUD-R16 the egg pocket, the rarest, stands above a coin and lets the music step back', async () => {
    const top = async (cue: string) => Math.max(...await peaks(audio.cueSamples[cue]!));
    expect(await top('marbleEgg')).toBeGreaterThan(await top('marbleWin'));
    expect(audio.duckCues.marbleEgg).toBeDefined();
  });
  it('AUD-R16 a coin landing leaves the music alone, the total ducks it', () => {
    expect(audio.duckCues.marbleTotal).toBeDefined();
    expect(audio.duckCues.marbleWin).toBeUndefined();
  });
  it.each(Object.entries({ 'bombTick:3': 'bomb-tick-3', 'bombTick:2': 'bomb-tick-2', 'bombTick:1': 'bomb-tick-1', bombBlast: 'bomb-blast',
    stormWarn: 'storm-warn', stormClose: 'storm-close', hedgeWarn: 'hedge-warn', hedgeUp: 'hedge-up',
  }))('AUD-R21 %s has its own file that starts at once', async (cue, file) => {
    expect(audio.cueSamples[cue]).toBe(`audio/sfx/${file}.wav`);
    expect((await peaks(audio.cueSamples[cue]!)).findIndex(x => x > 0.05)).toBeLessThanOrEqual(3);
  });
  it.each(Object.entries({ gateShut: 'gate-shut', spikeUp: 'spike-up', coconutRoll: 'coconut-roll' }))('AUD-R22 %s has its own file that starts at once', async (cue, file) => {
    expect(audio.cueSamples[cue]).toBe(`audio/sfx/${file}.wav`);
    expect((await peaks(audio.cueSamples[cue]!)).findIndex(x => x > 0.05)).toBeLessThanOrEqual(3);
  });
  it('AUD-R21 a warning is over before what it warns of, and the danger leaves the music alone', async () => {
    const { shrink, maze } = loadBalance(), long = async (cue: string) => (await peaks(audio.cueSamples[cue]!)).length * 10;
    expect(await long('stormWarn')).toBeLessThanOrEqual(shrink.warnMs);
    expect(await long('hedgeWarn')).toBeLessThanOrEqual(maze.warnMs);
    for (const n of [1, 2, 3]) expect(await long(`bombTick:${n}`)).toBeLessThanOrEqual(1000);
    expect(Object.keys(audio.duckCues).filter(c => /^(bomb|storm|hedge)/.test(c))).toEqual([]);
  });
  it('AUD-R15 the big moments duck the music', () => {
    expect(Object.keys(audio.duckCues)).toEqual(expect.arrayContaining(['victory', 'newBest', 'biome', 'checkpoint']));
  });
});
