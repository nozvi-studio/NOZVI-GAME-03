import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { WEBGL: 2, GameObjects: { Extern: class {} }, BlendModes: { NORMAL: 0 } } }));

interface Entry {
  animation: string;
  looping: boolean;
  time: number;
  alpha: number;
  mixTime: number;
  mixDuration: number;
  previous: Entry | null;
}

const made: ReturnType<typeof fakeRig>[] = [];

function fakeRig() {
  const tracks: (Entry | undefined)[] = [];
  const state = {
    tracks,
    setAnimation(_skeleton: unknown, track: number, animation: string, looping: boolean, mixDuration: number): Entry {
      const entry: Entry = {
        animation, looping, time: 0, alpha: 1, mixTime: 0, mixDuration,
        previous: mixDuration > 0 ? tracks[track] ?? null : null,
      };
      tracks[track] = entry;
      return entry;
    },
    clearTrack(track: number) { tracks[track] = undefined; },
    apply: vi.fn(),
  };
  return {
    name: '', visible: false, timeScale: 1, skeleton: {}, pose: {}, state,
    x: 0, y: 0, scale: 1, alpha: 1, rotation: 0,
    setName(name: string) { this.name = name; return this; },
    setPosition(x: number, y: number) { this.x = x; this.y = y; return this; },
    setScale(scale: number) { this.scale = scale; return this; },
    setAlpha(alpha: number) { this.alpha = alpha; return this; },
    setRotation(rotation: number) { this.rotation = rotation; return this; },
    setVisible(visible: boolean) { this.visible = visible; return this; },
    destroy() {},
  };
}

vi.mock('../../src/game/art/rigBatch', () => ({
  createRigBatch: () => ({
    name: '',
    rigs: [] as ReturnType<typeof fakeRig>[],
    setName(name: string) { this.name = name; return this; },
    make(_key: string, animation: string, loop: boolean) {
      const rig = fakeRig();
      rig.state.setAnimation(rig.skeleton, 0, animation, loop, 0);
      this.rigs.push(rig);
      made.push(rig);
      return rig;
    },
    destroy() {},
  }),
}));

import type { SimEvent, SimSnapshot } from '../../src/core';
import { BoardRigLayer } from '../../src/game/art/boardRig';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const cell = 20;
const mango = (ageMs: number): NonNullable<SimSnapshot['mango']> =>
  ({ x: 3, y: 4, golden: false, ageMs, leftMs: 8000 - ageMs, totalMs: 8000 });
const snap = (fields: Partial<SimSnapshot> = {}): SimSnapshot =>
  ({ timeMs: 10_000, mango: null, orbs: [], rainMangoes: [], fixedTerrain: { name: null, cells: [] }, ...fields }) as SimSnapshot;
const rotted: SimEvent = { type: 'rotted', x: 3, y: 4, leftRock: true };
const orbExpired: SimEvent = { type: 'orbExpired', x: 1, y: 1 };
const limitedApply = { ...b, ui: { ...b.ui, boardRig: { ...b.ui.boardRig, maxLive: 2, maxApply: 1 } } };

function setup(balance = b) {
  made.length = 0;
  const skillsLayer = {} as never;
  const board = { addAt: vi.fn(), getIndex: vi.fn(() => 7) };
  const layer = new BoardRigLayer({} as never, board as never, { items: skillsLayer }, balance, new Set(['mango', 'golden', 'orb']));
  return { layer, board, skillsLayer };
}

describe('RIG-BOARD-R2 track application', () => {
  it('RIG-BOARD-R2 ANIM-PICKUP-R3 sets indexed tracks 0 and 2 with time and alpha, clears others', () => {
    const { layer } = setup();
    const snapshot = snap({ mango: mango(5675) });
    layer.sync(snapshot, cell);
    const { state, skeleton, pose } = made[0]!;
    state.setAnimation(skeleton, 1, 'countdown', false, 0);
    layer.sync(snapshot, cell);

    expect(state.tracks[0]).toMatchObject({ animation: 'idle', looping: true, alpha: 1 });
    expect(state.tracks[0]?.time).toBeCloseTo(0.475);
    expect(state.tracks[2]?.animation).toBe('urgent');
    expect(state.tracks[2]?.time).toBeCloseTo(0.075);
    expect(state.tracks[2]?.alpha).toBeCloseTo(0.5);
    expect(state.tracks[1]).toBeUndefined();
    expect(state.apply).toHaveBeenCalledTimes(2);
    expect(state.apply).toHaveBeenLastCalledWith(skeleton, pose);
  });

  it('RIG-BOARD-R2 ANIM-PICKUP-R4 expire mixes from idle: previous kept until mixDur, then dropped', () => {
    const { layer } = setup();
    layer.sync(snap({ mango: mango(7900), timeMs: 9900 }), cell);
    layer.onEvents([rotted], snap());
    layer.sync(snap({ timeMs: 10_100 }), cell);

    // ANIM-PICKUP-R4 the ghost has its own key, so it gets its own rig (the live mango rig is spared).
    const { state } = made.find(rig => rig.visible)!;
    const expire = state.tracks[0];
    expect(expire).toMatchObject({ animation: 'expire', previous: { animation: 'idle' } });
    expect(expire?.previous?.time).toBeCloseTo(0.4);
    expect(expire?.mixTime).toBeCloseTo(0.1);

    layer.sync(snap({ timeMs: 10_250 }), cell);
    expect(state.tracks[0]).toBe(expire);
    expect(expire?.previous).toBeNull();
  });

  it('RIG-BOARD-R2 a reused pooled rig starts with no leftover tracks', () => {
    const { layer } = setup(limitedApply);
    layer.sync(snap({ orbs: [{ x: 1, y: 1, leftMs: 100 }] }), cell);
    layer.onEvents([orbExpired], snap());
    layer.sync(snap({ timeMs: 10_050 }), cell);

    const orb = made[0]!;
    const { state } = orb;
    expect(state.tracks[0]).toMatchObject({ animation: 'expire', previous: { animation: 'idle' } });
    expect(state.tracks[2]?.animation).toBe('urgent');
    expect(state.tracks[3]?.animation).toBe('urgent_blink');
    layer.reset();
    expect(orb.visible).toBe(false);

    const setAnimation = state.setAnimation;
    const startAnimation = vi.spyOn(state, 'setAnimation').mockImplementationOnce((...args) => {
      expect(state.tracks.filter(Boolean)).toEqual([]);
      return setAnimation(...args);
    });
    state.apply.mockClear();
    state.apply.mockImplementationOnce(() => {
      expect(state.tracks[0]).toMatchObject({ animation: 'idle', previous: null });
      expect(state.tracks[2]).toBeUndefined();
      expect(state.tracks[3]).toBeUndefined();
    });
    layer.sync(snap({
      timeMs: 10_100,
      mango: mango(100),
      orbs: [{ x: 2, y: 2, leftMs: b.energy.orbLifeMs - 1000 }],
    }), cell);

    expect(state.apply).toHaveBeenCalledExactlyOnceWith(orb.skeleton, orb.pose);
    expect(startAnimation).toHaveBeenCalledExactlyOnceWith(orb.skeleton, 0, 'idle', true, 0);
    expect(made).toHaveLength(2);
    expect(orb.visible).toBe(true);
    expect(layer.rigged).toEqual(new Set(['pk:mango:3,4', 'pk:orb:2,2']));
  });

  it('RIG-BOARD-R2 RIG-BOARD-R7 samples a recycled expire rig on its first idle frame despite the apply budget', () => {
    const { layer } = setup(limitedApply);
    layer.sync(snap({ orbs: [{ x: 1, y: 1, leftMs: 100 }] }), cell);
    layer.onEvents([orbExpired], snap());
    layer.sync(snap({ timeMs: 10_475 }), cell);

    const orb = made[0]!;
    const { state } = orb;
    expect(state.tracks[0]).toMatchObject({ animation: 'expire', time: 0.45, previous: null });
    layer.sync(snap({ timeMs: 10_600 }), cell);
    expect(orb.visible).toBe(false);
    expect(layer.rigged.size).toBe(0);
    state.apply.mockClear();

    const next = snap({
      timeMs: 10_700,
      mango: mango(100),
      orbs: [{ x: 2, y: 2, leftMs: b.energy.orbLifeMs - 1000 }],
    });
    layer.sync(next, cell);

    expect(state.apply).toHaveBeenCalledExactlyOnceWith(orb.skeleton, orb.pose);
    expect(state.tracks[0]).toMatchObject({ animation: 'idle', looping: true, alpha: 1, previous: null });
    expect(state.tracks[0]?.time).toBeCloseTo(0.6);
    expect(made).toHaveLength(2);
    expect(orb).toMatchObject({ visible: true, x: 50, y: 50 });
    expect(layer.rigged).toEqual(new Set(['pk:mango:3,4', 'pk:orb:2,2']));

    layer.sync(snap({
      timeMs: 10_800,
      mango: mango(200),
      orbs: [{ x: 2, y: 2, leftMs: b.energy.orbLifeMs - 1100 }],
    }), cell);
    expect(state.apply).toHaveBeenCalledTimes(1);
    expect(state.tracks[0]?.time).toBeCloseTo(0.6);
  });
});

describe('RIG-BOARD-R7/R12 admission and counts', () => {
  it('RIG-BOARD-R7 over maxLive the lowest priority keys are not rigged and count as fallback', () => {
    const { layer } = setup({ ...b, ui: { ...b.ui, boardRig: { ...b.ui.boardRig, maxLive: 1 } } });
    layer.sync(snap({
      mango: mango(100),
      orbs: [{ x: 1, y: 1, leftMs: b.energy.orbLifeMs / 2 }, { x: 2, y: 2, leftMs: 100 }],
    }), cell);

    expect(layer.rigged).toEqual(new Set(['pk:mango:3,4']));
    expect(layer.liveCount).toBe(1);
    expect(layer.fallbackCount).toBe(2);
    expect(made).toHaveLength(1);
  });
});

describe('RIG-BOARD-R9 lifecycle', () => {
  it('RIG-BOARD-R9 reset clears ghosts and hides all rigs', () => {
    const { layer } = setup();
    layer.sync(snap({ mango: mango(7900) }), cell);
    layer.onEvents([rotted], snap());
    const empty = snap({ timeMs: 10_100 });
    layer.sync(empty, cell);
    expect(made[0]?.state.tracks[0]?.animation).toBe('expire');
    expect(made[0]?.visible).toBe(true);

    layer.reset();
    expect(layer.liveCount).toBe(0);
    expect(layer.fallbackCount).toBe(0);
    expect(layer.rigged.size).toBe(0);
    expect(made.every(rig => !rig.visible)).toBe(true);

    layer.sync(empty, cell);
    expect(layer.rigged.size).toBe(0);
    expect(made.every(rig => !rig.visible)).toBe(true);
  });

  it('RIG-BOARD-R9 boardResized shifts a pending ghost by the offset', () => {
    const { layer } = setup();
    layer.sync(snap({ mango: mango(7900) }), cell);
    const resized = snap({ timeMs: 10_100 });
    layer.onEvents([rotted, { type: 'boardResized', cols: 13, rows: 13, offset: 1 }], snap());
    layer.sync(resized, cell);

    expect(layer.rigged).toEqual(new Set(['ghost:pk:mango:4,5']));
    const visible = made.filter(rig => rig.visible);
    expect(visible).toHaveLength(1);
    expect(visible[0]).toMatchObject({ x: 90, y: 110 });
    expect(visible[0]?.state.tracks[0]?.animation).toBe('expire');
  });
});

describe('ANIM-PICKUP-R4 ghost and respawn on one cell', () => {
  it('ANIM-PICKUP-R4 a new mango spawned on the cell of an expire ghost is rigged next to the ghost', () => {
    const { layer } = setup();
    layer.sync(snap({ mango: mango(7900) }), cell);
    layer.onEvents([rotted], snap());
    layer.sync(snap({ timeMs: 10_100, mango: mango(0) }), cell);

    expect(layer.rigged).toEqual(new Set(['ghost:pk:mango:3,4', 'pk:mango:3,4']));
    expect(made.filter(rig => rig.visible)).toHaveLength(2);
  });
});

describe('RIG-BOARD-R4 batches', () => {
  it('RIG-BOARD-R4 pickups go into the items batch right after its anchor', () => {
    const { layer, board, skillsLayer } = setup();
    expect(board.addAt).not.toHaveBeenCalled();
    layer.sync(snap({ mango: mango(100) }), cell);
    layer.sync(snap({ orbs: [{ x: 2, y: 2, leftMs: 100 }] }), cell);

    expect(board.getIndex).toHaveBeenCalledWith(skillsLayer);
    expect(board.addAt).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'board-rig-items' }), 8);
    const [[batch]] = board.addAt.mock.calls;
    expect(batch.rigs).toEqual(made);
    expect(made[0]).toMatchObject({ group: 'mango', x: 70, y: 90, scale: 0.1, alpha: 1, timeScale: 0 });
    expect(made[0]).not.toHaveProperty('passes');
    expect(made[1]).toMatchObject({ group: 'orb' });
  });
});
