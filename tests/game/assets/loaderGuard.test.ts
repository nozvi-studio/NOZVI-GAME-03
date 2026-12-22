// @vitest-environment node
// ASSET-R1 only src/game/assets may start a load. The files below predate the asset store and move over step by step
// (docs/superpowers/specs/2026-12-22-asset-management-design.md §7). This list may only get shorter: never add a file.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const LEGACY = [
  'src/game/art/boardRig.ts', 'src/game/art/capyTextures.ts', 'src/game/art/hazardRig.ts', 'src/game/art/skinRigLoader.ts', 'src/game/art/snakeRig.ts',
  'src/game/bg/bgLoop.ts', 'src/game/hud/hudIcons.ts', 'src/game/marble/marbleAssets.ts',
  'src/game/scenes/ArtPreviewScene.ts', 'src/game/scenes/BootScene.ts', 'src/game/scenes/MetaBgScene.ts',
];
const LOADS = /\b(?:load|loader|scene\.load)\.(?:image|svg|json|spritesheet|atlas|audio|binary|text|rigby)\(|\.rigby\?\.\(|new Image\(/;

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.ts') ? [`${dir}/${e.name}`] : []);
const loading = files('src').filter(f => !f.startsWith('src/game/assets/') && LOADS.test(readFileSync(f, 'utf8')));

describe('ASSET-R1 one place loads assets', () => {
  it('ASSET-R1 no new file starts its own load', () => {
    expect(loading.filter(f => !LEGACY.includes(f))).toEqual([]);
  });
  it('ASSET-R1 a file that stopped loading leaves the list', () => {
    expect(LEGACY.filter(f => !loading.includes(f))).toEqual([]);
  });
});
