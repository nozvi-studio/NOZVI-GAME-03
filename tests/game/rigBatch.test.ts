import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { GameObjects: { Extern: class {} }, BlendModes: { NORMAL: 0 } },
}));

import { drawRigBatch, type BatchRig, type BatchDeps } from '../../src/game/art/rigBatch';

/** Fake Rigby internals: each skeleton emits one triangle at skeleton-space points (0,0), (10,0), (0,10) (y up). */
function fakeDeps() {
  const calls: string[] = [];
  const skips: unknown[] = [];
  const emitted: { pos: number[]; light: number[] }[] = [];
  const rt = {
    attributes: [0, 1, 2, 3],
    beginMatrix: vi.fn(() => calls.push('begin')),
    use: vi.fn(),
    emit: vi.fn((pos: ArrayLike<number>, _uv: ArrayLike<number>, _tri: ArrayLike<number>, light: number[]) => {
      emitted.push({ pos: Array.from(pos), light: [...light] });
    }),
    end: vi.fn(() => calls.push('end')),
  };
  const deps: BatchDeps = {
    renderer: rt,
    drawSkeleton: (skel, _pose, _tex, emit, opts) => {
      if (opts?.skip !== undefined) skips.push(opts.skip);
      const tint = opts?.tint ?? [1, 1, 1, 1];
      emit('tex', 'normal', [0, 0, 10, 0, 0, 10], [0, 0, 1, 0, 0, 1], [0, 1, 2], [tint[0]!, tint[1]!, tint[2]!, tint[3]!], null);
      calls.push(`skel:${String(skel)}`);
    },
    textures: () => 'textures',
    saveGl: () => { calls.push('save'); return 'state'; },
    restoreGl: () => { calls.push('restore'); },
  };
  return { deps, rt, calls, emitted, skips };
}

const rig = (name: string, over: Partial<BatchRig> = {}): BatchRig => ({
  x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, alpha: 1, visible: true, flipX: false, flipY: false,
  skeleton: name, pose: null, ...over,
});

const IDENTITY = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

describe('rigBatch drawRigBatch', () => {
  it('PERF-RIG-R1 saves GL state, begins and ends the Rigby batch once for many rigs', () => {
    const { deps, calls, rt } = fakeDeps();
    const n = drawRigBatch(deps, [rig('a'), rig('b', { x: 5 }), rig('c', { x: 9 })], IDENTITY, 540, 960, 1, true);
    expect(n).toBe(3);
    expect(calls.filter(c => c === 'save')).toHaveLength(1);
    expect(calls.filter(c => c === 'begin')).toHaveLength(1);
    expect(calls.filter(c => c === 'end')).toHaveLength(1);
    expect(calls.filter(c => c === 'restore')).toHaveLength(1);
    expect(rt.emit).toHaveBeenCalledTimes(3);
  });

  it('PERF-RIG-R1 skips GL save/restore when the renderer does not need it', () => {
    const { deps, calls } = fakeDeps();
    drawRigBatch(deps, [rig('a')], IDENTITY, 540, 960, 1, false);
    expect(calls).not.toContain('save');
    expect(calls).not.toContain('restore');
  });

  it('PERF-RIG-R2 maps skeleton space (y up) through each rig position, scale and flip', () => {
    const { deps, emitted } = fakeDeps();
    drawRigBatch(deps, [rig('a', { x: 100, y: 50, scaleX: 2, scaleY: 2 })], IDENTITY, 540, 960, 1, false);
    // (0,0)->(100,50); (10,0)->(120,50); (0,10) y-up -> (100,30)
    expect(emitted[0]!.pos).toEqual([100, 50, 120, 50, 100, 30]);
    emitted.length = 0;
    drawRigBatch(deps, [rig('a', { x: 100, y: 50, flipX: true })], IDENTITY, 540, 960, 1, false);
    expect(emitted[0]!.pos).toEqual([100, 50, 90, 50, 100, 40]);
  });

  it('PERF-RIG-R2 applies rig rotation like Phaser applyITRS', () => {
    const { deps, emitted } = fakeDeps();
    drawRigBatch(deps, [rig('a', { rotation: Math.PI / 2 })], IDENTITY, 540, 960, 1, false);
    const p = emitted[0]!.pos.map(v => Math.round(v * 1e6) / 1e6 + 0);
    // local (10,0) rotated 90deg -> (0,10); local (0,-10) -> (10,0)
    expect(p).toEqual([0, 0, 0, 10, 10, 0]);
  });

  it('PERF-RIG-R2 builds the projection from the batch matrix like the per-rig path (no flip)', () => {
    const { deps, rt } = fakeDeps();
    drawRigBatch(deps, [rig('a')], { a: 2, b: 0, c: 0, d: 2, e: 10, f: 20 }, 500, 1000, 1, false);
    const got = (rt.beginMatrix.mock.calls[0] as unknown as [number[]])[0].map(v => v + 0); // normalise -0
    expect(got).toEqual([2 * 2 / 500, 0, 0, 0, -2 * 2 / 1000, 0, 2 * 10 / 500 - 1, 1 - 2 * 20 / 1000, 1]);
  });

  it('PERF-RIG-R3 skips hidden or transparent rigs and tints alpha by rig x camera alpha', () => {
    const { deps, emitted } = fakeDeps();
    const n = drawRigBatch(deps, [rig('a', { visible: false }), rig('b', { alpha: 0 }), rig('c', { alpha: 0.5 })], IDENTITY, 540, 960, 0.8, false);
    expect(n).toBe(1);
    expect(emitted).toHaveLength(1);
    expect(emitted[0]!.light[3]).toBeCloseTo(0.4);
  });

  it('PERF-RIG-R4 draws rigs top row first, then left to right, so lower cells overlap upper ones', () => {
    const { deps, calls } = fakeDeps();
    drawRigBatch(deps, [rig('low', { y: 40 }), rig('topRight', { y: 10, x: 30 }), rig('topLeft', { y: 10, x: 5 })], IDENTITY, 540, 960, 1, false);
    expect(calls.filter(c => c.startsWith('skel:'))).toEqual(['skel:topLeft', 'skel:topRight', 'skel:low']);
  });

  it('PERF-RIG-R1 draws nothing (and touches no GL state) when no rig is visible', () => {
    const { deps, calls } = fakeDeps();
    expect(drawRigBatch(deps, [rig('a', { visible: false })], IDENTITY, 540, 960, 1, true)).toBe(0);
    expect(calls).toEqual([]);
  });
});

describe('RIG-BOARD-R3/R5 passes', () => {
  it('RIG-BOARD-R3 draws all pass-0 entries before any pass-1 entry, then by row', () => {
    const { deps, calls } = fakeDeps();
    const a = rig('a', { y: 50, passes: [{ pass: 0, skip: null }, { pass: 1, skip: null }] });
    const b = rig('b', { y: 10, passes: [{ pass: 0, skip: null }, { pass: 1, skip: null }] });
    drawRigBatch(deps, [a, b], { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 100, 100, 1, false);
    expect(calls.filter(c => c.startsWith('skel:'))).toEqual(['skel:b', 'skel:a', 'skel:b', 'skel:a']);
  });
  it('RIG-BOARD-R5 passes the pass skip filter to drawSkeleton', () => {
    const { deps, skips } = fakeDeps();
    const under = (s: number): boolean => s !== 0;
    drawRigBatch(deps, [rig('m', { passes: [{ pass: 0, skip: under }] })], { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 100, 100, 1, false);
    expect(skips).toEqual([under]);
  });
  it('RIG-BOARD-R4 groups by atlas inside a row only when group is set; rock/fence order is unchanged', () => {
    const { deps, calls } = fakeDeps();
    const m = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    drawRigBatch(deps, [rig('orb1', { x: 0, group: 'orb' }), rig('mango', { x: 10, group: 'mango' }), rig('orb2', { x: 20, group: 'orb' })], m, 100, 100, 1, false);
    expect(calls.filter(c => c.startsWith('skel:'))).toEqual(['skel:mango', 'skel:orb1', 'skel:orb2']);
    calls.length = 0;
    drawRigBatch(deps, [rig('r2', { x: 20 }), rig('r1', { x: 0 })], m, 100, 100, 1, false);
    expect(calls.filter(c => c.startsWith('skel:'))).toEqual(['skel:r1', 'skel:r2']);
  });
  it('RIG-BOARD-R3 returns the number of drawn entries (rig x pass)', () => {
    const { deps } = fakeDeps();
    const n = drawRigBatch(deps, [rig('m', { passes: [{ pass: 0, skip: null }, { pass: 1, skip: null }] })], { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, 100, 100, 1, false);
    expect(n).toBe(2);
  });
});
