// BOARD-ART-R3..R7 R13 R14 hedges, the storm ring and bombs as pictures.
import { expect, it } from 'vitest';
import type { SimSnapshot } from '../../../src/core';
import { boardArtPoses, type ArtPose } from '../../../src/game/art/boardArt';
import { telegraphCtx } from '../../../src/game/render/telegraph';
import { loadBalance } from '../../support/balance';

const b = loadBalance(), cfg = b.ui.boardArt, FADE = b.hazard.crumbleMs;
type Opts = { reduced?: boolean; timeMs?: number; beat?: number };
const poses = (o: { hazards?: object[]; shrink?: object; bomb?: object[] }, { reduced = false, timeMs = 1000, beat = 1 }: Opts = {}): ArtPose[] =>
  boardArtPoses({ timeMs, tiles: [], snipWall: [], headTile: null, snake: [{ x: 9, y: 9 }], hazards: o.hazards ?? [],
    families: { coconut: [], gate: [], spike: [], npc: [], bird: null, bomb: o.bomb ?? [], shrink: o.shrink ?? null } } as unknown as SimSnapshot,
  { tel: telegraphCtx(b, () => beat), reduced, cfg, crumbleMs: FADE });
const hedge = (state: string, t: number, on = state === 'solid', n = 3) =>
  ({ type: 'maze', state, t, warnMs: b.maze.warnMs, lifeMs: 11350, cells: Array.from({ length: n }, (_, i) => ({ x: 7 + i, y: 3, on, ageMs: t })) });
const RING = Array.from({ length: 25 }, (_, i) => ({ x: i % 5, y: Math.floor(i / 5) })).filter(c => c.x % 4 === 0 || c.y % 4 === 0);
const ring = (state: string, leftMs: number, on = state === 'closed') => ({ state, leftMs, cells: RING.map(c => ({ ...c, on })) });
const AREA = [[8, 5], [9, 5], [10, 5], [7, 5], [6, 5], [8, 6], [8, 7], [8, 4], [8, 3]].map(([x, y]) => ({ x, y }));
const bomb = (state: string, leftMs: number, area = AREA) => ({ id: 1, x: 8, y: 5, state, leftMs, area });
const names = (p: ArtPose[]) => p.map(q => q.frame);
const least = (p: ArtPose) => Math.min(p.scaleX, p.scaleY);

it('BOARD-ART-R3 a hedge warns with an open frame, stands as a full cube, and is small and pale at once when it crumbles', () => {
  expect(names(poses({ hazards: [hedge('warn', 500)] }))).toEqual(Array(3).fill('hedge_warn'));
  for (const t of [0, 5, 100, 5000]) for (const p of poses({ hazards: [hedge('solid', t)] })) {
    expect(p.frame).toMatch(/^hedge_(block|face)$/);
    expect(least(p)).toBeGreaterThanOrEqual(0.9);
    expect(p.alpha).toBe(1);
  }
  for (const t of [0, FADE / 2, FADE]) for (const p of poses({ hazards: [hedge('crumble', t)] })) {
    expect(least(p)).toBeLessThan(0.9);
    expect(p.alpha).toBeLessThanOrEqual(cfg.fadeAlpha);
  }
});
it('BOARD-ART-R9 at most one face per three hedge cells, fixed by its place', () => {
  const frames = names(poses({ hazards: [hedge('solid', 10, true, 6)] }));
  expect(frames.filter(f => f === 'hedge_face')).toHaveLength(2);
  expect(names(poses({ hazards: [hedge('solid', 9000, true, 6)] }))).toEqual(frames);
});
it('HM-R6 a cell that waits for the snake keeps warning', () => {
  const h = hedge('solid', 10); h.cells[1]!.on = false;
  expect(names(poses({ hazards: [h] }))).toEqual(['hedge_block', 'hedge_warn', 'hedge_block']);
  const r = ring('closed', 100); r.cells[2]!.on = false;
  expect(names(poses({ shrink: r })).filter(f => /^ring_(warn|edge)$/.test(f))).toHaveLength(1);
});
it('BOARD-ART-R3 the ring warns with arrows into the board, stands full, then fades', () => {
  const at = (p: ArtPose[], x: number, y: number) => p.find(q => q.x === x && q.y === y)!.rotation;
  const warn = poses({ shrink: ring('warn', 900) });
  expect(new Set(names(warn))).toEqual(new Set(['ring_warn', 'ring_edge']));
  expect(names(warn).filter(f => f === 'ring_warn')).toHaveLength(RING.length / 2); // a calmer ring: every second cell has the arrow
  // The picture points down: a turn of a quarter to the left points it right.
  expect([at(warn, 2, 0), at(warn, 2, 4), at(warn, 0, 2), at(warn, 4, 2)]).toEqual([0, Math.PI, -Math.PI / 2, Math.PI / 2]);
  for (const p of poses({ shrink: ring('closed', 3000) })) { expect(p.frame).toBe('ring_block'); expect(least(p)).toBeGreaterThanOrEqual(0.9); }
  for (const p of poses({ shrink: ring('fade', FADE) })) { expect(least(p)).toBeLessThan(0.9); expect(p.alpha).toBeLessThanOrEqual(cfg.fadeAlpha); }
});
it.each([[3000, 3, 'bomb_calm'], [2001, 3, 'bomb_calm'], [2000, 2, 'bomb_calm'], [1000, 1, 'bomb_panic'], [1, 1, 'bomb_panic']])('BOARD-ART-R14 %i ms left: digit %i, %s', (left, digit, face) => {
  const p = poses({ bomb: [bomb('count', left)] });
  const hot = face === 'bomb_panic', area = hot ? 'bomb_area_hot' : 'bomb_area';
  expect(names(p).filter(f => f !== area)).toEqual([hot ? 'bomb_hot' : 'bomb_body', face, 'bomb_spark', `digit_${digit}`]);
  expect(names(p).filter(f => f === area)).toHaveLength(8);
});
it('BOARD-ART-R13 the bomb swells in its last second and never gets smaller than its cell shows', () => {
  const size = (left: number, timeMs: number, reduced = false) => least(poses({ bomb: [bomb('count', left)] }, { timeMs, reduced }).find(p => p.frame === 'bomb_hot')!);
  const last = Array.from({ length: 40 }, (_, i) => size(900, i * 20));
  expect(Math.max(...last)).toBeGreaterThan(cfg.storm.bombSize);
  expect(Math.min(...last)).toBeGreaterThanOrEqual(0.9);
  expect(new Set(Array.from({ length: 10 }, (_, i) => size(900, i * 20, true))).size).toBe(1);
});
it('BOARD-ART-R3 R4 the blast fills exactly the cells of the cross, also in a corner', () => {
  const corner = [{ x: 8, y: 5 }, { x: 9, y: 5 }, { x: 8, y: 6 }];
  for (const area of [AREA, corner]) {
    const p = poses({ bomb: [bomb('active', 40, area)] });
    expect([...new Set(p.map(q => `${q.x},${q.y}`))].sort()).toEqual(area.map(c => `${c.x},${c.y}`).sort());
    for (const q of p) {
      expect(least(q)).toBeGreaterThanOrEqual(0.9);
      if (q.x !== 8 || q.y !== 5) expect(q.rotation).toBe(q.x === 8 ? Math.PI / 2 : 0);
    }
  }
  expect(names(poses({ bomb: [bomb('warn', 500)] }))).toEqual(['bomb_warn']);
});
it('BOARD-ART-R6 Reduce Motion: the same picture at any moment of a state', () => {
  const all = (timeMs: number) => poses({ hazards: [hedge('warn', timeMs), { ...hedge('solid', timeMs), cells: [{ x: 1, y: 1, on: true, ageMs: 0 }] }], shrink: ring('warn', 1500 - timeMs), bomb: [bomb('count', 2900 - timeMs)] }, { reduced: true, timeMs, beat: 1.2 });
  expect(all(100)).toEqual(all(700));
});
