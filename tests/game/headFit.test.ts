// HEAD-R1..R4 every skin's head has the same visual size on Home and Skins, and stands on the feet line.
import { describe, expect, it } from 'vitest';
import { SILHOUETTE_MARGIN, evenHeadScale, portraitTransform } from '../../src/game/art/headFit';
import { metaHeroPlacement } from '../../src/game/art/snakeRigModel';
import { skinAssetPath } from '../../src/game/art/skinAssets';
import { SKIN_IDS } from '../../src/game/art/skins';
import heads from '../../src/game/art/skinHeads.json';
import { loadBalance } from '../support/balance';
import { readRepoText, repoFileExists } from './dom/readText';

const cfg = loadBalance().ui.snakeRig;
const canvas = { left: 0, top: 0, width: 400, height: 800 };
const slot = { left: 100, top: 200, width: 200, height: 200 };
const boxOf = (id: string) => (heads as Record<string, number[]>)[id]!;
const drawn = (id: string) => { // the portrait's head box after its transform, in slot fractions
  const m = /^translate\((-?[\d.]+)%, (-?[\d.]+)%\) scale\(([\d.]+)\)$/.exec(portraitTransform(id, cfg))!;
  const [tx, ty, s] = [Number(m[1]) / 100, Number(m[2]) / 100, Number(m[3])];
  const at = (v: number, t: number) => 0.5 + (v - 0.5) * s + t;
  const [x0, y0, x1, y1] = boxOf(id) as [number, number, number, number];
  return { left: at(x0, tx), top: at(y0, ty), right: at(x1, tx), bottom: at(y1, ty) };
};

describe('HEAD-R1 one visual size', () => {
  it('scales two shapes with the same width x height area to the same size', () => {
    const tall = evenHeadScale(140, 150, 200, cfg), square = evenHeadScale(144.914, 144.914, 200, cfg);
    expect(Math.sqrt(140 * 150) * tall).toBeCloseTo(200 * cfg.evenHead.sizeFrac, 1);
    expect(tall).toBeCloseTo(square, 3);
  });
  it('a very wide or very tall head stops at the limit', () => {
    expect(400 * evenHeadScale(400, 50, 200, cfg)).toBeCloseTo(200 * cfg.evenHead.maxWidthFrac);
    expect(400 * evenHeadScale(50, 400, 200, cfg)).toBeCloseTo(200 * cfg.evenHead.maxHeightFrac);
  });
  it('the live rig: even fit, bottom of the drawn head on the feet line', () => {
    const b = { x: -90, y: 12, width: 180, height: 90 };
    const p = metaHeroPlacement(slot, canvas, 800, 1600, cfg, b, 'even');
    expect(p.scale).toBeCloseTo(evenHeadScale(180, 90, 400, cfg));
    expect(p.feetY - 12 * p.scale).toBeCloseTo((200 + 200 * cfg.metaFeetFrac) * 2);
    expect(p.x).toBeCloseTo(400);
  });
  it('an even slot whose bounds are unknown falls back to the header rule', () => {
    expect(metaHeroPlacement(slot, canvas, 400, 800, cfg, null, 'even')).toEqual(metaHeroPlacement(slot, canvas, 400, 800, cfg, null));
  });
});

describe('HEAD-R2 the still portrait follows the same rule', () => {
  it.each(SKIN_IDS)('%s', id => {
    const d = drawn(id), w = d.right - d.left, h = d.bottom - d.top;
    expect((d.left + d.right) / 2).toBeCloseTo(0.5, 2);
    expect(d.bottom).toBeCloseTo(cfg.metaFeetFrac, 2);
    const limited = w > cfg.evenHead.maxWidthFrac - 0.01 || h > cfg.evenHead.maxHeightFrac - 0.01;
    if (!limited) expect(Math.sqrt(w * h)).toBeCloseTo(cfg.evenHead.sizeFrac, 2);
    expect(Math.sqrt(w * h)).toBeGreaterThan(cfg.evenHead.sizeFrac * 0.9);
  });
  it('an unknown skin gets no transform', () => expect(portraitTransform('nobody', cfg)).toBe(''));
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
