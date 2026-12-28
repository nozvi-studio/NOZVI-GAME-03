// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rigbyPhaser } from '../../src/game/vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';

const Phaser = { GameObjects: { GameObject: class {}, Extern: class {}, Components: {} }, Class: { mixin: () => undefined }, Plugins: { ScenePlugin: class {} }, BlendModes: {} };
const { RigbySkeleton } = rigbyPhaser(Phaser as never) as unknown as { RigbySkeleton: { prototype: { render(this: unknown, renderer: unknown, camera: unknown, matrix: unknown): void } } };

/** Where the rig puts the point (x, y) of the target it is drawn into, in GL clip space. */
function clipPoint(renderer: object, x: number, y: number): number[] {
  let m: number[] = [];
  const batch = { attributes: [], beginMatrix: (v: number[]) => { m = v; }, drawSkeleton() {}, end() {} };
  const gl = new Proxy({}, { get: () => () => null });
  RigbySkeleton.prototype.render.call({ data_: { textures: {} }, alpha: 1 }, { gl, rigby2d: batch, setBlendMode() {}, ...renderer }, { alpha: 1 }, { a: 1, b: 0, c: 0, d: 1, e: x, f: y });
  return [m[6]!, m[7]!];
}

describe('MEC-019-R7 a rig can be drawn into a texture', () => {
  const canvas = { width: 1080, height: 2340 };
  it('fills the target Phaser is drawing into, not always the canvas', () => {
    expect(clipPoint({ ...canvas, projectionWidth: 1020, projectionHeight: 1020 }, 1020, 1020)).toEqual([1, -1]);
    expect(clipPoint({ ...canvas, projectionWidth: 1080, projectionHeight: 2340 }, 1080, 2340)).toEqual([1, -1]);
  });

  it('the installed Phaser keeps the size of the current target in projectionWidth and projectionHeight', () => {
    const renderer = readFileSync('node_modules/phaser/src/renderer/webgl/WebGLRenderer.js', 'utf8');
    expect(renderer).toMatch(/beginCapture: function[\s\S]*?this\.setProjectionMatrix\(width, height\);/);
    expect(renderer).toMatch(/this\.projectionWidth = width;\s*this\.projectionHeight = height;/);
  });
});
