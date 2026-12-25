// RUN-LOOK-R1 RUN-LOOK-R2 the picture behind the board.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { runBackdropKey } from '../../src/game/hud/hudIcons';
import { HEIGHT, setHeight, VIEW, WIDTH } from '../../src/game/layout';
import { screenBackground } from '../../src/game/ui/background';
import { bgKey } from '../../src/game/ui/backgroundSpec';

vi.mock('../../src/game/viewport', () => ({ setBandColor: () => {} }));
afterEach(() => setHeight(VIEW.minH));

const PICTURE = { width: 720, height: 1280 };
function stage(loaded: readonly string[]) {
  const images: { key: string; scale: number; depth: number; tints: number }[] = [];
  const keys = new Set(loaded);
  const ctx = { fillStyle: '', fillRect() {}, createLinearGradient: () => ({ addColorStop() {} }) };
  const scene = {
    cameras: { main: { setBackgroundColor() {} } },
    textures: { exists: (k: string) => keys.has(k), createCanvas: (k: string) => { keys.add(k); return { getContext: () => ctx, refresh() {} }; } },
    add: { image: (_x: number, _y: number, key: string) => {
      const o = { key, scale: 1, depth: 0, tints: 0 };
      images.push(o);
      const img = { ...PICTURE, setOrigin: () => img, setDepth: (d: number) => { o.depth = d; return img; },
        setScale: (s: number) => { o.scale = s; return img; }, setTint: () => { o.tints++; return img; } };
      return img;
    } },
  };
  return { images, show: (biome: number) => screenBackground(scene as unknown as Phaser.Scene, biome, true) };
}

describe('RUN-LOOK-R1 backdrops', () => {
  it.each([1, 2, 3, 4, 5, 6])('biome %i shows its own picture, full screen and not dimmed', n => {
    for (const h of [960, 1320]) {
      setHeight(h);
      const s = stage([runBackdropKey(n)]);
      s.show(n);
      const img = s.images[0]!;
      expect(img).toMatchObject({ key: runBackdropKey(n), depth: -1000, tints: 0 });
      expect(PICTURE.width * img.scale).toBeGreaterThanOrEqual(WIDTH);
      expect(PICTURE.height * img.scale).toBeGreaterThanOrEqual(HEIGHT);
    }
  });
  it('six biomes have six pictures; other numbers fall back to the nearest', () => {
    expect(new Set([1, 2, 3, 4, 5, 6].map(runBackdropKey)).size).toBe(6);
    expect(runBackdropKey(0)).toBe(runBackdropKey(1));
    expect(runBackdropKey(9)).toBe(runBackdropKey(6));
  });
  it.each([1, 4, 6])('RUN-LOOK-R2 biome %i without its picture shows the flat biome colour', n => {
    const s = stage([]);
    s.show(n);
    expect(s.images.map(i => i.key)).toEqual([bgKey(n, WIDTH, HEIGHT, true)]);
  });
});
