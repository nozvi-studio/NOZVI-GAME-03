// BOARD-ART-R1 R2 the painter: pictures when the atlas is there, the code drawing when it is not. Never both.
import { expect, it, vi } from 'vitest';
import type { SimSnapshot } from '../../../src/core';
import type { ArtPose } from '../../../src/game/art/boardArt';
import { BoardPainter } from '../../../src/game/board/BoardPainter';
import { boardLook } from '../../../src/game/render/biomePalette';
import { loadBalance } from '../../support/balance';
import { gfx } from '../../support/gfx';

const b = loadBalance(), path = [{ x: 0, y: 1 }, { x: 1, y: 1 }];
const PIECES = {
  spike: [{ id: 1, t: 0, lifeMs: 9000, ending: false, cells: [{ x: 3, y: 4, delay: 0, vis: 'up', warnLeftMs: 0 }] }],
  gate: [{ id: 2, t: 0, lifeMs: 9000, state: 'live', fence: [], gate: [{ x: 5, y: 4, delay: 0, vis: 'warn', warnLeftMs: 300 }] }],
  coconut: [{ id: 3, path, cell: path[1], state: 'move', t: 0, warnMs: 1500 }],
};
const tile = (family: 'ice' | 'mud') => ({ family, id: 1, state: 'active', leftMs: 100, cells: [{ x: 1, y: 2, on: true }] });
function paint(families: object, withArt: boolean, tiles: object[] = [], hazards: object[] = []) {
  const g = gfx(), snapshot = { timeMs: 100, tiles, snipWall: [], headTile: 'ice', snake: [{ x: 8, y: 8 }], dir: { x: 1, y: 0 }, terrains: [], hazards, fixedTerrain: { name: null, cells: [] },
    families: { coconut: [], gate: [], spike: [], npc: [], bird: null, bomb: [], shrink: null, ...families } } as unknown as SimSnapshot;
  const art = { sync: vi.fn(), reset: vi.fn(), destroy: vi.fn() };
  const layers = { terrain: g.g, hazards: g.g, ground: g.g, overlay: g.g };
  const p = new BoardPainter({ snap: vi.fn() } as never, b, {} as never, { layers, look: boardLook(4) } as never, {} as never, {} as never,
    { useHazardRig: true, syncHazards: vi.fn() } as never, withArt ? art as never : null);
  (p as unknown as { drawDangers(s: SimSnapshot, t: number, c: number): void }).drawDangers(snapshot, 100, 20);
  const mine = p as unknown as { drawFloorTiles(s: SimSnapshot, c: number): void; drawArrow(s: SimSnapshot, c: number): void };
  const before = g.calls.length; mine.drawFloorTiles(snapshot, 20); mine.drawArrow(snapshot, 20);
  return { calls: before, tileCalls: g.calls.length - before, art, painter: p, frames: (art.sync.mock.calls[0]?.[0] as ArtPose[] | undefined)?.map(q => q.frame) };
}
it('BOARD-ART-R1 with the atlas no gate, spike or coconut is drawn by code', () => {
  const r = paint(PIECES, true);
  expect(r.calls).toBe(0);
  expect(r.frames).toEqual(expect.arrayContaining(['spike_up', 'gate_warn', 'coconut_shell', 'lane_rest']));
});
it('BOARD-ART-R2 without the atlas the code drawing is used', () => { expect(paint(PIECES, false).calls).toBeGreaterThan(0); });
it('BOARD-ART-R1 the patrol monsters are pictures too; the bird is still drawn by code next to them', () => {
  const npc = [{ id: 1, variant: 'cat', path, cell: path[0], state: 'move', t: 0, warnMs: 0, dir: { x: 1, y: 0 } }];
  const r = paint({ ...PIECES, npc }, true);
  expect(r.calls).toBe(0);
  expect(r.frames).toEqual(expect.arrayContaining(['jelly_body', 'route_rest']));
  expect(paint({ npc }, false).calls).toBeGreaterThan(0); // BOARD-ART-R2
  const bird = paint({ npc, bird: { x: 3, y: 3, leftMs: 500, shadowMs: 3000 } }, true);
  expect(bird.calls).toBe(paint({ bird: { x: 3, y: 3, leftMs: 500, shadowMs: 3000 } }, true).calls);
  expect(bird.calls).toBeGreaterThan(0);
});
it('BOARD-ART-R1 with the atlas hedges, the storm ring and bombs are pictures only', () => {
  const garden = { shrink: { state: 'closed', leftMs: 500, cells: [{ x: 0, y: 0, on: true }] }, bomb: [{ id: 1, x: 4, y: 4, state: 'count', leftMs: 2900, area: [{ x: 4, y: 4 }, { x: 5, y: 4 }] }] };
  const hedge = [{ type: 'maze', state: 'solid', t: 9, warnMs: 2600, lifeMs: 9000, cells: [{ x: 7, y: 3, on: true, ageMs: 9 }] }];
  const r = paint(garden, true, [], hedge);
  expect(r.calls).toBe(0);
  expect(r.frames).toEqual(expect.arrayContaining(['hedge_block', 'ring_block', 'bomb_body', 'bomb_area']));
  expect(paint({}, false, [], hedge).calls).toBeGreaterThan(0); // BOARD-ART-R2
  expect(paint(garden, false).calls).toBeGreaterThan(0);
});
it('a new run hides the sprites, the end of the scene removes them', () => {
  const r = paint(PIECES, true);
  r.painter.reset(); expect(r.art.reset).toHaveBeenCalledOnce();
  r.painter.destroy(); expect(r.art.destroy).toHaveBeenCalledOnce();
});
it('BOARD-ART-R1 with the atlas ice and its arrow are pictures only; mud is still drawn by code', () => {
  const ice = paint({}, true, [tile('ice')]);
  expect(ice.tileCalls).toBe(0);
  expect(ice.frames).toEqual([expect.stringMatching(/^ice_[ab]$/), 'ice_arrow']);
  expect(paint({}, true, [tile('mud')]).tileCalls).toBeGreaterThan(0);
});
it('BOARD-ART-R2 without the atlas ice is drawn by code', () => { expect(paint({}, false, [tile('ice')]).tileCalls).toBeGreaterThan(0); });
