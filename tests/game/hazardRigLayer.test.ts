import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { WEBGL: 2, GameObjects: { Extern: class {} }, BlendModes: { NORMAL: 0 } } }));

interface FakeRig { name: string; visible: boolean; anim: string }
const made: FakeRig[] = [];
function fakeRig(): Record<string, unknown> {
  const r: Record<string, unknown> & FakeRig = {
    name: '', visible: false, anim: 'idle', timeScale: 1, skeleton: {}, pose: {},
    state: { tracks: [{ time: 0 }], apply: () => {} },
  } as never;
  const chain = () => r;
  Object.assign(r, {
    setName: (n: string) => { r.name = n; return r; },
    play: (a: string) => { r.anim = a; return r; },
    setPosition: chain, setScale: chain, setAlpha: chain,
    setVisible: (v: boolean) => { r.visible = v; return r; },
  });
  made.push(r);
  return r;
}
vi.mock('../../src/game/art/rigBatch', () => ({
  createRigBatch: () => ({ setName() { return this; }, make: () => fakeRig(), destroy() {} }),
}));

import type { FixedTerrainCell, SimSnapshot } from '../../src/core';
import { HazardRigLayer } from '../../src/game/art/hazardRig';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const snap = (cells: FixedTerrainCell[]): SimSnapshot =>
  ({ timeMs: 1000, hazards: [], fixedTerrain: { name: null, cells } }) as unknown as SimSnapshot;
const board = { addAt() {}, getIndex: () => 0 } as never;

describe('ANIM-HAZ-RIG-R6 rig slot reuse', () => {
  it('BP-R6 ANIM-HAZ-RIG-R6 a fence cell that replaces a rock on the same cell gets a fence rig, not the pooled rock', () => {
    made.length = 0;
    const layer = new HazardRigLayer({} as never, board, {} as never, b);
    layer.sync(snap([{ x: 2, y: 2, kind: 'R', state: 'crumble', leftMs: 100 }]), 20);
    layer.sync(snap([{ x: 2, y: 2, kind: 'F', state: 'warn', leftMs: b.fixedTerrain.warnMs }]), 20);
    const visible = made.filter(r => r.visible).map(r => r.name);
    expect(visible).toEqual(['hazard-rig-fence']);
  });
});
