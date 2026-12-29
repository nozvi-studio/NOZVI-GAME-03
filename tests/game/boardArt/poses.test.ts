// BOARD-ART-R3..R7, R13, R14 poses of the pieces of biome 4.
import { expect, it } from 'vitest';
import type { SimSnapshot } from '../../../src/core';
import { boardArtPoses, type ArtPose } from '../../../src/game/art/boardArt';
import { telegraphCtx, telegraphPulse, type TelegraphCtx } from '../../../src/game/render/telegraph';
import { loadBalance } from '../../support/balance';

const b = loadBalance(), cfg = b.ui.boardArt, TEL = telegraphCtx(b);
const poses = (families: object, o: { timeMs?: number; reduced?: boolean; tel?: TelegraphCtx } = {}): ArtPose[] => boardArtPoses(
  { timeMs: o.timeMs ?? 500, tiles: [], hazards: [], snipWall: [], headTile: null, snake: [], families: { coconut: [], gate: [], spike: [], npc: [], bird: null, bomb: [], shrink: null, ...families } } as unknown as SimSnapshot,
  { tel: o.tel ?? TEL, reduced: o.reduced ?? false, cfg, crumbleMs: b.hazard.crumbleMs });
const cell = (vis: string, warnLeftMs = 0) => ({ x: 3, y: 4, delay: 0, vis, warnLeftMs });
const spike = (vis: string, left = 0, ending = false) => ({ spike: [{ id: 1, t: 0, lifeMs: 9000, ending, cells: [cell(vis, left)] }] });
const gate = (vis: string, left = 0, state = 'live') => ({ gate: [{ id: 2, t: 0, lifeMs: 9000, state, fence: [], gate: [cell(vis, left)] }] });
const RIGHT = [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }];
const coconut = (state: string, at: number, path = RIGHT, t = 0) => ({ coconut: [{ id: 5, path, cell: state === 'warn' ? null : path[at], state, t, warnMs: 1500 }] });
const only = (p: ArtPose[]): ArtPose => { expect(p).toHaveLength(1); return p[0]!; };

it.each([['down', 'spike_flat', 'gate_open'], ['warn', 'spike_warn', 'gate_warn'], ['up', 'spike_up', 'gate_closed']])('BOARD-ART-R3 %s shows %s / %s', (vis, s, g) => {
  expect(only(poses(spike(vis, 400))).frame).toBe(s);
  expect(only(poses(gate(vis, 400))).frame).toBe(g);
});
it('BOARD-ART-R3 a deadly piece keeps at least 0.90 of its size through the whole hit beat', () => {
  for (const k of [1, 1.05, b.motion.telegraphSnapScale]) {
    const tel = { ...TEL, beat: () => k };
    const s = only(poses(spike('up'), { tel })), g = only(poses(gate('up'), { tel }));
    expect(Math.min(s.scaleX, s.scaleY)).toBeGreaterThanOrEqual(0.9 * cfg.spikeSize);
    expect(Math.min(g.scaleX, g.scaleY)).toBeGreaterThanOrEqual(0.9 * cfg.gateSize);
  }
});
it('BOARD-ART-R3 a cell held in warn under the snake keeps the warn picture', () => {
  expect(only(poses(spike('warn', 0))).frame).toBe('spike_warn');
  expect(only(poses(gate('warn', 0))).frame).toBe('gate_warn');
});
it('BOARD-ART-R5 the warning follows the shared pulse', () => {
  const p = telegraphPulse(600, b.spike.warnMs, b.motion), a = only(poses(spike('warn', 600)));
  expect(a.scaleX).toBeCloseTo(cfg.warnSize * p.scale);
  expect(a.x).toBe(3);
});
it('BOARD-ART-R6 Reduce Motion: still, full alpha, one picture per state', () => {
  for (const timeMs of [0, 60, 777]) {
    const w = only(poses(spike('warn', 100), { timeMs, reduced: true }));
    expect(w).toMatchObject({ x: 3, y: 4, scaleX: cfg.warnSize, scaleY: cfg.warnSize, rotation: 0, alpha: 1 });
    const roll = poses(coconut('move', 1), { timeMs, reduced: true });
    expect(roll.filter(p => p.layer === 'danger').map(p => p.frame)).toEqual(['coconut_shell', 'coconut_face']);
    expect(roll.find(p => p.frame === 'coconut_shell')!.rotation).toBe(0);
  }
});
it('BOARD-ART-R4 the coconut sits on its cell, and is absent while it warns', () => {
  expect(poses(coconut('warn', 0)).some(p => p.frame.startsWith('coconut'))).toBe(false);
  for (const f of ['coconut_shell', 'coconut_face']) expect(poses(coconut('move', 1)).find(p => p.frame === f), f).toMatchObject({ x: 1, y: 1 });
});
it('BOARD-ART-R14 the shell turns, the face stays upright, the trail lies behind', () => {
  const p = poses(coconut('move', 1), { timeMs: 510 });
  expect(p.find(q => q.frame === 'coconut_shell')!.rotation).not.toBe(0);
  expect(p.find(q => q.frame === 'coconut_face')!.rotation).toBe(0);
  expect(p.find(q => q.frame === 'coconut_trail')!.x).toBeLessThan(1);
});
it('BOARD-ART-R13 the coconut blinks at a time given by the snapshot only', () => {
  const frames = Array.from({ length: cfg.blinkEveryMs }, (_, t) => poses(coconut('move', 1), { timeMs: t }).some(p => p.frame === 'coconut_blink'));
  expect(frames.filter(Boolean)).toHaveLength(cfg.blinkMs);
});
it.each([[[1, 0], 0], [[0, 1], Math.PI / 2], [[-1, 0], Math.PI], [[0, -1], -Math.PI / 2]] as const)('lane pictures point along the path %j', (d, rot) => {
  const path = [0, 1, 2].map(i => ({ x: 5 + d[0] * i, y: 5 + d[1] * i })), lanes = poses(coconut('warn', 0, path, 300));
  expect(lanes.map(p => p.frame)).toEqual(['lane_warn', 'lane_warn', 'lane_warn']);
  for (const p of lanes) { expect(p.rotation).toBeCloseTo(rot); expect(p.layer).toBe('ground'); }
});
it('a rolling lane is quiet, ends behind the coconut and gives way to a warning lane that crosses it', () => {
  const lane = (p: ArtPose[]): string[] => p.filter(q => q.layer === 'ground').map(q => `${q.frame}@${q.x},${q.y}`);
  expect(lane(poses(coconut('move', 1)))).toEqual(['lane_rest@1,1', 'lane_rest@2,1']);
  const down = { id: 6, path: [{ x: 2, y: 0 }, { x: 2, y: 1 }], cell: null, state: 'warn', t: 0, warnMs: 1500 };
  expect(lane(poses({ coconut: [...coconut('move', 1).coconut, down] }))).toEqual(['lane_rest@1,1', 'lane_warn@2,0', 'lane_warn@2,1']);
});
it('an ending spike and a crumbling gate fade', () => {
  expect(only(poses(spike('down', 0, true))).alpha).toBe(cfg.fadeAlpha);
  expect(only(poses(gate('down', 0, 'crumble'))).alpha).toBe(cfg.fadeAlpha);
});
it('an empty board gives no pose', () => { expect(poses({})).toEqual([]); });
