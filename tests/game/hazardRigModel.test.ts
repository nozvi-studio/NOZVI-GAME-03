import { describe, expect, it } from 'vitest';
import type { HazardView, FixedTerrainCell } from '../../src/core';
import {
  HAZARD_RIG_REGISTRY,
  allocateLive,
  breakPoses,
  breakSide,
  cellPhaseMs,
  calmFenceFace,
  fenceFaces,
  fixedTerrainPoses,
  timedHazardPoses,
  type HazardRigPose,
} from '../../src/game/art/hazardRigModel';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const cfg = b.ui.hazardRig;

function hz(over: Partial<HazardView>): HazardView {
  return { type: 'rock', state: 'solid', t: 0, warnMs: 1000, lifeMs: 8000, cells: [{ x: 2, y: 3, on: true, ageMs: 0 }], ...over } as HazardView;
}

describe('ANIM-HAZ-RIG hazard rig model', () => {
  it('BP-R7 ANIM-HAZ-RIG fixedTerrainPoses ignores I/M cells', () => {
    const cells = (['I', 'M'] as const).flatMap(kind => (['warn', 'solid', 'crumble'] as const)
      .map((state, x) => ({ x, y: 2, kind, state, leftMs: 100 })));
    expect(fixedTerrainPoses(cells, b, 2500)).toEqual([]);
  });

  it('ANIM-HAZ-RIG-R1 registry maps rock and fence to rig/<kind> assets', () => {
    expect(HAZARD_RIG_REGISTRY.rock).toEqual({ kind: 'rock', key: 'rig/rock', skeleton: 'rigs/rock/rock.json', atlas: 'rigs/rock/rock.atlas' });
    expect(HAZARD_RIG_REGISTRY.fence.key).toBe('rig/fence');
  });

  it('ANIM-HAZ-RIG-R1 maze hedges produce no rig poses', () => {
    expect(timedHazardPoses([hz({ type: 'maze' })], b)).toEqual([]);
  });

  it('ANIM-HAZ-RIG-R2 warn loops the rig warn clip at warnAlpha (it replaces the procedural telegraph)', () => {
    const [p] = timedHazardPoses([hz({ state: 'warn', t: 1500 })], b);
    expect(p).toMatchObject({ kind: 'rock', x: 2, y: 3, anim: 'warn', alpha: cfg.warnAlpha, priority: 1 });
    expect(p!.timeSec).toBeCloseTo((1500 % cfg.rock.warnMs) / 1000);
  });

  it('ANIM-HAZ-RIG-R2 a solid cell that is not on yet stays in warn', () => {
    const [p] = timedHazardPoses([hz({ cells: [{ x: 1, y: 1, on: false, ageMs: 0 }] })], b);
    expect(p!.anim).toBe('warn');
  });

  it('ANIM-HAZ-RIG-R2 a young solid rock lands from landStartMs, then idles with a per-cell phase', () => {
    const [land] = timedHazardPoses([hz({ cells: [{ x: 2, y: 3, on: true, ageMs: 100 }] })], b);
    expect(land).toMatchObject({ anim: 'land', alpha: 1, priority: 1 });
    expect(land!.timeSec).toBeCloseTo((cfg.rock.landStartMs + 100) / 1000);
    const age = cfg.rock.landMs - cfg.rock.landStartMs + 500;
    const [idle] = timedHazardPoses([hz({ cells: [{ x: 2, y: 3, on: true, ageMs: age }] })], b);
    expect(idle).toMatchObject({ anim: 'idle', priority: 2 });
    const [other] = timedHazardPoses([hz({ cells: [{ x: 5, y: 9, on: true, ageMs: age }] })], b);
    expect(other!.timeSec).not.toBeCloseTo(idle!.timeSec);
    expect(idle!.timeSec).toBeGreaterThanOrEqual(0);
    expect(idle!.timeSec).toBeLessThan(cfg.rock.idleMs / 1000);
  });

  it('ANIM-HAZ-RIG-R2 fence rises instead of landing', () => {
    const [p] = timedHazardPoses([hz({ type: 'fence', cells: [{ x: 0, y: 0, on: true, ageMs: 0 }] })], b);
    expect(p!.anim).toBe('rise');
    expect(p!.timeSec).toBeCloseTo(cfg.fence.landStartMs / 1000);
  });

  it('ANIM-HAZ-RIG-R2 R3 crumble is time-scaled to hazard.crumbleMs and alpha <= 0.70 from t = 0', () => {
    const [c0] = timedHazardPoses([hz({ state: 'crumble', t: 0 })], b);
    expect(c0!.anim).toBe('crumble');
    expect(c0!.timeSec).toBe(0);
    expect(c0!.alpha).toBeLessThanOrEqual(cfg.fairAlphaMax);
    const half = b.hazard.crumbleMs / 2;
    const [c1] = timedHazardPoses([hz({ state: 'crumble', t: half })], b);
    expect(c1!.timeSec).toBeCloseTo(cfg.rock.crumbleMs / 2000);
    expect(c1!.alpha).toBeLessThan(c0!.alpha);
  });

  it('ANIM-HAZ-RIG-R3 the expiry flicker matches the procedural art (>= 0.55)', () => {
    const t = 8000 - b.ui.hazardFlickerMs / 2;
    const [p] = timedHazardPoses([hz({ t, cells: [{ x: 2, y: 3, on: true, ageMs: 5000 }] })], b);
    expect(p!.alpha).toBeCloseTo(0.55 + 0.45 * Math.abs(Math.sin(t / 90)));
  });

  it('ANIM-HAZ-RIG-R4 break side is the side the head came from', () => {
    expect(breakSide({ x: 1, y: 0 })).toBe('left');
    expect(breakSide({ x: -1, y: 0 })).toBe('right');
    expect(breakSide({ x: 0, y: 1 })).toBe('up');
    expect(breakSide({ x: 0, y: -1 })).toBe('down');
  });

  it('ANIM-HAZ-RIG-R4 R3 break overlays play once at alpha <= 0.70 and expire', () => {
    const breaks = [{ kind: 'rock' as const, x: 4, y: 4, side: 'left' as const, startMs: 1000 }];
    const [p] = breakPoses(breaks, 1300, b);
    expect(p).toMatchObject({ anim: 'break_left', priority: 0, x: 4, y: 4 });
    expect(p!.timeSec).toBeCloseTo(0.3);
    expect(p!.alpha).toBeLessThanOrEqual(cfg.fairAlphaMax);
    expect(breakPoses(breaks, 1000 + cfg.rock.breakMs, b)).toEqual([]);
  });

  it('ANIM-HAZ-RIG-R8 a death-hit break runs on the real clock at full alpha (the sim is frozen after death)', () => {
    const breaks = [{ kind: 'fence' as const, x: 2, y: 2, side: 'up' as const, startMs: 500, clock: 'real' as const, alpha: 1 }];
    const [p] = breakPoses(breaks, 99_999, b, 900);
    expect(p).toMatchObject({ anim: 'break_up', alpha: 1, priority: 0 });
    expect(p!.timeSec).toBeCloseTo(0.4);
  });

  it('ANIM-HAZ-RIG-R5 only maxLive poses animate, by priority; the rest freeze', () => {
    const mk = (i: number, priority: 0 | 1 | 2): HazardRigPose => ({ key: `k${i}`, kind: 'rock', x: i, y: 0, anim: priority === 2 ? 'idle' : 'land', timeSec: 0.5, alpha: 1, priority, face: null, animated: true });
    const out = allocateLive([mk(0, 2), mk(1, 1), mk(2, 0), mk(3, 2)], 2);
    expect(out.filter(p => p.animated).map(p => p.key).sort()).toEqual(['k1', 'k2']);
    const frozen = out.filter(p => !p.animated);
    for (const f of frozen) expect(f.anim).toBe('idle');
  });

  it('ANIM-HAZ-RIG-R6 fixed terrain warns, idles animated from sim time (owner 2026-11-30) and crumbles', () => {
    const cells = [
      { x: 1, y: 1, kind: 'R', state: 'solid', leftMs: 0 },
      { x: 2, y: 1, kind: 'F', state: 'crumble', leftMs: b.hazard.crumbleMs },
      { x: 3, y: 1, kind: 'F', state: 'warn', leftMs: 500 },
    ] as unknown as FixedTerrainCell[];
    const poses = fixedTerrainPoses(cells, b, 2500);
    expect(poses).toHaveLength(3);
    expect(poses[0]).toMatchObject({ kind: 'rock', anim: 'idle', animated: true, priority: 2 });
    expect(poses[0]!.timeSec).toBeCloseTo(((2500 + cellPhaseMs(1, 1, cfg.rock.idleMs)) % cfg.rock.idleMs) / 1000);
    const later = fixedTerrainPoses(cells, b, 2600);
    expect(later[0]!.timeSec).not.toBeCloseTo(poses[0]!.timeSec);
    expect(poses[1]).toMatchObject({ kind: 'fence', anim: 'crumble', face: calmFenceFace(2, 1), priority: 1 });
    expect(poses[1]!.alpha).toBeLessThanOrEqual(cfg.fairAlphaMax);
    expect(poses[2]).toMatchObject({ kind: 'fence', anim: 'warn', alpha: cfg.warnAlpha, priority: 1, animated: true });
    expect(poses[2]!.timeSec).toBeCloseTo(((b.fixedTerrain.warnMs - 500) % cfg.fence.warnMs) / 1000);
  });

  it('ANIM-HAZ-RIG-R6 fence faces: endpoints + every 3rd cell, max 3 faces, max 1 puffed', () => {
    expect(fenceFaces(1)).toEqual(['angry']);
    expect(fenceFaces(2)).toEqual(['angry', 'puff']);
    const nine = fenceFaces(9);
    expect(nine.filter(f => f !== 'none')).toHaveLength(3);
    expect(nine.filter(f => f === 'puff')).toHaveLength(1);
    expect(nine[0]).not.toBe('none');
    expect(nine[8]).not.toBe('none');
  });

  it('ANIM-HAZ-RIG-R6 owner 2026-12-01: no fence cube is blank (blank cubes read as backs); calm faces vary per cell', () => {
    const calm = ['look_l', 'look_r', 'sigh'];
    const seen = new Set<string>();
    for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) { const f = calmFenceFace(x, y); expect(calm).toContain(f); seen.add(f); }
    expect(seen.size).toBe(3);
    expect(calmFenceFace(4, 2)).toBe(calmFenceFace(4, 2));
    const fixed = fixedTerrainPoses([0, 1, 2, 3].map(x => ({ x, y: 5, kind: 'F', state: 'solid', leftMs: 0 })) as unknown as FixedTerrainCell[], b, 0);
    for (const p of fixed) expect(p.face).toBe(calmFenceFace(p.x, p.y));
    const cells = Array.from({ length: 9 }, (_, i) => ({ x: i, y: 4, on: true, ageMs: 99999 }));
    const timed = timedHazardPoses([hz({ type: 'fence', cells } as Partial<HazardView>)], b);
    expect(timed.some(p => p.face === 'none')).toBe(false);
    expect(timed.filter(p => p.face === 'angry' || p.face === 'puff')).toHaveLength(3);
  });
});
