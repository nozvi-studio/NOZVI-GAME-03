// BOARD-ART-R2, R15 when a frame sheet cannot be made or is lost, the rigs draw and a run still starts.
import { beforeEach, expect, it, vi } from 'vitest';

const rig = { skeleton: {}, pose: {}, setPosition: () => rig, setScale: () => rig, setAlpha: () => rig, setVisible: () => rig };
const drawn = vi.fn();
vi.mock('../../src/game/art/rigBatch', () => ({
  createRigBatch: () => ({ make: () => rig, destroy() {} }),
  visibleBoundsOf: () => ({ x: -50, y: 0, width: 100, height: 100 }),
  drawRigsInto: (_s: unknown, _t: unknown, count: number, next: (n: number) => unknown) => { drawn(); for (let i = 0; i < count; i++) next(i); },
}));
import { HazardSheet } from '../../src/game/art/HazardSheet';
import type { HazardRigPose } from '../../src/game/art/hazardRigModel';
import { loadBalance } from '../support/balance';

const b = loadBalance(), pose = vi.fn();
const idle = { anim: 'idle', face: null, timeSec: 0.5 } as HazardRigPose;
function scene(make: () => unknown = () => ({ add() {} })) {
  const keys = new Set<string>(), heard: (() => void)[] = [];
  const renderer = { contextLost: false, once: (e: string, f: () => void) => { if (e === 'losewebgl') heard.push(f); } };
  const textures = { exists: (k: string) => keys.has(k), remove: (k: string) => { keys.delete(k); }, addDynamicTexture: vi.fn((k: string) => { keys.add(k); return make(); }) };
  return { s: { textures, renderer } as never, textures, renderer, keys, lose: () => heard.splice(0).forEach(f => f()) };
}
const of = (s: never) => HazardSheet.of(s, 'rock', b, pose);
beforeEach(() => { drawn.mockClear(); });

it('BOARD-ART-R15 a sheet is made once and shared by later runs', () => {
  const t = scene(), first = of(t.s);
  expect(first!.picture(idle)).toMatchObject({ key: 'hazard-sheet:rock' });
  expect(of(t.s)).toBe(first);
  expect(drawn).toHaveBeenCalledTimes(1);
});
it('BOARD-ART-R15 after a lost context the old sheet shows nothing and the next run makes a new one', () => {
  const t = scene(), first = of(t.s)!;
  t.lose();
  expect(first.picture(idle)).toBeNull();
  const second = of(t.s)!;
  expect(second).not.toBe(first);
  expect(second.picture(idle)).not.toBeNull();
});
it('BOARD-ART-R15 no sheet is made while the context is lost, and that is not remembered', () => {
  const t = scene();
  t.renderer.contextLost = true;
  expect(of(t.s)).toBeNull();
  expect(drawn).not.toHaveBeenCalled();
  t.renderer.contextLost = false;
  expect(of(t.s)).not.toBeNull();
});
it('BOARD-ART-R2 a texture that cannot be made gives null, leaves nothing behind and is not tried again', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {}), t = scene(() => { throw new Error('Framebuffer status: incomplete'); });
  expect(of(t.s)).toBeNull();
  expect(of(t.s)).toBeNull();
  expect(t.textures.addDynamicTexture).toHaveBeenCalledTimes(1);
  expect(t.keys.size).toBe(0);
  warn.mockRestore();
});
