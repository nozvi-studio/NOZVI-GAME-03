import { describe, expect, it } from 'vitest';
import { skinAssetPath, skinAssetUrl } from '../../src/game/art/skinAssets';
import { rigEntryFor } from '../../src/game/art/snakeRigModel';
import { skinPortraitUrl } from '../../src/game/dom/heroStage';
import { SKIN_IDS, SKIN_PROFILES } from '../../src/game/art/skins';
import { listRepoFiles, readRepoText, repoFileExists } from './dom/readText';

describe('skinAssets', () => {
  it('SKA-W1-R3 every skin file path is under public/skins/<id>/', () => {
    expect(skinAssetPath('ginger', 'rigJson')).toBe('skins/ginger/ginger.json');
    expect(skinAssetPath('ginger', 'rigAtlas')).toBe('skins/ginger/ginger.atlas');
    expect(skinAssetUrl('capy', 'portrait')).toBe('/skins/capy/portrait.webp');
    expect(skinAssetPath('duck', 'stillEat')).toBe('skins/duck/still-eat.webp');
    expect(rigEntryFor('pup')).toMatchObject({ skeleton: 'skins/pup/pup.json', atlas: 'skins/pup/pup.atlas' });
    expect(skinPortraitUrl('tuxedo')).toBe('/skins/tuxedo/portrait.webp');
  });
  it('SKA-W1-R3 the files exist on disk under public/skins/<id>/', async () => {
    for (const id of SKIN_IDS) expect(await repoFileExists(`public/${skinAssetPath(id, 'portrait')}`), `${id} portrait`).toBe(true);
    for (const { id } of SKIN_PROFILES.filter(p => p.rig)) { // static skins have no rig files
      for (const f of ['rigJson', 'rigAtlas'] as const) expect(await repoFileExists(`public/${skinAssetPath(id, f)}`), `${id} ${f}`).toBe(true);
      expect(await repoFileExists(`public/skins/${id}/${id}.webp`), `${id} page`).toBe(true);
    }
  });
  it('SKA-W1-R3 no source file builds a skin path by hand', async () => {
    const HAND_BUILT = /['"`]\/?(rigs\/\$\{|skins\/\$\{)|['"`]\/skins\/['"`]\s*\+/;
    const files = (await listRepoFiles('src')).filter(f => f.endsWith('.ts') && f !== 'src/game/art/skinAssets.ts');
    const texts = await Promise.all(files.map(f => readRepoText(f)));
    expect(files.filter((_, i) => HAND_BUILT.test(texts[i]!))).toEqual([]);
  });
});
