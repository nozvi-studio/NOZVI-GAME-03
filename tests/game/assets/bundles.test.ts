// @vitest-environment node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bundles, MARSH_BG } from '../../../src/game/assets/bundles';
import type { AssetEntry } from '../../../src/game/assets/manifest';
import { headKey, skinExpressions } from '../../../src/game/art/capyRig';
import { skinRigEntry } from '../../../src/game/art/snakeRigModel';
import { ICON_TONES, runBackdropKey } from '../../../src/game/hud/hudIcons';
import { SHARD_FRAME_URL } from '../../../src/game/art/shardFrames';
import { BREAK_ART, EGG_PARTS, eggArt, MARBLE_ASSETS, marbleAsset, REVEAL_RAY_TEXTURES } from '../../../src/game/marble/marbleAssets';
import { INTRO_ART } from '../../../src/game/assets/introArt';
import { REVEAL_TONES } from '../../../src/game/dom/reveal/revealTones';
import { SKIN_IDS } from '../../../src/game/art/skins';

const all = bundles('snake');
const entries: AssetEntry[] = Object.values(all).flat();
const pub = (url: string): string => `public/${url.replace(/^\//, '')}`;
const isFile = (e: AssetEntry): boolean => e.kind !== 'svg';
const paths = (e: AssetEntry): string[] => {
  if (e.kind === 'svg') return [];
  if (e.kind !== 'rig') return [pub(e.url)];
  const pages = readFileSync(pub(e.atlas), 'utf8').split('\n').map(l => l.trim()).filter(l => l.endsWith('.webp'));
  return [pub(e.skeleton), pub(e.atlas), ...pages.map(p => `${dirname(pub(e.atlas))}/${p}`)];
};
const SKIN_WEIGHT = 'rig/snake'; // every skin rig carries the same middle weight

describe('ASSET-R1 bundle contents', () => {
  it('ASSET-R1 every listed file exists', () => {
    for (const p of [...entries, ...bundles('duck').heads].flatMap(paths)) expect(existsSync(p), p).toBe(true);
  });
  it('ASSET-R4 the listed size is the size of the files', () => {
    for (const e of entries.filter(e => isFile(e) && e.kind !== 'page' && e.key !== SKIN_WEIGHT)) {
      const kb = Math.ceil(paths(e).reduce((sum, p) => sum + statSync(p).size, 0) / 1024);
      expect(Math.abs(kb - e.kb), `${e.key}: ${kb} KB on disk, ${e.kb} listed`).toBeLessThanOrEqual(Math.max(1, kb * 0.1));
    }
  });
  it('ASSET-R2 one key is one file and one file is one key', () => {
    const byKey = new Map<string, string>(), byFile = new Map<string, string>();
    for (const e of entries) {
      const id = (e.kind === 'rig' ? e.skeleton : e.url).replace(/^\//, ''); // without the kind: a rig and a JSON entry may not share a file either
      expect(byKey.get(e.key) ?? id, e.key).toBe(id);
      if (isFile(e)) expect(byFile.get(id) ?? e.key, id).toBe(e.key); // two expressions may be the same drawing
      byKey.set(e.key, id); byFile.set(id, e.key);
    }
  });
  it('no bundle lists a key twice', () => {
    for (const [id, list] of Object.entries(all)) expect(new Set(list.map(e => e.key)).size, id).toBe(list.length);
  });
  it('ASSET-R2 fx.json is the x-bgfx block of the marsh skeleton', () => {
    const read = (url: string): Record<string, unknown> => JSON.parse(readFileSync(pub(url), 'utf8')) as Record<string, unknown>;
    expect(read(MARSH_BG.fx)).toEqual({ 'x-bgfx': read(MARSH_BG.skeleton)['x-bgfx'] });
  });
  it('the marsh pictures are the ones its own data names', () => {
    const fx = JSON.parse(readFileSync(pub(MARSH_BG.skeleton), 'utf8'))['x-bgfx'] as Record<string, string>;
    const url = (part: string): string => { const e = all.home.find(x => x.key === `${MARSH_BG.key}:${part}`); return e?.kind === 'image' ? e.url : ''; };
    expect([url('bgTexture'), url('firefly'), url('sparkle')]).toEqual([fx.bgTexture, fx.fireflyTexture, fx.sparkleTexture].map(f => `/bg/marsh-loop/${f}`));
  });
  it('RUN-LOOK-R2 the run bundle brings all six backdrops, and nothing before it does', () => {
    const keys = [1, 2, 3, 4, 5, 6].map(runBackdropKey), has = (list: readonly AssetEntry[]): string[] => list.map(e => e.key).filter(k => keys.includes(k));
    expect(has(all.run)).toEqual(keys);
    expect([...has(all.home), ...has(all.loading)]).toEqual([]);
  });
  it('RIG-BOARD-R10 ANIM-HAZ-RIG-R1 the run bundle brings every pickup and hazard rig, and no skin', () => {
    expect(all.run.filter(e => e.kind === 'rig').map(e => e.key).sort()).toEqual(['rig/fence', 'rig/golden', 'rig/mango', 'rig/orb', 'rig/rock']);
  });
  it.each(['snake', 'capy', 'duck'])('MEC-011 the heads bundle holds every board head of %s', skin => {
    const keys = new Set(bundles(skin).heads.map(e => e.key));
    for (const e of skinExpressions(skin)) expect(keys.has(headKey(skin, e, 'board')), e).toBe(true);
  });
  it('LOAD-R1 the loading bundle is only what the loading screen draws', () => {
    expect(all.loading.map(e => e.key).sort()).toEqual(['item/mango', 'loading-bg', 'loading-logo', 'rig/mango']);
  });
  it('P3b2-R14 the run bundle brings every HUD icon in every tone', () => {
    const icons = Object.values(ICON_TONES).reduce((n, tones) => n + tones.length, 0);
    expect(all.run.filter(e => e.key.startsWith('hud-icon-'))).toHaveLength(icons);
  });
  it.each([['snake', ['rig/snake']], ['duck', ['rig/duck']], ['no-such-skin', []]])('ASSET-R7 Home with %s brings the marsh, the logo, the props and its rig, and no marble art', (skin, rigs) => {
    expect(bundles(skin).home.map(e => e.key).sort()).toEqual([
      'item/eat_burst', 'item/mango', 'logo',
      'marsh-bg', 'marsh-bg:bgTexture', 'marsh-bg:firefly', 'marsh-bg:fx', 'marsh-bg:sparkle', ...rigs,
    ].sort());
  });
  it('ASSET-R11 every declared marble picture is in exactly one of reveal and marble, and in no earlier bundle', () => {
    const declared = Object.keys(MARBLE_ASSETS).map(k => marbleAsset(k as keyof typeof MARBLE_ASSETS)).sort();
    expect([...all.reveal, ...all.marble].map(e => e.key).filter(k => /marble\//.test(k)).sort()).toEqual(declared);
    expect([...all.loading, ...all.home, ...all.heads, ...all.run].filter(e => /marble\//.test(e.key))).toEqual([]);
  });
  it('ASSET-R11 only the ray fans become textures; the rest stays page art', () => {
    expect([...all.reveal, ...all.marble].filter(e => e.kind !== 'page').map(e => e.key).sort()).toEqual([...REVEAL_RAY_TEXTURES].sort());
  });
  it('ASSET-R11 a bought skin finds all the pictures of its reveal in the reveal bundle', () => {
    const keys = new Set(all.reveal.map(e => e.key));
    const code = ['eggFx', 'revealTones'].map(f => readFileSync(`src/game/dom/reveal/${f}.ts`, 'utf8')).join('\n');
    const names = [...code.matchAll(/'([a-zA-Z]+\d?)'/g)].map(m => m[1]!).filter(n => n in MARBLE_ASSETS && n !== 'marble'); // the marble lands only in the machine's own reveal (MM-R68)
    expect(names.length).toBeGreaterThan(10);
    for (const url of Object.values(SHARD_FRAME_URL)) expect(keys.has(url), url).toBe(true); // ECO-R23
    for (const n of [...names, 'boom']) expect(keys.has(marbleAsset(n as keyof typeof MARBLE_ASSETS)), n).toBe(true);
  });
  it('ONB-R26 the onboarding bundle: the pictures of the intro and a common egg, each with its real weight', () => {
    const list = all.onboarding;
    for (const url of Object.values(INTRO_ART)) expect(list.flatMap(paths), url).toContain(pub(url));
    const keys = new Set(list.map(e => e.key));
    for (const part of EGG_PARTS) expect(keys.has(marbleAsset(eggArt('common', part))), part).toBe(true);
    for (const n of [...Object.values(BREAK_ART.common).flat(), 'shockwave', ...REVEAL_TONES.common.sparks, REVEAL_TONES.common.rays]) {
      expect(keys.has(marbleAsset(n as keyof typeof MARBLE_ASSETS)), n as string).toBe(true);
    }
    expect([...keys].filter(k => /egg-(rare|epic)|-(rare|epic)|ribbon|rays-(gold|purple)/.test(k))).toEqual([]);
    expect(keys.has('/skins/snake/portrait.webp')).toBe(true);
    for (const e of list) {
      const kb = Math.ceil(paths(e).reduce((sum, p) => sum + statSync(p).size, 0) / 1024);
      expect(Math.abs(kb - e.kb), `${e.key}: ${kb} KB on disk, ${e.kb} listed`).toBeLessThanOrEqual(Math.max(1, kb * 0.1));
    }
  });
  it('ASSET-R2 a file that reveal uploads as a texture is a texture here too', () => {
    const kinds = new Map(all.onboarding.map(e => [e.key, e.kind]));
    for (const e of [...all.home, ...all.run, ...all.reveal].filter(e => kinds.has(e.key))) expect(kinds.get(e.key), e.key).toBe(e.kind);
  });
  it('SKA-R12 Home brings the rig of the equipped skin, and of no other', () => {
    for (const skin of SKIN_IDS) {
      const rigs = bundles(skin).home.filter(e => e.kind === 'rig' && e.key.startsWith('rig/')).map(e => e.key);
      expect(rigs, skin).toEqual(skinRigEntry(skin) ? [`rig/${skin}`] : []);
    }
  });
});
