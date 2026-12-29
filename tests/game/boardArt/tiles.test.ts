// BOARD-ART-R1, R3, R5..R7 poses of the ice tiles and the slide arrow (MEC-012-R2, R9).
import { expect, it } from 'vitest';
import type { SimSnapshot } from '../../../src/core';
import { boardArtPoses, type ArtPose } from '../../../src/game/art/boardArt';
import { telegraphCtx, telegraphPulse } from '../../../src/game/render/telegraph';
import { loadBalance } from '../../support/balance';

const b = loadBalance(), cfg = b.ui.boardArt, tel = telegraphCtx(b);
type Tile = SimSnapshot['tiles'][number];
const tile = (state: Tile['state'], o: Partial<Tile> = {}): Tile => ({ family: 'ice', id: 1, state, leftMs: 600, cells: [{ x: 3, y: 4, on: true }], ...o });
const poses = (tiles: Tile[], o: object = {}, reduced = false): ArtPose[] => boardArtPoses(
  { timeMs: 500, hazards: [], snipWall: [], tiles, headTile: null, snake: [{ x: 8, y: 8 }], dir: { x: 1, y: 0 },
    families: { coconut: [], gate: [], spike: [], npc: [], bird: null, bomb: [], shrink: null }, ...o } as unknown as SimSnapshot,
  { tel, reduced, cfg, crumbleMs: b.hazard.crumbleMs });

it('BOARD-ART-R1 active ice is one floor picture per cell; a cell that is not on has none', () => {
  const p = poses([tile('active', { cells: [{ x: 3, y: 4, on: true }, { x: 4, y: 4, on: false }] })]);
  expect(p).toHaveLength(1);
  expect(p[0]).toMatchObject({ x: 3, y: 4, scaleX: cfg.iceSize, alpha: cfg.iceAlpha, layer: 'ground' });
  expect(p[0]!.frame).toMatch(/^ice_[ab]$/);
});
it('BOARD-ART-R7 ice_a or ice_b depends only on the cell, and a row shows both', () => {
  const cells = [3, 4, 5, 6, 7].map(x => ({ x, y: 4, on: true })), frames = (id: number, timeMs: number) => poses([tile('active', { id, cells })], { timeMs }).map(p => p.frame);
  expect(frames(1, 0)).toEqual(frames(9, 7777));
  expect(new Set(frames(1, 0)).size).toBe(2);
});
it('BOARD-ART-R5 the ice warning shows every cell and follows the shared pulse', () => {
  const p = telegraphPulse(600, tel.warnMs.ice, tel.cfg, false), [a] = poses([tile('warn', { cells: [{ x: 3, y: 4, on: false }] })]);
  expect(a).toMatchObject({ frame: 'ice_warn', layer: 'ground' });
  expect(a!.scaleX).toBeCloseTo(cfg.iceSize * p.scale);
  expect(a!.alpha).toBeCloseTo(p.urgent ? 1 : p.alpha);
});
it('MOT-4-R6 the ice warning is fully visible in the last telegraphUrgentMs', () => {
  expect(poses([tile('warn', { leftMs: tel.cfg.telegraphUrgentMs })])[0]!.alpha).toBe(1);
});
it('BOARD-ART-R6 Reduce Motion: the ice warning does not change size', () => {
  for (const leftMs of [1400, 900, 100]) expect(poses([tile('warn', { leftMs })], {}, true)[0]!.scaleX).toBe(cfg.iceSize);
});
it('leaving ice is weaker than lying ice', () => { expect(cfg.fadeAlpha).toBeLessThan(cfg.iceAlpha); expect(poses([tile('fade')])[0]!.alpha).toBe(cfg.fadeAlpha); });
it('mud gives no pose: it is still drawn by code', () => { expect(poses([tile('active', { family: 'mud' })])).toEqual([]); });
it.each([[1, 0, 0], [0, 1, Math.PI / 2], [-1, 0, Math.PI], [0, -1, -Math.PI / 2]])('MEC-012-R9 the slide arrow lies ahead of the head and points along (%i, %i)', (x, y, rot) => {
  const p = poses([], { headTile: 'ice', dir: { x, y } });
  expect(p).toHaveLength(1);
  expect(p[0]).toMatchObject({ frame: 'ice_arrow', layer: 'top', x: 8 + x * cfg.iceArrowAhead, y: 8 + y * cfg.iceArrowAhead });
  expect(p[0]!.rotation).toBeCloseTo(rot);
});
it('MEC-012-R9 no arrow off the ice', () => { expect(poses([], { headTile: 'mud' })).toEqual([]); expect(poses([])).toEqual([]); });
