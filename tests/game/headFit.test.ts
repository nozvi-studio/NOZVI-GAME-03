// HEAD-R1..R4 head size and place on Home and Skins; the live rig, the portrait and the locked shape are the same size.
import { describe, expect, it } from 'vitest';
import { SILHOUETTE_MARGIN, headScale, portraitTransform, rigHead } from '../../src/game/art/headFit';
import { metaHeroPlacement } from '../../src/game/art/snakeRigModel';
import { skinAssetPath } from '../../src/game/art/skinAssets';
import { SKIN_IDS } from '../../src/game/art/skins';
import heads from '../../src/game/art/skinHeads.json';
import { loadBalance } from '../support/balance';
import { readRepoText, repoFileExists } from './dom/readText';

const cfg = loadBalance().ui.snakeRig;
const { home, skins } = cfg.heads;
const canvas = { left: 0, top: 0, width: 400, height: 800 };
const slot = { left: 100, top: 200, width: 200, height: 200 };
const boxOf = (id: string) => (heads as Record<string, number[]>)[id]!;
const drawn = (id: string, t: typeof home) => { // the portrait's head box after its transform, in slot fractions
  const m = /^translate\((-?[\d.]+)%, (-?[\d.]+)%\) scale\(([\d.]+)\)$/.exec(portraitTransform(id, t))!;
  const [tx, ty, s] = [Number(m[1]) / 100, Number(m[2]) / 100, Number(m[3])];
  const at = (v: number, t: number) => 0.5 + (v - 0.5) * s + t;
  const [x0, y0, x1, y1] = boxOf(id) as [number, number, number, number];
  return { left: at(x0, tx), top: at(y0, ty), right: at(x1, tx), bottom: at(y1, ty) };
};

describe('HEAD-R1 HEAD-R2 head size and place', () => {
  it('Home: two shapes with the same width x height area get the same visual size', () => {
    const tall = headScale(140, 150, 200, home), square = headScale(144.914, 144.914, 200, home);
    expect(Math.sqrt(140 * 150) * tall).toBeCloseTo(200 * home.sizeFrac, 1);
    expect(tall).toBeCloseTo(square, 3);
  });
  it('a very wide or very tall head stops at the limit', () => {
    expect(400 * headScale(400, 50, 200, home)).toBeCloseTo(200 * home.maxWidthFrac);
    expect(400 * headScale(50, 400, 200, home)).toBeCloseTo(200 * home.maxHeightFrac);
  });
  it.each(SKIN_IDS)('%s: portrait and live rig cover the same box on both screens', id => {
    for (const t of [home, skins]) {
      const d = drawn(id, t), rig = rigHead(id)!;
      const p = metaHeroPlacement(slot, canvas, 800, 1600, cfg, rig, t); // the game is twice the page
      expect((d.left + d.right) / 2).toBeCloseTo(0.5, 2);
      expect(d.bottom).toBeCloseTo(t.feetFrac, 2);
      expect((rig.width * p.scale) / 400).toBeCloseTo(d.right - d.left, 2);
      expect((rig.height * p.scale) / 400).toBeCloseTo(d.bottom - d.top, 2);
      expect(p.feetY / 2).toBeCloseTo(200 + 200 * t.feetFrac);
    }
  });
  it.each(SKIN_IDS)('Skins: %s keeps the size its portrait file gives it and its chin stays inside the plate', id => {
    const d = drawn(id, skins), [x0, , x1] = boxOf(id) as [number, number, number];
    expect(d.right - d.left).toBeCloseTo(x1 - x0, 1);
    const plateTop = cfg.metaFeetFrac - cfg.metaPedestalOverlapFrac, plateH = cfg.metaPedestalHeightFrac;
    expect(d.bottom).toBeGreaterThan(plateTop);
    expect(d.bottom).toBeLessThan(plateTop + plateH * 0.6); // the front rim stays visible
  });
  it('an unknown skin gets no transform and no box; unknown bounds fall back to the header rule', () => {
    expect(portraitTransform('nobody', home)).toBe('');
    expect(rigHead('nobody')).toBeNull();
    expect(metaHeroPlacement(slot, canvas, 400, 800, cfg, null, home)).toEqual(metaHeroPlacement(slot, canvas, 400, 800, cfg, null));
  });
});

describe('HEAD-R3 ready-made pictures', () => {
  it.each(SKIN_IDS)('%s has a tile, a locked tile and a silhouette', async id => {
    for (const f of ['thumb', 'thumbLocked', 'silhouette'] as const) expect([f, await repoFileExists(`public/${skinAssetPath(id, f)}`)]).toEqual([f, true]);
  });
  it('the table covers exactly the skins of the game', () => expect(Object.keys(heads).sort()).toEqual([...SKIN_IDS].sort()));
  it('the tool and the game agree on the silhouette margin', async () => {
    expect(await readRepoText('tools/skins/heads.py')).toContain(`SIL_MARGIN, SIL_CSS = 480, ${SILHOUETTE_MARGIN},`);
  });
  it('HEAD-R4 the Skins tray and the locked preview use no CSS filter', async () => {
    for (const f of ['mystic', 'nav', 'screens']) {
      const css = (await readRepoText(`src/game/dom/styles/${f}.css`)).replace(/\/\*[\s\S]*?\*\//g, '');
      for (const rule of css.match(/[^{}]*(?:d4-tile|d4-chars-silhouette)[^{}]*\{[^{}]*\}/g) ?? []) expect(rule).not.toMatch(/filter:\s*(?!none)/);
    }
  });
});
