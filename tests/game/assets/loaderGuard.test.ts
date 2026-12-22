// @vitest-environment node
// ASSET-R1 only src/game/assets may start a load. The files below predate the asset store and move over step by step
// (docs/superpowers/specs/2026-12-22-asset-management-design.md §7). This list may only get shorter: never add a file.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const LEGACY = [
  'src/game/art/boardRig.ts',
  'src/game/art/capyTextures.ts',
  'src/game/art/hazardRig.ts',
  'src/game/art/skinRigLoader.ts',
  'src/game/art/snakeRig.ts',
  'src/game/audio/engine.ts',
  'src/game/audio/synth.ts',
  'src/game/bg/bgLoop.ts',
  'src/game/hud/hudIcons.ts',
  'src/game/marble/marbleAssets.ts',
  'src/game/scenes/ArtPreviewScene.ts',
  'src/game/scenes/BootScene.ts',
  'src/game/scenes/MetaBgScene.ts',
];

/** Loads on purpose: the intro's two fonts are needed before the game, and so the store, exists. */
const ALLOWED = ['src/game/boot/studioIntro/studioIntro.ts'];

/** Any use of a Phaser loader, or a browser API that downloads. Blank space is removed first, so line breaks hide nothing. */
const PHASER = '(?:image|svg|json|binary|text|xml|html|css|script|glsl|audio|audioSprite|video|atlas|multiatlas|atlasXML|spritesheet|aseprite|bitmapFont|tilemapTiledJSON|animation|plugin|pack|rigby|addFile|start|on|once)\\b';
const LOADS = new RegExp(`\\bload(?:er)?\\)?\\??\\.${PHASER}|=(?:this|scene)\\.load\\b|\\.loadas|\\bfetch\\(|\\bnew(?:Image|Audio|FontFace)\\(|\\.addBase64\\(`);
const downloads = (source: string): boolean => LOADS.test(source.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').replace(/\s+/g, ''));

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? (e.name === 'vendor' ? [] : files(`${dir}/${e.name}`)) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []);
const loading = files('src').filter(f => !f.startsWith('src/game/assets/') && !ALLOWED.includes(f) && downloads(readFileSync(f, 'utf8')));

describe('ASSET-R1 one place loads assets', () => {
  it.each([
    "this.load.image('a', 'a.png')", "this.load\n  .svg('a', 'a.svg')", "scene.load?.audio('a', 'a.wav')", "const l = this.load; l.start()", "loader.rigby('a', 'b', 'c')",
    "(this.load as Rigby).rigby?.('a', 'b', 'c')", "fetch('a.json')", "new Image().src = 'a.png'", "new Audio('a.m4a')",
  ])('the guard sees %j', source => { expect(downloads(source)).toBe(true); });
  it.each(["await store.ensure('run')", '// this.load.image is gone', "import { load } from '../meta'", 'bridge.metaHero?.load?.(id)', 'balance.skinAnim.load.lruExtra'])('the guard ignores %j', source => { expect(downloads(source)).toBe(false); });
  it('ASSET-R1 no new file starts its own load', () => {
    expect(loading.filter(f => !LEGACY.includes(f))).toEqual([]);
  });
  it('ASSET-R1 a file that stopped loading leaves the list', () => {
    expect(LEGACY.filter(f => !loading.includes(f))).toEqual([]);
  });
});
