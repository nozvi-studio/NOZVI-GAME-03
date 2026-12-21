import { describe, expect, it } from 'vitest';
import json from '../../config/balance.json';
import { parseBalance } from '../../src/core';
import { skinTierProblems } from '../../src/core/skinProfiles';
import { SKIN_BODY, SKIN_PALETTES, SKIN_PROFILES } from '../../src/game/art/skins';
import { RIGGED_SKINS, SNAKE_RIG_ANIMS } from '../../src/game/art/snakeRigModel';
import { skinHalo } from '../../src/game/dom/screens/charactersScreen';
import { en } from '../../src/game/i18n/en';
import { readRepoText } from './dom/readText';

/** SKA-R16 / spec section 10 S1: capy's fidget_1 arrives in S3; until then its rig JSON is checked for the base clips only. Remove 'capy' in S3. */
const FIDGET_CLIPS_PENDING_S3: ReadonlySet<string> = new Set(['capy']);
const fidgetClips = (n: number): string[] => Array.from({ length: n }, (_, i) => `fidget_${i + 1}`);
const rigClips = async (id: string): Promise<string[]> => {
  const rig = JSON.parse(await readRepoText(`public/skins/${id}/${id}.json`)) as { animations?: Record<string, unknown> };
  return Object.keys(rig.animations ?? {});
};
const sorted = (xs: Iterable<string>): string[] => [...xs].sort();

describe('SKA S1 skin profiles on the shipped config', () => {
  const list = parseBalance(structuredClone(json)).skins.list;

  it('SKA-R16 every shipped profile meets its tier rules', () => {
    for (const p of list) expect([p.id, skinTierProblems(p)]).toEqual([p.id, []]);
  });
  it('SKA-R15 S1 ships the five existing skins from data; capy is Rare with 1 fidget', () => {
    expect(list.map(p => p.id)).toEqual(['snake', 'ginger', 'pup', 'tuxedo', 'capy']);
    expect(list.filter(p => p.tier !== 'common').map(p => [p.id, p.tier, p.fidgets])).toEqual([['capy', 'rare', 1]]);
    expect(SKIN_PROFILES).toEqual(list);
  });
  it('SKA-R15 every listed id has a head palette, body art, Characters halo and English name, perk and hero label', () => {
    const keys = new Set(Object.keys(en));
    for (const { id, head: { kind: head } } of list) { // SKA-W1-R13 only svg heads carry a palette
      expect([id, Object.hasOwn(SKIN_PALETTES, id) === (head === 'svg'), Object.hasOwn(SKIN_BODY, id), skinHalo(id).startsWith('var(--d4-')]).toEqual([id, true, true, true]);
      for (const key of [`skin.${id}.name`, `skin.${id}.perk`, `a11y.hero.${id}`]) expect([key, keys.has(key)]).toEqual([key, true]);
    }
  });
  it('SKA-R15 the code tables hold no id that is missing from skins.list', () => {
    const ids = sorted(list.map(p => p.id));
    expect(sorted(Object.keys(SKIN_PALETTES))).toEqual(sorted(list.filter(p => p.head.kind === 'svg').map(p => p.id)));
    expect(sorted(Object.keys(SKIN_BODY))).toEqual(ids);
  });
  it('SKA-R15 the Characters halo is a lookup by id; unknown ids fall back to snake', () => {
    expect(skinHalo('capy')).toBe(list.find(p => p.id === 'capy')!.halo);
    for (const id of ['dragon', 'constructor']) expect(skinHalo(id)).toBe(list.find(p => p.id === 'snake')!.halo);
  });
  it('SKA-R16 every rigged skin JSON has the 6 base clips plus its fidgets (capy fidget pending S3)', async () => {
    expect(RIGGED_SKINS.length).toBeGreaterThan(0);
    for (const p of list.filter(q => q.rig)) {
      const clips = await rigClips(p.id);
      const need = [...SNAKE_RIG_ANIMS, ...(FIDGET_CLIPS_PENDING_S3.has(p.id) ? [] : fidgetClips(p.fidgets))];
      expect([p.id, need.filter(c => !clips.includes(c))]).toEqual([p.id, []]);
    }
  });
  it('SKA-R17 no clip is named hurt: not in SNAKE_RIG_ANIMS and not in any rig JSON', async () => {
    expect(SNAKE_RIG_ANIMS).toEqual(['idle', 'eat', 'dead', 'poke', 'celebrate', 'denied']);
    for (const id of RIGGED_SKINS) expect([id, (await rigClips(id)).includes('hurt')]).toEqual([id, false]);
  });
});
