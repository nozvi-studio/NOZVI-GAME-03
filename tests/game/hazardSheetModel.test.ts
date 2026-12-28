// BOARD-ART-R15 the plan of the rock and fence frame sheets.
import { expect, it } from 'vitest';
import { fixedTerrainPoses, timedHazardPoses } from '../../src/game/art/hazardRigModel';
import { packRows, sheetClips, sheetFrame, type SheetClip } from '../../src/game/art/hazardSheetModel';
import type { FixedTerrainCell } from '../../src/core';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const clips = (k: 'rock' | 'fence'): Map<string, SheetClip> => new Map(sheetClips(k, b).map(c => [c.id, c]));
const cells = (state: 'warn' | 'solid' | 'crumble', leftMs: number): FixedTerrainCell[] =>
  Array.from({ length: 40 }, (_, i) => ({ x: i % 8, y: i >> 3, kind: i % 2 ? 'R' : 'F', state, leftMs })) as FixedTerrainCell[];

it('BOARD-ART-R15 every pose of the fixed rocks and fences has a picture, in every state', () => {
  const all = { rock: clips('rock'), fence: clips('fence') };
  for (let ms = 0; ms < 4200; ms += 37) {
    const poses = [...fixedTerrainPoses(cells('solid', 0), b, ms), ...fixedTerrainPoses(cells('warn', Math.max(0, b.fixedTerrain.warnMs - ms)), b, ms),
      ...fixedTerrainPoses(cells('crumble', Math.max(0, b.hazard.crumbleMs - ms)), b, ms)];
    for (const p of poses) {
      const f = sheetFrame(p, all[p.kind]), [anim, face, i] = f!.split(':');
      expect([anim, face]).toEqual([p.anim, p.face ?? '']);
      expect(Number(i)).toBeLessThan(all[p.kind].get(`${anim}:${face}`)!.count);
    }
  }
});
it('BOARD-ART-R15 the picture follows the clip time', () => {
  const rock = clips('rock'), at = (timeSec: number) => sheetFrame({ anim: 'idle', face: null, timeSec }, rock), n = rock.get('idle:')!.count;
  expect(at(0)).toBe('idle::0');
  expect(at(b.ui.hazardRig.rock.idleMs / 2000)).toBe(`idle::${n / 2}`);
  expect(at(b.ui.hazardRig.rock.idleMs / 1000)).toBe(`idle::${n - 1}`);
});
it('BOARD-ART-R15 landing, breaking and angry fences stay with the rig', () => {
  expect(sheetFrame({ anim: 'land', face: null, timeSec: 0 }, clips('rock'))).toBeNull();
  expect(sheetFrame({ anim: 'break_left', face: null, timeSec: 0 }, clips('rock'))).toBeNull();
  const fence = timedHazardPoses([{ type: 'fence', state: 'solid', t: 5000, lifeMs: 99999, warnMs: 1000, cells: [{ x: 0, y: 0, on: true, ageMs: 5000 }] }] as never, b)[0]!;
  expect(fence.face).toBe('angry');
  expect(sheetFrame(fence, clips('fence'))).toBeNull();
});
it('packRows: boxes never overlap or leave the sheet, and too many boxes give null', () => {
  const boxes = Array.from({ length: 50 }, (_, i) => ({ w: 20 + i % 7, h: 30 + i % 5 })), p = packRows(boxes, 256)!;
  p.spots.forEach((s, i) => {
    expect(s.x + boxes[i]!.w).toBeLessThanOrEqual(256);
    expect(s.y + boxes[i]!.h).toBeLessThanOrEqual(p.height);
    p.spots.slice(0, i).forEach((q, j) => expect(s.x >= q.x + boxes[j]!.w || q.x >= s.x + boxes[i]!.w || s.y >= q.y + boxes[j]!.h || q.y >= s.y + boxes[i]!.h).toBe(true));
  });
  expect(packRows(boxes, 100)).toBeNull();
});
