// BOARD-ART-R3..R7, R13, R14 the one-eyed jelly (`cat`) and the peeking pot (`chicken`) on their routes.
import { expect, it } from 'vitest';
import type { SimSnapshot } from '../../../src/core';
import { boardArtPoses, type ArtPose } from '../../../src/game/art/boardArt';
import { telegraphCtx } from '../../../src/game/render/telegraph';
import { loadBalance } from '../../support/balance';

const b = loadBalance(), cfg = b.ui.boardArt.patrol, TEL = telegraphCtx(b);
const PATH = [{ x: 4, y: 4 }, { x: 5, y: 4 }, { x: 6, y: 4 }];
type Opts = { t?: number; at?: number | null; timeMs?: number; reduced?: boolean; head?: { x: number; y: number }; state?: string; id?: number };
const poses = (variant: 'cat' | 'chicken', o: Opts = {}): ArtPose[] => {
  const at = o.at === undefined ? 1 : o.at;
  const npc = [{ id: o.id ?? 0, variant, path: PATH, cell: at === null ? null : PATH[at], state: o.state ?? 'move', t: o.t ?? 5000, warnMs: 1500, dir: { x: 1, y: 0 } }];
  return boardArtPoses({ timeMs: o.timeMs ?? 1000, tiles: [], hazards: [], snipWall: [], headTile: null, snake: [o.head ?? { x: 9, y: 4 }],
    families: { coconut: [], gate: [], spike: [], npc, bird: null, bomb: [], shrink: null } } as unknown as SimSnapshot,
  { tel: TEL, reduced: o.reduced ?? false, cfg: b.ui.boardArt, crumbleMs: b.hazard.crumbleMs });
};
const body = (p: ArtPose[]) => p.filter(q => q.layer === 'danger'), names = (p: ArtPose[]) => body(p).map(q => q.frame);
const find = (p: ArtPose[], frame: string) => p.find(q => q.frame === frame)!;

it('BOARD-ART-R14 the layers lie in order, all in the row of the cell', () => {
  expect(names(poses('cat'))).toEqual(['jelly_body', 'jelly_pupil', 'jelly_lid']);
  expect(names(poses('chicken'))).toEqual(['pot_body', 'pot_eyes', 'pot_lid']);
  for (const v of ['cat', 'chicken'] as const) for (const p of body(poses(v))) expect(p.y, p.frame).toBe(4);
});
it('BOARD-ART-R3 R4 while the route warns there is no monster, and the whole route is lit', () => {
  const p = poses('cat', { state: 'warn', at: null, t: 300 });
  expect(p.map(q => `${q.frame}@${q.x},${q.y}`)).toEqual(['route_warn@4,4', 'route_warn@5,4', 'route_warn@6,4']);
  expect(poses('cat').filter(q => q.layer === 'ground').map(q => q.frame)).toEqual(['route_rest', 'route_rest', 'route_rest']);
});
it('BOARD-ART-R3 the deadly shape never gets smaller than 0.90 of its size, and stays on its cell', () => {
  for (let t = 0; t <= cfg.hopMs + 10; t += 5) for (const [v, f] of [['cat', 'jelly_body'], ['chicken', 'pot_body']] as const) {
    const p = find(poses(v, { t }), f);
    expect(Math.min(p.scaleX, p.scaleY)).toBeGreaterThanOrEqual(0.9 * cfg.size);
    expect(p.x).toBe(5);
    expect(Math.abs(p.dy!)).toBeLessThan(0.15);
  }
});
it.each([[{ x: 9, y: 4 }, 1, 0], [{ x: 1, y: 4 }, -1, 0], [{ x: 5, y: 9 }, 0, 1], [{ x: 5, y: 0 }, 0, -1]])('the pupil looks at the snake at %j', (head, dx, dy) => {
  const p = poses('cat', { head }), eye = find(p, 'jelly_pupil'), base = find(p, 'jelly_body');
  expect(eye.x - base.x).toBeCloseTo(dx * cfg.pupilMove);
  expect(eye.dy! - base.dy!).toBeCloseTo(dy * cfg.pupilMove);
});
it('the eyes of the pot turn to the side of the snake, and the lid tilts with them', () => {
  const right = poses('chicken', { head: { x: 9, y: 4 } }), left = poses('chicken', { head: { x: 1, y: 4 } });
  expect([find(right, 'pot_eyes').flipX, find(left, 'pot_eyes').flipX]).toEqual([false, true]);
  expect(find(left, 'pot_lid').rotation).toBeCloseTo(-find(right, 'pot_lid').rotation);
});
it('the pot shuts its lid when it reaches an end of the route, then peeks again', () => {
  for (const at of [0, 2]) {
    expect(names(poses('chicken', { at, t: 10 }))).toEqual(['pot_body', 'pot_lid']);
    expect(names(poses('chicken', { at, t: cfg.lidShutMs }))).toContain('pot_eyes');
  }
  expect(names(poses('chicken', { at: 1, t: 10 }))).toContain('pot_eyes');
});
it('BOARD-ART-R7 a monster that waits for the body stands still', () => {
  const at = (t: number) => body(poses('chicken', { t }));
  expect(at(cfg.hopMs)).toEqual(at(cfg.hopMs + 3000));
});
it('BOARD-ART-R13 the jelly blinks at times given by the snapshot, not all at once', () => {
  const shut = (id: number) => Array.from({ length: cfg.blinkEveryMs }, (_, timeMs) => names(poses('cat', { timeMs, id })).includes('jelly_blink'));
  const [one, two] = [shut(1001), shut(1002)];
  expect(one.filter(Boolean)).toHaveLength(cfg.blinkMs);
  expect(one.some((v, i) => v && two[i])).toBe(false);
});
it('BOARD-ART-R6 Reduce Motion: one still picture per state, wherever the snake is', () => {
  for (const v of ['cat', 'chicken'] as const) {
    const still = body(poses(v, { reduced: true }));
    for (const o of [{ t: 40 }, { timeMs: 0 }, { head: { x: 0, y: 0 } }]) expect(body(poses(v, { reduced: true, ...o }))).toEqual(still);
    expect(still[0]).toMatchObject({ scaleX: cfg.size, scaleY: cfg.size });
    expect(still[0]!.dy).toBeCloseTo(0);
  }
  const warn = (t: number) => poses('cat', { reduced: true, state: 'warn', at: null, t });
  expect(warn(100)).toEqual(warn(700));
});
