import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { SnakeRig } from '../../src/game/art/snakeRig';
import { resolveSkinRigConfig } from '../../src/game/art/snakeRigModel';
import { skinProfile } from '../../src/game/art/skins';
import { loadBalance } from '../support/balance';

vi.mock('phaser', () => ({
  default: { WEBGL: 2, CANVAS: 1, Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } }, Core: { Events: { BLUR: 'blur', HIDDEN: 'hidden' } } },
}));

const BASE = ['idle', 'eat', 'dead', 'poke', 'celebrate', 'denied'];
class FakeRig {
  skeleton: unknown;
  pose = {};
  timeScale = 1;
  played: string[] = [];
  state = { tracks: [{ time: 0 }] as { time: number }[], apply: () => {} };
  constructor(clips: readonly string[]) { this.skeleton = { animations: clips.map(name => ({ name })) }; }
  play(name: string) { this.played.push(name); this.state.tracks[0] = { time: 0 }; return this.state.tracks[0]; }
  setName() { return this; }
  setVisible() { return this; }
  setAlpha() { return this; }
  setPosition() { return this; }
  setScale() { return this; }
  setRotation() { return this; }
  destroy() {}
}
const sceneWith = (rig: FakeRig) => ({ add: { rigby: () => rig } }) as unknown as Phaser.Scene;
// SKA-W1-R2 the rig reads the shipped skins.list entry: give capy a fidget_1 length for this file (module state is per test file).
(skinProfile('capy').rigSpec!.clips as { fidget1Ms?: number }).fidget1Ms = 1500;
const cfg = loadBalance().ui.snakeRig;
const capyCfg = resolveSkinRigConfig(cfg, 'capy');
const CAPY_IDLE = capyCfg.idleMs;
/** Frame step of the fake game loop (ms). */
const FRAME_MS = 50;
const step = (r: SnakeRig, ms: number) => { for (let left = ms; left > 0; left -= FRAME_MS) r.updateOverlay(Math.min(FRAME_MS, left), 0, 0, 1); };
const fixed = (loops: number) => ({ minIdleLoops: loops, maxIdleLoops: loops });

afterEach(() => { vi.restoreAllMocks(); });

describe('SKA-R1..R7 SnakeRig applies the rig machine', () => {
  it('SKA-R7 the MetaBgScene hero plays fidget_1 after the idle-loop target, then returns to idle (fake clip list)', () => {
    const rig = new FakeRig([...BASE, 'fidget_1']);
    const r = SnakeRig.createOverlay(sceneWith(rig), cfg, 'capy', { fidgets: { count: 1, cadence: fixed(2), rand: () => 0 } });
    expect(r.availableFidgets).toEqual(['fidget_1']);
    step(r, CAPY_IDLE * 2 - 1);
    expect(r.currentAnim).toBe('idle');
    step(r, 1);
    expect(r.currentAnim).toBe('fidget_1');
    expect(rig.played.at(-1)).toBe('fidget_1');
    step(r, capyCfg.fidget1Ms!);
    expect(r.currentAnim).toBe('idle');
  });
  it('SKA-R16 a rig without the fidget clip (capy today) stays on idle without errors', () => {
    const r = SnakeRig.createOverlay(sceneWith(new FakeRig(BASE)), cfg, 'capy', { fidgets: { count: 1, cadence: fixed(2), rand: () => 0 } });
    expect(r.availableFidgets).toEqual([]);
    step(r, CAPY_IDLE * 10);
    expect(r.currentAnim).toBe('idle');
  });
  it('SKA-R2 SKA-R7 the run head and the death rig never fidget', () => {
    const run = SnakeRig.createOverlay(sceneWith(new FakeRig([...BASE, 'fidget_1'])), cfg, 'capy', { context: 'run', fidgets: { count: 1, cadence: fixed(2), rand: () => 0 } });
    step(run, CAPY_IDLE * 6);
    expect(run.currentAnim).toBe('idle');
    const death = SnakeRig.createOverlay(sceneWith(new FakeRig([...BASE, 'fidget_1'])), cfg, 'capy');
    expect(death.context).toBe('menu');
    expect(death.availableFidgets).toEqual([]);
    expect(death.play('dead')).toBe(true);
  });
  it('SKA-R3 SKA-R4 play() drops lower requests; reset() is the only way out of dead', () => {
    const r = SnakeRig.createOverlay(sceneWith(new FakeRig(BASE)), cfg, 'snake');
    expect(r.play('celebrate')).toBe(true);
    expect(r.play('poke')).toBe(false);
    expect(r.play('eat')).toBe(false);
    expect(r.currentAnim).toBe('celebrate');
    expect(r.play('dead')).toBe(true);
    expect(r.play('celebrate')).toBe(false);
    expect(r.currentAnim).toBe('dead');
    r.reset();
    expect(r.currentAnim).toBe('idle');
  });
  it('SKA-R2 setContext(reveal) ignores poke and denied; celebrate still plays', () => {
    const r = SnakeRig.createOverlay(sceneWith(new FakeRig(BASE)), cfg, 'snake');
    r.setContext('reveal');
    expect(r.play('poke')).toBe(false);
    expect(r.play('denied')).toBe(false);
    expect(r.play('celebrate')).toBe(true);
  });
});
