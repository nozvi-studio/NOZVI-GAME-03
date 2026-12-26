// DBG-R9 the in-run overlays over the real GameScene and HudScene: level jumps and the FPS readout.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachFpsReadout, createRunTools, type BoardScene } from '../../src/debug/runTools';
import type { SimSnapshot } from '../../src/core';
import { nextKeyLevel } from '../../src/core';
import { setActiveSkin } from '../../src/game/art/skins';
import { setDisplaySettings } from '../../src/game/render/palette';
import { mountGame, mountPair } from '../support/sceneContract';
import { resetFakes, rigFlags } from '../support/sceneFakes';

vi.mock('phaser', async () => (await import('../support/sceneFakes')).phaserStub());
vi.mock('../../src/game/art/snakeRig', async () => ({ SnakeRig: (await import('../support/sceneFakes')).FakeSnakeRig }));
vi.mock('../../src/game/art/hazardRig', async () => ({ HazardRigLayer: (await import('../support/sceneFakes')).FakeHazardRig }));
vi.mock('../../src/game/art/boardRig', async () => ({ BoardRigLayer: (await import('../support/sceneFakes')).FakeBoardRig, PICKUP_KINDS: [] }));
vi.mock('../../src/game/ui/background', () => ({ screenBackground: vi.fn(() => ({ destroy() {} })) }));
vi.mock('../../src/game/audio/engine', () => ({ getAudioEngine: () => ({ setVolumes: vi.fn(), setScreen: vi.fn(), pause: vi.fn(), resume: vi.fn(), died: vi.fn(), play: vi.fn() }) }));
vi.mock('../../src/game/audio/synth', () => ({ createSynth: () => ({ unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() }) }));
const feedback = { press() {}, release() {}, over() {}, out() {}, fire: (a: () => void) => a(), pop() {}, reject() {}, setDisabled() {}, destroy() {} };
vi.mock('../../src/game/ui/feedback', () => ({ attachFeedback: () => feedback, feedbackOf: () => feedback }));

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); setDisplaySettings(null); setActiveSkin('snake'); resetFakes(); });

/** The running pair and the tools; `scene` stands for Phaser's scene manager. */
function pair(opts: Parameters<typeof mountPair>[0] = {}) {
  const p = mountPair(opts);
  const active = new Set(['Game', 'Hud']), paused = new Set<string>();
  const scene = {
    getScene: () => p.game, isActive: (k: string) => active.has(k), isPaused: (k: string) => paused.has(k),
    pause: (k: string) => { active.delete(k); paused.add(k); }, resume: (k: string) => { paused.delete(k); active.add(k); },
  };
  const tools = createRunTools({ scene } as unknown as import('phaser').Game, p.balance, () => p.session);
  return { ...p, tools, active, paused };
}

describe('MEC-003-R21 level jumps', () => {
  it('DBG-R5 the game has no jump button', () => {
    const p = pair();
    expect(p.hudH.objects.some(o => /debug/.test(o.name))).toBe(false);
  });

  it('MEC-003-R21 they jump by level while input counts, not while paused', () => {
    const p = pair({ startLevel: 2, save: { bestLevel: 2, unlockedCheckpoints: [2] } });
    const spy = vi.spyOn(p.session, 'skipTo');
    p.play();
    p.tools.skip(false);
    expect(spy.mock.calls).toEqual([[3]]);
    p.tools.skip(true);
    expect(spy.mock.calls.at(-1)).toEqual([nextKeyLevel(3, p.balance)]);
    spy.mockClear();
    p.click('pause-button');
    expect(p.tools.canSkip(false)).toBe(false);
    p.tools.skip(false);
    p.tools.skip(true);
    expect(spy).not.toHaveBeenCalled();
  });

  it('MEC-003-R21 none at the last level, and none without a run', () => {
    const p = pair();
    p.play();
    expect([p.tools.canSkip(false), p.tools.canSkip(true)]).toEqual([true, true]);
    p.active.clear();
    expect(p.tools.canSkip(false)).toBe(false);
    p.active.add('Game');
    const real = p.session.snapshot();
    p.script(() => ({ ...real, level: p.balance.level.maxLevel }) as SimSnapshot);
    p.step();
    expect([p.tools.canSkip(false), p.tools.canSkip(true)]).toEqual([false, false]);
  });

  it('DBG-R10 freeze stops what runs, thaw starts only that again', () => {
    const p = pair();
    p.active.delete('Hud');
    p.tools.freeze();
    p.tools.freeze();
    expect([[...p.active], [...p.paused]]).toEqual([[], ['Game']]);
    p.paused.delete('Game'); // the scene was stopped meanwhile
    p.tools.thaw();
    expect(p.active.size).toBe(0);
  });
});

describe('RIG-BOARD-R12 FPS readout', () => {
  it('RIG-BOARD-R12 shows FPS and rig counts, refreshed every half second; the game alone has none', () => {
    rigFlags.webgl = rigFlags.hazard = rigFlags.board = true;
    const g = mountGame();
    let on = true;
    attachFpsReadout(g.game as unknown as BoardScene, () => on);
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
    on = false;
    g.game.events.emit('postupdate', 2600);
    expect([text.visible, set.mock.calls.length]).toEqual([false, 2]);
  });
});
