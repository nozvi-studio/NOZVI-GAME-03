// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { rigbyPhaser } from '../../src/game/vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';

const Phaser = { GameObjects: { GameObject: class {}, Extern: class {}, Components: {} }, Class: { mixin: () => undefined }, Plugins: { ScenePlugin: class {} }, BlendModes: {} };
const { internals } = rigbyPhaser(Phaser as never) as unknown as { internals: { atlasTextures(renderer: unknown, data: unknown, scene: unknown): (region: string) => { tex: { texture: unknown; width: number; height: number; pma: boolean } } | null } };

const page = { name: 'rock.png', width: 64, height: 32, pma: false, regions: [{ name: 'head', index: -1, x: 0, y: 0, width: 8, height: 8, offsets: [0, 0, 8, 8], bounds: [0, 0, 8, 8], rotate: 0, degrees: 0 }] };
const data = { atlas: { pages: [page] }, pages: new Map([['rock.png', 'page-key']]) };
const scene = (texture: unknown) => ({ textures: { get: () => texture } });

describe('ASSET-R10 a rig page is uploaded to the GPU once', () => {
  it('ASSET-R10 draws from the texture Phaser uploaded and uploads nothing itself', () => {
    const createTexture = vi.fn();
    const glTexture = { webGLTexture: 'gl-1', width: 64, height: 32 };
    const find = internals.atlasTextures({ createTexture }, data, scene({ key: 'page-key', source: [{ glTexture }] }));
    const tex = find('head')!.tex;
    expect(createTexture).not.toHaveBeenCalled();
    expect(tex).toMatchObject({ texture: 'gl-1', width: 64, height: 32, pma: true }); // Phaser uploads premultiplied colours
    glTexture.webGLTexture = 'gl-2'; // Phaser makes a new one after the phone took the WebGL context away
    expect(tex.texture).toBe('gl-2');
  });
  it('ASSET-R3 a page that is missing draws nothing', () => {
    expect(internals.atlasTextures({}, data, scene({ key: '__MISSING', source: [{ glTexture: {} }] }))('head')).toBeNull();
    expect(internals.atlasTextures({}, data, scene(undefined))('head')).toBeNull();
  });
  it('ASSET-R10 the installed Phaser still uploads images premultiplied, and keeps the GL texture where we read it', () => {
    const renderer = readFileSync('node_modules/phaser/src/renderer/webgl/WebGLRenderer.js', 'utf8');
    expect(renderer).toMatch(/this\.createTexture2D\(0, minFilter, magFilter, wrap, wrap, gl\.RGBA, source\);/); // no pma argument: the default counts
    const wrapper = readFileSync('node_modules/phaser/src/renderer/webgl/wrappers/WebGLTextureWrapper.js', 'utf8');
    expect(wrapper).toMatch(/this\.pma = \(pma === undefined \|\| pma === null\) \? true : pma;/);
    expect(wrapper).toMatch(/this\.webGLTexture = /);
  });
});
