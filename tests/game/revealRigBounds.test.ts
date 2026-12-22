// META3-R48 the real Rigby2D runtime on the shipped rigs: what a rig draws has the shape of its portrait, so fitting it to the portrait's opaque box keeps the size.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => {
  class Base {
    scene: unknown;
    constructor(scene?: unknown) { this.scene = scene; }
    setPosition(): this { return this; }
    setSize(): this { return this; }
    setDisplayOrigin(): this { return this; }
    initPipeline(): void {}
    on(): this { return this; }
    once(): this { return this; }
    emit(): boolean { return true; }
  }
  const Mixin = {};
  const components = new Proxy({}, { get: () => Mixin });
  return {
    default: {
      Class: { mixin: () => {} },
      Plugins: { ScenePlugin: Base },
      GameObjects: { GameObject: Base, Extern: Base, Components: components },
      Display: { Canvas: {} },
      BlendModes: { NORMAL: 0 },
    },
  };
});

import Phaser from 'phaser';
import { visibleBoundsOf } from '../../src/game/art/rigBatch';
import { rigbyPhaser } from '../../src/game/vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';

// opaque box (alpha > 24) of public/skins/<id>/portrait.webp, px of 512
const PORTRAITS = { hamster: [456, 396], tuxedo: [458, 361], snake: [458, 417], mangocat: [344, 457], axolotl: [456, 236] } as const;

/** The parsed skeleton, as the plugin's own file loader caches it. */
function load(id: string): { skeleton: unknown } {
  let loader: (key: string, skel: string, atlas: string) => void = () => {};
  const Plugin = rigbyPhaser(Phaser).RigbyPlugin as unknown as new (s: unknown, m: unknown, k: string) => unknown;
  new Plugin({}, { registerFileType: (_n: string, fn: typeof loader) => { loader = fn; }, registerGameObject: () => {} }, 'rigby');
  const done: ((a: unknown, b: unknown, data: unknown) => void)[] = [];
  let cached: { skeleton: unknown } | null = null;
  const self = {
    once: (_e: string, fn: (typeof done)[number]) => { done.push(fn); }, binary: () => {}, text: () => {}, image: () => {},
    scene: { textures: { exists: () => true } },
    cacheManager: { custom: { rigby2d: { add: (_k: string, v: { skeleton: unknown }) => { cached = v; } } }, binary: { remove: () => {} }, text: { remove: () => {} } },
  };
  loader.call(self, id, `${id}.json`, `${id}.atlas`);
  const json = readFileSync(`public/skins/${id}/${id}.json`);
  done[0]!(null, null, json.buffer.slice(json.byteOffset, json.byteOffset + json.byteLength));
  done[1]!(null, null, readFileSync(`public/skins/${id}/${id}.atlas`, 'utf8'));
  return cached!;
}

describe('META3-R48 drawn rig bounds vs portrait', () => {
  it('META3-R48 the idle rig draws the same shape as its portrait (within 3%), unlike its header box', () => {
    for (const [id, [w, h]] of Object.entries(PORTRAITS)) {
      const { skeleton } = load(id);
      const Skeleton = rigbyPhaser(Phaser).RigbySkeleton;
      const scene = { cache: { custom: { rigby2d: { get: () => ({ skeleton, atlas: { pages: [] }, pages: new Map(), textures: null }) } } } };
      const rig = new Skeleton(scene as never, 0, 0, id, 'idle', true);
      rig.state.apply(rig.skeleton, rig.pose);
      const b = visibleBoundsOf(rig.skeleton, rig.pose)!;
      expect(b, id).not.toBeNull();
      expect(Math.abs(b.width / b.height / (w / h) - 1), id).toBeLessThan(0.03);
    }
  });
});
