// @vitest-environment node
// Everything in public/ ships in the app. A file nobody uses any more fails here: delete it, or keep a source picture in assets/raw or docs.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bundles } from '../../../src/game/assets/bundles';
import { boardHeads } from '../../../src/game/art/boardHeads';
import { skinAssetPath, type SkinFile } from '../../../src/game/art/skinAssets';
import { isStillsSkin, SKIN_IDS } from '../../../src/game/art/skins';
import { NAV_ICON_URL } from '../../../src/game/dom/navIcons';

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
const noComments = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const clean = (url: string): string => url.replace(/^\//, '');

/** Files that ship without being loaded: the fonts' licence. */
const KEPT = ['fonts/OFL.txt'];

function used(): Set<string> {
  const out = new Set(KEPT);
  for (const skin of SKIN_IDS) {
    const files: SkinFile[] = ['rigJson', 'rigAtlas', 'portrait', 'thumb', 'thumbLocked', 'silhouette', ...(isStillsSkin(skin) ? ['stillIdle', 'stillEat', 'stillDead'] as const : [])];
    for (const f of files) out.add(skinAssetPath(skin, f));
    for (const e of [...Object.values(bundles(skin)).flat(), ...boardHeads(skin)]) {
      if (e.kind === 'rig') { out.add(clean(e.skeleton)); out.add(clean(e.atlas)); } else out.add(clean(e.url));
    }
  }
  for (const url of Object.values(NAV_ICON_URL)) out.add(clean(url));
  for (const id of ['slowmo', 'tailSnip', 'shield', 'mangoRain']) out.add(`skills/${id}-locked.webp`); // loadoutScreen.ts builds this name
  return out;
}

describe('ASSET-R1 public files', () => {
  it('ASSET-R1 every file in public/ is used by the game', () => {
    const known = used(), all = walk('public').map(f => f.slice('public/'.length));
    const code = [...walk('src'), 'index.html', 'config/balance.json'].filter(f => /\.(ts|css|html|json)$/.test(f)).map(f => noComments(readFileSync(f, 'utf8'))).join('\n');
    const pages = new Set(all.filter(f => f.endsWith('.atlas')).flatMap(f => readFileSync(`public/${f}`, 'utf8').split('\n').map(l => l.trim())
      .filter(l => l.endsWith('.webp')).map(l => `${f.slice(0, f.lastIndexOf('/'))}/${l}`)));
    expect(all.filter(f => !known.has(f) && !pages.has(f) && !code.includes(f))).toEqual([]);
  });
});
