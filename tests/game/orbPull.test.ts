import { describe, expect, it } from 'vitest';
import { pullCurve, pullFrame, PULL_TRAIL } from '../../src/game/juice/orbPullModel';
import { loadBalance } from '../support/balance';

const cfg = loadBalance().juice.orb;
const from = { x: 200, y: 600 }, to = { x: 230, y: 140 }, W = 540;
const at = (ms: number) => pullFrame(ms, from, to, W, cfg);

describe('P3a-R2 the orb is pulled into the energy bar', () => {
  it('starts on the eaten cell and ends on the bolt', () => {
    expect(at(0).orb).toMatchObject({ x: from.x, y: from.y });
    expect(pullCurve(0, from, to, W)).toEqual(from);
    expect(pullCurve(1, from, to, W)).toEqual(to);
  });
  it('hops first, then flies faster and faster', () => {
    expect(at(cfg.liftMs).orb).toMatchObject({ x: from.x, y: from.y });
    expect(Math.max(...[20, 60, 100].map(ms => at(ms).orb!.scale))).toBeGreaterThan(1.2);
    const half = (cfg.liftMs + cfg.pullMs) / 2;
    expect(from.y - at(half).orb!.y).toBeLessThan((from.y - to.y) / 2);
  });
  it('the curve bends to the middle of the screen, so it never leaves it', () => {
    for (const x of [10, 530]) for (const k of [0.25, 0.5, 0.75]) {
      const p = pullCurve(k, { x, y: 600 }, to, W);
      expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(W);
    }
  });
  it('a soft tail follows only while it flies', () => {
    expect(at(0).trail).toEqual([]);
    const t = at(cfg.pullMs * 0.8).trail;
    expect(t).toHaveLength(PULL_TRAIL);
    expect(t[0]!.alpha).toBeGreaterThan(t[PULL_TRAIL - 1]!.alpha);
  });
  it('on arrival the orb and its tail are gone and the landing glow fades to nothing', () => {
    const f = at(cfg.pullMs);
    expect(f.orb).toBeNull(); expect(f.trail).toEqual([]); expect(f.land).toBe(0);
    expect(at(cfg.pullMs - 1).land).toBeNull();
    expect(at(cfg.pullMs + cfg.landMs).land).toBe(1);
  });
});
