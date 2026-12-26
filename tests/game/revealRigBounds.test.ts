// META3-R48 the real Rigby2D runtime on the shipped rigs: what a rig draws has the shape of its portrait, so fitting it to the portrait's opaque box keeps the size.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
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
import { rigHead } from '../../src/game/art/headFit';
import heads from '../../src/game/art/skinHeads.json';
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

/** Alpha plane of an 8-bit RGBA or palette PNG. */
function png(path: string): { w: number; h: number; a: Uint8Array } {
  const d = readFileSync(path);
  const w = d.readUInt32BE(16), h = d.readUInt32BE(20), type = d[25]!;
  if (d[24] !== 8 || (type !== 6 && type !== 3)) throw new Error('png ' + d[24] + ' ' + type);
  const idat: Buffer[] = []; let trns: Buffer | null = null;
  for (let o = 8; o < d.length;) {
    const n = d.readUInt32BE(o), t = d.toString('ascii', o + 4, o + 8), body = d.subarray(o + 8, o + 8 + n);
    if (t === 'IDAT') idat.push(body);
    if (t === 'tRNS') trns = body;
    o += n + 12;
  }
  const raw = inflateSync(Buffer.concat(idat)), bpp = type === 6 ? 4 : 1, row = w * bpp;
  const px = new Uint8Array(row * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)]!;
    for (let x = 0; x < row; x++) {
      const v = raw[y * (row + 1) + 1 + x]!, a = x >= bpp ? px[y * row + x - bpp]! : 0, b = y ? px[(y - 1) * row + x]! : 0, c = y && x >= bpp ? px[(y - 1) * row + x - bpp]! : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      px[y * row + x] = v + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]!;
    }
  }
  const al = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) al[i] = type === 6 ? px[i * 4 + 3]! : trns?.[px[i]!] ?? 255;
  return { w, h, a: al };
}
/** Left, right, bottom and top edge (skeleton units) of the pixels with alpha above 24 that the posed rig draws from its real atlas. */
function alphaSpan(id: string, atlas: string, rig: { skeleton: unknown; pose: unknown }): [number, number, number, number] {
  const regions = new Map<string, unknown>();
  let page: ReturnType<typeof png> | null = null, name = '';
  for (const line of atlas.split(/\r?\n/)) {
    if (line.endsWith('.webp')) page = png(`assets/raw/png/skins/${id}/${line.replace('.webp', '.png')}`); // ASSET-R14 the lossless master, same size
    else if (line.startsWith('bounds:')) {
      const [x, y, w, h] = line.slice(7).split(',').map(Number) as [number, number, number, number];
      const p = page!;
      regions.set(name, { tex: p, trim: [0, 0, 1, 1], map: (u: number, v: number, out: number[]) => { out[0] = (x + u * w) / p.w; out[1] = (y + v * h) / p.h; return out; } });
    } else if (line && !line.includes(':')) name = line;
  }
  let left = Infinity, right = -Infinity, bottom = Infinity, top = -Infinity;
  const draw = rigbyPhaser(Phaser).internals.drawSkeleton as unknown as (s: unknown, p: unknown, t: (n: string) => unknown, emit: (tex: ReturnType<typeof png>, blend: string, pos: number[], uvs: number[], tris: number[], light: number[]) => void) => void;
  draw(rig.skeleton, rig.pose, n => regions.get(n) ?? null, (tex, blend, pos, uvs, tris, light) => {
    if (!((light[3] ?? 0) > 0) || blend !== 'normal') return;
    for (let k = 0; k < tris.length; k += 3) {
      const [a, b, c] = [tris[k]!, tris[k + 1]!, tris[k + 2]!];
      const ax = pos[a * 2]!, ay = pos[a * 2 + 1]!, bx = pos[b * 2]!, by = pos[b * 2 + 1]!, cx = pos[c * 2]!, cy = pos[c * 2 + 1]!;
      const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (!det) continue;
      for (let y = Math.floor(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++) {
        for (let x = Math.floor(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
          const w1 = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / det;
          const w2 = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / det;
          const w0 = 1 - w1 - w2;
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const u = w0 * uvs[a * 2]! + w1 * uvs[b * 2]! + w2 * uvs[c * 2]!;
          const v = w0 * uvs[a * 2 + 1]! + w1 * uvs[b * 2 + 1]! + w2 * uvs[c * 2 + 1]!;
          if (tex.a[Math.min(tex.h - 1, Math.floor(v * tex.h)) * tex.w + Math.min(tex.w - 1, Math.floor(u * tex.w))]! <= 24) continue;
          left = Math.min(left, x);
          right = Math.max(right, x);
          bottom = Math.min(bottom, y);
          top = Math.max(top, y);
        }
      }
    }
  });
  return [left, right, bottom, top];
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

  it('META3-R48 at the handoff pose the centre of what is visible is the centre the rig is placed by (within 1.5% of its width)', () => {
    // The fit puts the drawn box centre on the portrait's opaque centre, so this delta is the sideways jump. Fidgets move the head on purpose afterwards.
    for (const id of Object.keys(PORTRAITS)) {
      const cached = load(id) as { skeleton: unknown; atlas?: unknown };
      const Skeleton = rigbyPhaser(Phaser).RigbySkeleton;
      const scene = { cache: { custom: { rigby2d: { get: () => ({ skeleton: cached.skeleton, atlas: { pages: [] }, pages: new Map(), textures: null }) } } } };
      const rig = new Skeleton(scene as never, 0, 0, id, 'idle', true);
      rig.state.apply(rig.skeleton, rig.pose);
      const b = visibleBoundsOf(rig.skeleton, rig.pose)!;
      const [left, right] = alphaSpan(id, readFileSync(`public/skins/${id}/${id}.atlas`, 'utf8'), rig);
      expect(Math.abs(b.x! + b.width / 2 - (left + right) / 2) / (right - left), id).toBeLessThan(0.015);
    }
  });
});

describe('HEAD-R1 the head box of every rig', () => {
  it.each(Object.keys(heads))('%s: rigHead() is what the resting rig really draws (within 2 units)', id => {
    const { skeleton } = load(id);
    const Skeleton = rigbyPhaser(Phaser).RigbySkeleton;
    const scene = { cache: { custom: { rigby2d: { get: () => ({ skeleton, atlas: { pages: [] }, pages: new Map(), textures: null }) } } } };
    const rig = new Skeleton(scene as never, 0, 0, id, 'idle', true);
    rig.state.apply(rig.skeleton, rig.pose);
    const [left, right, bottom, top] = alphaSpan(id, readFileSync(`public/skins/${id}/${id}.atlas`, 'utf8'), rig);
    const head = rigHead(id)!;
    expect(head).not.toBeNull(); // a new skin: add its height (top - bottom) to src/game/art/skinRigHeights.json
    expect(Math.abs(head.height - (top - bottom))).toBeLessThanOrEqual(2);
    expect(Math.abs(bottom)).toBeLessThanOrEqual(2);
    expect(Math.abs(head.width - (right - left))).toBeLessThanOrEqual(5);
  });
});
