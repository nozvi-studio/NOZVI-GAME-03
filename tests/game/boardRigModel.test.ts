import { describe, expect, it } from 'vitest';
import { admitPoses, rampIn, rampOut, smooth01, type BoardRigPose } from '../../src/game/art/boardRigModel';

const pose = (key: string, x: number, y: number, priority = 0, settled = true): BoardRigPose =>
  ({ kind: 'mango', group: 'items', key, x, y, alpha: 1, priority, settled, tracks: [] });

describe('RIG-BOARD-R1 ramps', () => {
  it('RIG-BOARD-R1 smooth01 clamps and eases', () => {
    expect(smooth01(-1)).toBe(0); expect(smooth01(2)).toBe(1); expect(smooth01(0.5)).toBe(0.5);
  });
  it('RIG-BOARD-R1 rampIn/rampOut are complementary', () => {
    expect(rampIn(0, 0.15)).toBe(0); expect(rampIn(0.15, 0.15)).toBe(1);
    expect(rampOut(0, 0.12)).toBe(1); expect(rampOut(0.12, 0.12)).toBe(0);
    expect(rampIn(0.06, 0.12) + rampOut(0.06, 0.12)).toBeCloseTo(1);
  });
});

describe('RIG-BOARD-R7 admission', () => {
  it('RIG-BOARD-R7 keeps the highest priority, ties row-major, up to maxLive', () => {
    const a = admitPoses([pose('idleLow', 0, 5), pose('ghost', 9, 9, 3, false), pose('idleHigh', 3, 1), pose('idleHigh2', 1, 1)], 3, 10);
    expect(a.drawn.map(p => p.key)).toEqual(['ghost', 'idleHigh2', 'idleHigh']);
  });
  it('RIG-BOARD-R7 unsettled poses always apply; settled ones only within maxApply', () => {
    const a = admitPoses([pose('g', 0, 0, 3, false), pose('i1', 0, 1), pose('i2', 0, 2)], 10, 2);
    expect([...a.apply]).toEqual(['g', 'i1']);
  });
  it('RIG-BOARD-R7 an unsettled pose applies even when maxApply is exhausted', () => {
    const a = admitPoses([pose('g1', 0, 0, 3, false), pose('g2', 0, 1, 3, false)], 10, 1);
    expect([...a.apply]).toEqual(['g1', 'g2']);
  });
});
