// SKA-W1-R5 every skins.list entry is a complete package on disk; SKA-W1-R4 every locale names it.
import { describe, expect, it } from 'vitest';
import { buildUpPose } from '../../src/game/dom/screens/skinReveal';
import { SKIN_IDS, SKIN_PROFILES } from '../../src/game/art/skins';
import { skinAssetPath } from '../../src/game/art/skinAssets';
import { LOCALES } from '../../src/game/i18n/locales';
import { loadBalance } from '../support/balance';
import { clipLengthMs } from '../support/rigJson';
import { listRepoDirs, readRepoBytes, readRepoText, repoFileExists } from './dom/readText';

const BASE_CLIPS = ['idle', 'eat', 'dead', 'poke', 'celebrate', 'denied'] as const;
const CLIP_TIME = { idle: 'idleMs', eat: 'eatMs', dead: 'deadMs', poke: 'pokeMs', celebrate: 'celebrateMs', denied: 'deniedMs', fidget_1: 'fidget1Ms', fidget_2: 'fidget2Ms', fidget_3: 'fidget3Ms' } as const;

// Known config vs rig JSON clip-length differences, kept for the lead to rule on (key `skin/clip`).
// Value = [configured ms, JSON ms]. Today's in-game timing is what the owner approved, so config is unchanged.
const KNOWN_CLIP_MISMATCH: Record<string, readonly [number, number]> = {};

for (const e of SKIN_PROFILES) describe(`SKA-W1-R5 package ${e.id}`, () => {
  it('has a portrait', async () => expect(await repoFileExists(`public/${skinAssetPath(e.id, 'portrait')}`)).toBe(true));
  it.runIf(e.head.kind === 'stills')('has the three stills', async () => {
    for (const f of ['stillIdle', 'stillEat', 'stillDead'] as const) expect(await repoFileExists(`public/${skinAssetPath(e.id, f)}`)).toBe(true);
  });
  it.runIf(e.rig)('rig JSON has the base clips, the fidgets, no hurt, and the configured clip lengths', async () => {
    const json = JSON.parse(await readRepoText(`public/${skinAssetPath(e.id, 'rigJson')}`)) as { animations: Record<string, unknown> };
    const names = Object.keys(json.animations);
    for (const c of BASE_CLIPS) expect(names).toContain(c);
    expect(names).not.toContain('hurt'); // SKA-R17
    for (const [clip, field] of Object.entries(CLIP_TIME)) {
      const ms = (e.rigSpec!.clips as unknown as Record<string, number | undefined>)[field];
      if (ms === undefined) continue;
      const known = KNOWN_CLIP_MISMATCH[`${e.id}/${clip}`];
      if (known) expect([e.id, clip, ms, clipLengthMs(json, clip)]).toEqual([e.id, clip, known[0], known[1]]);
      else expect([e.id, clip, ms]).toEqual([e.id, clip, clipLengthMs(json, clip)]);
    }
  });
  it.runIf(e.rig)('atlas is one 1024x1024 page', async () => {
    const atlas = await readRepoText(`public/${skinAssetPath(e.id, 'rigAtlas')}`);
    expect(atlas.match(/^size:\s*1024\s*,\s*1024$/gm)?.length).toBe(1);
  });
  it('SKA-W1-R4 is named in every locale', () => {
    for (const l of LOCALES) expect([l.id, l.catalogue[`skin.${e.id}.name`] && l.catalogue[`skin.${e.id}.perk`] ? 'ok' : 'missing']).toEqual([l.id, 'ok']);
  });
});
it('SKA-W1-R5 every folder in public/skins has a skins.list entry', async () => {
  expect((await listRepoDirs('public/skins')).sort()).toEqual([...SKIN_IDS].sort());
});
it('SKV-R9 every declared cue file exists and names a real skin; every tier has a sting', async () => {
  const cues = loadBalance().audio.cueSamples;
  for (const [key, path] of Object.entries(cues)) {
    expect([key, await repoFileExists(`public/${path}`)]).toEqual([key, true]);
    if (key.startsWith('skinVoice:')) expect(SKIN_IDS).toContain(key.slice('skinVoice:'.length));
  }
  expect(Object.keys(cues)).toEqual(expect.arrayContaining(['skinGet:common', 'skinGet:rare', 'skinGet:epic']));
});
it('SKV-R13 every egg tap has its own click + crack file', () => {
  const cues = loadBalance().audio.cueSamples;
  const files = ['eggTap1', 'eggTap2', 'eggTap3'].map(k => cues[k]);
  expect(files).toEqual([1, 2, 3].map(i => `audio/sfx/egg-tap-${i}.wav`));
});
it('SKV-R15 the build-up sound ends in a short silence before the BOOM', async () => {
  const b = loadBalance();
  expect(b.audio.cueSamples.skinShake).toBe('audio/sfx/skin-shake.wav');
  const wav = await readRepoBytes('public/audio/sfx/skin-shake.wav');
  const ms = (wav.length - 44) / (wav[28]! + wav[29]! * 256 + wav[30]! * 65536) * 1000; // data bytes / byte rate
  expect(b.ui.skinReveal.buildUpMs - ms).toBeGreaterThanOrEqual(80);
  expect(b.ui.skinReveal.buildUpMs - ms).toBeLessThanOrEqual(150);
});
it('SKV-R15 the baked thumps sit on the swings of the shake (rebuild the file when the shake changes)', async () => {
  const c = loadBalance().ui.skinReveal;
  const wav = await readRepoBytes('public/audio/sfx/skin-shake.wav');
  const v = new DataView(wav.buffer, wav.byteOffset, wav.byteLength), rate = v.getUint32(24, true);
  const loud = (from: number, to: number): number => { let m = 0; for (let i = Math.round(from * rate / 1000); i < to * rate / 1000; i++) m = Math.max(m, Math.abs(v.getInt16(44 + 2 * i, true))); return m; };
  const swings: number[] = [];
  for (let t = 1; t < 1200; t++) if (buildUpPose(t, c).x / buildUpPose(t, c).px > 0.9 && buildUpPose(t, c).deg >= buildUpPose(t - 1, c).deg && buildUpPose(t, c).deg > buildUpPose(t + 1, c).deg) swings.push(t);
  expect(swings).toHaveLength(8);
  for (const t of swings.slice(0, 5)) expect(loud(t, t + 25), `swing at ${t} ms`).toBeGreaterThan(2 * loud(t - 30, t - 5)); // later thumps overlap
});
it('SKV-R14 the BOOM shared by the egg and the bought skin has its own file', () => {
  expect(loadBalance().audio.cueSamples.eggBoom).toBe('audio/sfx/egg-boom.wav');
});
