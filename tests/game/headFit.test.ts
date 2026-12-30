// HEAD-R1..R4 head size and place on Home and Skins; the live rig, the portrait and the locked shape are the same size.
import { describe, expect, it } from 'vitest';
import { SILHOUETTE_MARGIN, headScale, portraitTransform, rigHead, shardLevel } from '../../src/game/art/headFit';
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
  it('every head is equally tall in the holder; only a skin too wide for it stays smaller', () => {
    for (const t of [home, skins]) {
      const short = SKIN_IDS.filter(id => {
        const [x0, , x1, chin, top] = boxOf(id) as [number, number, number, number, number], s = headScale(x1 - x0, chin - top, 1, t);
        expect((x1 - x0) * s).toBeLessThanOrEqual(t.maxWidthFrac + 1e-9);
        return Math.abs((chin - top) * s - t.heightFrac) > 1e-6;
      });
      expect(short).toEqual(['axolotl']); // its gills would leave the screen
    }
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
  it('Skins: the chin stands on the plate and leaves its front rim visible', () => {
    const plateTop = cfg.metaFeetFrac - cfg.metaPedestalOverlapFrac;
    expect(skins.feetFrac).toBeGreaterThan(plateTop);
    expect(skins.feetFrac).toBeLessThan(plateTop + cfg.metaPedestalHeightFrac * 0.6);
  });
  it('an unknown skin gets no transform and no box; unknown bounds fall back to the header rule', () => {
    expect(portraitTransform('nobody', home)).toBe('');
    expect(rigHead('nobody')).toBeNull();
    expect(metaHeroPlacement(slot, canvas, 400, 800, cfg, null, home)).toEqual(metaHeroPlacement(slot, canvas, 400, 800, cfg, null));
  });
});

describe('ECO-R27 the shape of a locked skin fills with its shards', () => {
  const shown = (id: string, frac: number) => (shardLevel(id, frac) / 100) * SILHOUETTE_MARGIN - (SILHOUETTE_MARGIN - 1) / 2; // back to the portrait
  it.each(SKIN_IDS)('%s: empty at the chin, full at the top of the drawing, never beside it', id => {
    const [, y0, , chin] = boxOf(id) as [number, number, number, number];
    expect([shown(id, 0), shown(id, 1)]).toEqual([expect.closeTo(chin, 6), expect.closeTo(y0, 6)]);
    expect([shardLevel(id, -1), shardLevel(id, 2)]).toEqual([shardLevel(id, 0), shardLevel(id, 1)]);
  });
  it('the first pack shows on the flattest head too', () => {
    const chin = boxOf('axolotl')[3]!;
    expect(chin - shown('axolotl', 10 / 80)).toBeCloseTo((0.7305 - 0.2695) / 8, 6);
  });
  it('the filling has the box of the silhouette, and its stencil is the portrait without the margin', async () => {
    const width = `width: calc(var(--chars-hero-w) * ${SILHOUETTE_MARGIN})`;
    expect((await readRepoText('src/game/dom/styles/screens.css')).split('.d4-chars-silhouette {')[1]!.split('}')[0]).toContain(width);
    const fill = (await readRepoText('src/game/dom/styles/skins.css')).split('.d4-chars-fill {')[1]!.split('}')[0]!;
    expect(fill).toContain(width);
    expect(fill).toContain(`mask: var(--fill-shape) center / ${100 / SILHOUETTE_MARGIN}% no-repeat`);
  });
  it('an unknown skin fills the whole picture', () => expect([shardLevel('nobody', 0), shardLevel('nobody', 1)]).toEqual([90, 10]));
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
    for (const f of ['mystic', 'nav', 'screens', 'skins']) {
      const css = (await readRepoText(`src/game/dom/styles/${f}.css`)).replace(/\/\*[\s\S]*?\*\//g, '');
      for (const rule of css.match(/[^{}]*(?:d4-tile|d4-chars-silhouette|d4-chars-fill)[^{}]*\{[^{}]*\}/g) ?? []) expect(rule).not.toMatch(/filter:\s*(?!none)/);
    }
  });
});
