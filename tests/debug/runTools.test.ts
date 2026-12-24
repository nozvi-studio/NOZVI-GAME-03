// DBG-R9 the in-run overlays over the real GameScene and HudScene: "+1" / "Key" and the FPS readout.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachFpsReadout, attachSkipButtons, type BoardScene } from '../../src/debug/runTools';
import type { SimSnapshot } from '../../src/core';
import { nextKeyLevel } from '../../src/core';
import { setActiveSkin } from '../../src/game/art/skins';
import { setDisplaySettings } from '../../src/game/render/palette';
import { mountGame, mountPair } from '../support/sceneContract';
import type { DrawObject } from '../support/scene';
import { resetFakes, rigFlags } from '../support/sceneFakes';

vi.mock('phaser', async () => (await import('../support/sceneFakes')).phaserStub());
vi.mock('../../src/game/art/snakeRig', async () => ({ SnakeRig: (await import('../support/sceneFakes')).FakeSnakeRig }));
vi.mock('../../src/game/art/hazardRig', async () => ({ HazardRigLayer: (await import('../support/sceneFakes')).FakeHazardRig }));
vi.mock('../../src/game/art/boardRig', async () => ({ BoardRigLayer: (await import('../support/sceneFakes')).FakeBoardRig, PICKUP_KINDS: [] }));
vi.mock('../../src/game/ui/background', () => ({ screenBackground: vi.fn(() => ({ destroy() {} })) }));
vi.mock('../../src/game/audio/engine', () => ({ getAudioEngine: () => ({ setVolumes: vi.fn(), pause: vi.fn(), resume: vi.fn(), died: vi.fn(), play: vi.fn() }) }));
vi.mock('../../src/game/audio/synth', () => ({ createSynth: () => ({ unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() }) }));
const feedback = { press() {}, release() {}, over() {}, out() {}, fire: (a: () => void) => a(), pop() {}, reject() {}, setDisabled() {}, destroy() {} };
vi.mock('../../src/game/ui/feedback', () => ({ attachFeedback: () => feedback, feedbackOf: () => feedback }));

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); setDisplaySettings(null); setActiveSkin('snake'); resetFakes(); });

/** The pair with the buttons attached; Phaser would emit `create` and `postupdate` itself. */
function pair(opts: Parameters<typeof mountPair>[0] = {}) {
  const p = mountPair(opts);
  attachSkipButtons(p.hud, () => p.game as unknown as BoardScene);
  p.hud.events.emit('create');
  const step = (): void => { p.step(); p.hud.events.emit('postupdate'); };
  const named = (name: string): DrawObject | undefined => p.hudH.objects.find(o => o.name === name);
  return { ...p, step, named };
}

describe('MEC-003-R21 "+1" and "Key"', () => {
  it('DBG-R5 the game makes neither button by itself', () => {
    const p = mountPair();
    expect(p.hudH.objects.some(o => o.name === 'debug-key' || o.name === 'debug-next')).toBe(false);
  });

  it('MEC-003-R21 they jump by level while input counts, not while paused', () => {
    const p = pair({ startLevel: 2, save: { bestLevel: 2, unlockedCheckpoints: [2] } });
    const spy = vi.spyOn(p.session, 'skipTo');
    p.play();
    p.click('debug-next');
    expect(spy.mock.calls).toEqual([[3]]);
    p.click('debug-key');
    expect(spy.mock.calls.at(-1)).toEqual([nextKeyLevel(3, p.balance)]);
    spy.mockClear();
    p.click('pause-button');
    p.click('debug-next');
    p.click('debug-key');
    expect(spy).not.toHaveBeenCalled();
  });

  it('MEC-003-R21 each button shows only while there is a level to jump to', () => {
    const p = pair();
    p.play();
    p.step();
    expect([p.named('debug-key')!.visible, p.named('debug-next')!.visible]).toEqual([true, true]);
    const real = p.session.snapshot();
    p.script(() => ({ ...real, level: p.balance.level.maxLevel }) as SimSnapshot);
    p.step();
    expect([p.named('debug-key')!.visible, p.named('debug-next')!.visible]).toEqual([false, false]);
    const spy = vi.spyOn(p.session, 'skipTo');
    p.click('debug-next');
    p.click('debug-key');
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('RIG-BOARD-R12 FPS readout', () => {
  it('RIG-BOARD-R12 shows FPS and rig counts, refreshed every half second; the game alone has none', () => {
    rigFlags.webgl = rigFlags.hazard = rigFlags.board = true;
    const g = mountGame();
    attachFpsReadout(g.game as unknown as BoardScene);
    g.game.create();
    expect(g.h.objects.some(o => o.name === 'debug-fps')).toBe(false); // not before the scene's create event
    g.game.events.emit('create');
    const text = g.h.find('debug-fps');
    const set = vi.spyOn(text, 'setText');
    g.game.events.emit('postupdate', 1050);
    g.game.events.emit('postupdate', 1100);
    expect(set.mock.calls).toEqual([['60 fps · 0 rigs · 0/0 board']]);
    g.game.events.emit('postupdate', 1600);
    expect(set).toHaveBeenCalledTimes(2);
  });
});
