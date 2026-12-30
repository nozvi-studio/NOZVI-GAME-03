// Contract of HudScene over a real GameScene that the planned split (docs/design/code-architecture) must keep.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SimEvent, SimSnapshot } from '../../../src/core';
import { setActiveSkin } from '../../../src/game/art/skins';
import { setDisplaySettings } from '../../../src/game/render/palette';
import { FRAME_MS, mountPair } from '../../support/sceneContract';
import type { Signals } from '../../support/scene';
import { FakeSnakeRig, log, resetFakes, rigFlags } from '../../support/sceneFakes';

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

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); setDisplaySettings(null); setActiveSkin('snake'); resetFakes(); });

type Pair = ReturnType<typeof mountPair>;
const steps = (p: Pair, ms: number): void => { for (let k = 0; k < ms; k += FRAME_MS) p.step(); };
const died: SimEvent = { type: 'died', cause: 'wall', x: 1, y: 1 };
/** The run ends the way GameScene announces it: the `died` event, then `run-over`. */
function die(p: Pair, won = false): void {
  p.game.events.emit('sim-events', won ? [] : [died]);
  p.game.events.emit('run-over', { ...p.session.snapshot(), status: 'over', outcome: { won } } as SimSnapshot);
}
/** Runs every pending timer, including those started by a timer. */
const settle = (p: Pair): void => { for (let k = 0; k < 10 && p.hudH.delayed.length; k++) p.hudH.flush(); };

describe('HudScene run messages', () => {
  it('MEC-003 §8 the run-start line waits through the countdown and appears on "go", again for a restarted run', () => {
    const p = mountPair({ startLevel: 5, save: { bestLevel: 12, unlockedCheckpoints: [4, 5] } });
    const untilGo = (): string[] => {
      const seen: string[] = [];
      for (let k = 0; p.game.flow.status === 'countdown' && k < 200; k++) { seen.push(p.message()); p.step(); }
      p.step();
      return seen;
    };
    expect(new Set(untilGo())).toEqual(new Set(['']));
    const line = p.message();
    expect(line).not.toBe('');
    steps(p, p.balance.ui.topBar.msgMs * 2);
    expect(p.message()).toBe('');
    p.game.turn(0, -1);
    p.game.events.emit('sim-events', [{ type: 'hazardIncoming', family: 'fence' }]);
    p.step();
    expect(p.message()).not.toBe('');
    p.session.startRun(5);
    p.game.apply([{ type: 'newRun' }]);
    p.game.apply([{ type: 'tick', n: 3 }]);
    p.step(0);
    expect(p.message()).toBe(''); // the old run's message is gone, the new line is held again
    p.game.apply([{ type: 'go' }]);
    p.step();
    expect(p.message()).toBe(line);
  });

  it('HUD-TOP-R6 AUD-R6 pausing freezes the bar message and the music; resuming carries both on', () => {
    const p = mountPair();
    p.play();
    p.game.events.emit('sim-events', [{ type: 'hazardIncoming', family: 'fence' }]);
    p.step();
    const line = p.message();
    expect(line).not.toBe('');
    p.click('pause-button');
    expect(audio.pause).toHaveBeenCalledTimes(1);
    expect(audio.resume).not.toHaveBeenCalled();
    steps(p, p.balance.ui.topBar.msgMs * 3);
    expect(p.message()).toBe(line);
    p.ui.pause!.press.onResume();
    expect(audio.resume).toHaveBeenCalledTimes(1);
    expect(p.ui.pause).toBeNull();
    steps(p, p.balance.ui.topBar.msgMs * 3);
    expect(p.message()).not.toBe(line);
  });

  it('MOT-3 a cue derived by GameScene reaches the board effects through the HUD', () => {
    const p = mountPair();
    const fx = vi.spyOn(p.game, 'playBoardFx');
    p.game.events.emit('derived-juice', { type: 'mangoSpawned', x: 2, y: 2, golden: false });
    expect(fx).toHaveBeenCalled();
  });
});

describe('HudScene leaving the run', () => {
  it('MEC-003-R20 leaving happens once: a death that arrives after Quit starts no second transition', () => {
    const p = mountPair();
    p.play();
    p.click('pause-button');
    p.ui.pause!.press.onQuit();
    die(p);
    p.hudH.flush(); // Quit's transition and the card delay
    p.hudH.flush(); // the card's skip lock
    p.ui.death?.onChoice('again');
    settle(p);
    expect(p.started).toEqual(['Results']);
    expect(p.stopped).toEqual(['Game']);
  });

  it('GAMEOVER-R5 the death card opens only for a death; "again" leaves once and asks Results to restart', () => {
    const p = mountPair();
    p.play();
    die(p);
    expect(p.ui.death).toBeNull();
    settle(p);
    p.ui.death!.onChoice('again'); p.ui.death?.onChoice('results');
    settle(p);
    expect([p.started, p.startData, p.stopped]).toEqual([['Results'], [{ again: true }], ['Game']]);
  });

  it('MEC-003 a win shows no card and leaves to Results by itself, with the countdown overlay gone', () => {
    const p = mountPair();
    p.step(); // countdown digit on screen
    p.game.apply([{ type: 'tick', n: 2 }]);
    expect(p.ui.count).toBe(2);
    die(p, true);
    expect(p.ui.count).toBeNull();
    settle(p);
    expect(p.ui.death).toBeNull();
    expect(p.started).toEqual(['Results']);
  });
});

describe('HudScene death hero', () => {
  const rect = () => ({ left: 100, top: 200, width: 200, height: 200 });

  function deadWithLiveRig() {
    rigFlags.webgl = rigFlags.snake = true;
    const p = mountPair();
    Object.assign(p.hud, { cameras: { main: { width: 720, height: 1280, fadeIn() {}, setBackgroundColor() {}, once() {} } } });
    p.play();
    die(p);
    settle(p);
    p.ui.hero!.onSlot!(rect);
    const rig = FakeSnakeRig.made.find(r => r.kind === 'overlay')!;
    return { p, rig, dim: p.hudH.objects.at(-1)! };
  }

  it('ANIM-SNAKE-R13 the rig plays dead over a dim, follows each frame, and goes with the card', () => {
    const { p, rig, dim } = deadWithLiveRig();
    expect([p.ui.hero!.live, rig.currentAnim, rig.visible]).toEqual([true, 'dead', true]);
    const destroy = vi.spyOn(dim, 'destroy');
    log.length = 0;
    p.hud.events.emit('update', 0, 16);
    expect(log).toContain('snake.updateOverlay');
    p.ui.death!.onChoice('results');
    expect(rig.destroyed).toBe(true);
    expect(destroy).toHaveBeenCalled();
    log.length = 0;
    p.hud.events.emit('update', 0, 16);
    expect(log).toEqual([]);
  });

  it('ANIM-SNAKE-R13 shutdown with the card open destroys the rig, the dim and its update listener', () => {
    const { p, rig, dim } = deadWithLiveRig();
    const destroy = vi.spyOn(dim, 'destroy');
    p.hud.events.emit('shutdown');
    expect(rig.destroyed).toBe(true);
    expect(destroy).toHaveBeenCalled();
    expect((p.hud.events as unknown as Signals).count()).toBe(0);
    expect([p.ui.death, p.ui.hero]).toEqual([null, null]);
  });
});

describe('HudScene shutdown', () => {
  it('D4-P4-R5 removes every listener it added to the window, document, keyboard, game and GameScene', () => {
    const p = mountPair();
    const gameKeys = ['flow', 'sim-events', 'derived-juice', 'run-over', 'toggle-sound', 'skill-doubletap'];
    const counts = () => [p.keyboard.count(), p.h.scene.game.events.count('settings-closed'), ...gameKeys.map(k => (p.game.events as unknown as Signals).count(k))];
    expect(counts()).toEqual([1, 2, 1, 1, 1, 1, 1, 1]); // settings-closed: one is GameScene's
    const window = p.browser.count(), doc = p.doc.count();
    p.hud.events.emit('shutdown');
    expect(counts()).toEqual([0, 1, 0, 0, 0, 0, 0, 0]);
    expect([window - p.browser.count(), doc - p.doc.count()]).toEqual([1, 1]);
  });

  it('D4-P4-R5 cancels a pending death card and hides the pause overlay', () => {
    const p = mountPair();
    p.play();
    die(p);
    p.hud.events.emit('shutdown');
    settle(p);
    expect([p.ui.death, p.started]).toEqual([null, []]);
    const q = mountPair();
    q.play();
    q.click('pause-button');
    q.hud.events.emit('shutdown');
    expect(q.ui.pause).toBeNull();
  });

  it('MOT-2-R12 cancels the Quit transition and the "go" timer', () => {
    const quit = mountPair();
    quit.play();
    quit.click('pause-button');
    quit.ui.pause!.press.onQuit();
    quit.hud.events.emit('shutdown');
    settle(quit);
    expect(quit.started).toEqual([]);
    const p = mountPair();
    p.play();
    const countdown = vi.spyOn(p.bridge.overlays, 'countdown');
    p.hud.events.emit('shutdown');
    settle(p);
    expect(countdown).not.toHaveBeenCalled();
  });
});
