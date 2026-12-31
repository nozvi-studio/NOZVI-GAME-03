// The double-tap hint of the second run over the real GameScene and HudScene (ONB-R23).
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { KeyValueStore } from '../../../src/meta';
import { playerStore } from '../../support/playerStore';
import { mountPair } from '../../support/sceneContract';
import { resetFakes } from '../../support/sceneFakes';

vi.mock('phaser', async () => (await import('../../support/sceneFakes')).phaserStub());
vi.mock('../../../src/game/art/snakeRig', async () => ({ SnakeRig: (await import('../../support/sceneFakes')).FakeSnakeRig }));
vi.mock('../../../src/game/art/hazardRig', async () => ({ HazardRigLayer: (await import('../../support/sceneFakes')).FakeHazardRig }));
vi.mock('../../../src/game/art/boardRig', async () => ({ BoardRigLayer: (await import('../../support/sceneFakes')).FakeBoardRig, PICKUP_KINDS: [] }));
vi.mock('../../../src/game/ui/background', () => ({ screenBackground: vi.fn(() => ({ destroy() {} })) }));
const audio = vi.hoisted(() => ({ setVolumes: vi.fn(), setScreen: vi.fn(), pause: vi.fn(), resume: vi.fn(), died: vi.fn(), play: vi.fn() }));
vi.mock('../../../src/game/audio/engine', () => ({ getAudioEngine: () => audio }));
vi.mock('../../../src/game/audio/synth', () => ({ createSynth: () => ({ unlock() {}, setOn() {}, play() {}, buzz() {} }) }));
const feedback = { press() {}, release() {}, over() {}, out() {}, fire: (a: () => void) => a(), pop() {}, reject() {}, setDisabled() {}, destroy() {} };
vi.mock('../../../src/game/ui/feedback', () => ({ attachFeedback: () => feedback, feedbackOf: () => feedback }));

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); resetFakes(); });

type Pair = ReturnType<typeof mountPair>;
const store = (patch: { skillCast?: boolean; carriedEnergy?: number } = {}): KeyValueStore =>
  playerStore({ onboarding: 'done', skillCast: false, carriedEnergy: 40, ...patch });
const run = (s: KeyValueStore): Pair => mountPair({ store: s, touch: true });
const made = (p: Pair) => p.hudH.objects.find(o => o.name === 'cast-hint');
const hint = (p: Pair): boolean => made(p)?.visible ?? false;
/** Countdown, first input, one frame of a moving snake. */
const move = (p: Pair): void => { p.play(); p.step(); };
const cast = (p: Pair): void => { p.game.events.emit('skill-doubletap', 0); p.step(); };

describe('ONB-R23 the hint in a run', () => {
  it('ONB-R23 not during the countdown or while the run waits, then as soon as the snake moves', () => {
    const p = run(store());
    p.step();
    expect(p.game.flow.status).toBe('countdown');
    expect(hint(p)).toBe(false);
    for (let k = 0; p.game.flow.status === 'countdown' && k < 200; k++) p.step();
    expect(p.game.flow.status).toBe('waiting');
    expect(hint(p)).toBe(false);
    p.game.turn(0, -1);
    p.step();
    expect(hint(p)).toBe(true);
  });
  it('ONB-R23 not with too little energy', () => {
    const p = run(store({ carriedEnergy: 10 }));
    move(p);
    expect(hint(p)).toBe(false);
  });
  it('ONB-R23 never for a player who has cast a skill', () => {
    const p = run(store({ skillCast: true }));
    move(p);
    expect(made(p)).toBeUndefined(); // it is not even built
    p.session.updateSettings({ showHints: false });
    p.h.scene.game.events.emit('settings-closed');
    p.step();
  });
  it('ONB-R23 gone in the frame of the first cast, and in the next run too', () => {
    const s = store(), p = run(s);
    move(p);
    expect(hint(p)).toBe(true);
    cast(p);
    expect(p.session.save().skillCast).toBe(true);
    expect(hint(p)).toBe(false);
    for (let k = 0; k < 200; k++) p.step(); // the skill has run out
    expect(hint(p)).toBe(false);
    resetFakes();
    const next = run(s);
    move(next);
    expect(hint(next)).toBe(false);
  });
  it('ONB-R23 META3-R15 Show Hints off and the D-pad take it away', () => {
    const p = run(store());
    move(p);
    for (const settings of [{ showHints: false }, { showHints: true, dpad: true }]) {
      p.session.updateSettings(settings);
      p.h.scene.game.events.emit('settings-closed');
      p.step();
      expect(hint(p)).toBe(false);
    }
    p.session.updateSettings({ dpad: false });
    p.h.scene.game.events.emit('settings-closed');
    p.step();
    expect(hint(p)).toBe(true);
  });
  it('ONB-R9 the first run of a new player has no skill, so nothing shows', () => {
    const p = mountPair({ newPlayer: true, touch: true });
    move(p);
    expect(hint(p)).toBe(false);
  });
});
