// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { playerStore } from '../../support/playerStore';
import { createSession } from '../../../src/session';
import { createFlow, flowStart, flowTick, type FlowEffect } from '../../../src/game/flow/runFlow';
import { createSynth, installAudioUnlock } from '../../../src/game/audio/synth';
import { createUiBridge } from '../../../src/game/dom/bridge';
import { resultsScreen } from '../../../src/game/dom/screens/resultsScreen';
import { settingsScreen } from '../../../src/game/dom/screens/settingsScreen';
import { createUiHost } from '../../../src/game/dom/uiHost';
import type { ScreenId } from '../../../src/game/dom/uiBridge';
import { HudScene } from '../../../src/game/scenes/HudScene';
import { ResultsScene } from '../../../src/game/scenes/ResultsScene';
import { createPhaserPort } from '../../../src/game/scenes/phaserPort';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { sceneHarness, Signals } from '../../support/scene';
import { FakeClock } from './fakeClock';

const f = vi.hoisted(() => {
  const calls: string[] = [], delays: number[] = [];
  return { calls, delays, transition: vi.fn(), engine: {
    setScreen: (screen: string, delayMs?: number) => { calls.push(screen); if (delayMs !== undefined) delays.push(delayMs); },
    pause: () => calls.push('pause'), resume: () => calls.push('resume'),
    hidden: () => calls.push('hidden'), visible: () => calls.push('visible'),
    died: () => calls.push('died'), unlock: () => calls.push('unlock'),
    play: (cue: string) => calls.push(`sfx:${cue}`), setVolumes: vi.fn(), dispatch: vi.fn(),
  } };
});
vi.mock('../../../src/game/audio/engine', () => ({ getAudioEngine: () => f.engine }));
vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update', CREATE: 'create' } },
  Geom: { Rectangle: Object.assign(class {}, { Contains: () => false }) } } }));
vi.mock('../../../src/game/motion', async importOriginal => ({
  ...await importOriginal<object>(), enter: vi.fn(), goTo: (...args: unknown[]) => f.transition(...args),
}));
const feedback = { press() {}, release() {}, over() {}, out() {}, fire: (fn: () => void) => fn(), pop() {}, reject() {}, setDisabled() {}, destroy() {} };
vi.mock('../../../src/game/ui/feedback', () => ({ attachFeedback: () => feedback, feedbackOf: () => feedback }));

const cleanups: (() => void)[] = [];
afterEach(() => { cleanups.splice(0).forEach(fn => fn()); f.calls.length = 0; f.delays.length = 0; vi.clearAllMocks(); });

function setup() {
  const balance = loadBalance(), clock = new FakeClock();
  const session = createSession({ balance, store: playerStore(), newSeed: () => 7, today: () => 20_000, now: () => 0 });
  const root = document.createElement('div'); document.body.appendChild(root);
  const host = createUiHost(root, { sleep() {}, wake() {}, inputEnabled() {}, keyboardCapture() {}, canvasVisible() {} });
  const h = sceneHarness(), hud = new HudScene();
  const gameScene = { flow: createFlow(), events: new Signals(),
    snapshot: () => session.snapshot(), playBoardFx() {}, hazardDeathHoldMs: () => 0,
    apply: (effects: FlowEffect[]) => { for (const effect of effects) gameScene.events.emit('flow', effect); } };
  let hudActive = false, token: symbol | null = null;
  const foreground = { registry: { get: () => session } };
  const port = createPhaserPort({ events: h.scene.game.events, scene: { getScenes: () => [foreground], getScene: () => null } } as never);
  const bridge = createUiBridge({ host, root, session, balance, synth: createSynth(), t, port,
    screens: { home: () => {}, marble: () => {}, characters: () => {}, loadout: () => {}, settings: settingsScreen, results: resultsScreen },
    clock });
  h.registry.set('session', session); h.registry.set('balance', balance); h.registry.set('uiBridge', bridge);
  Object.assign(hud, h.scene, { scene: { get: (key: string) => key === 'Game' ? gameScene : null,
    isActive: () => false, stop() {} } });
  f.transition.mockImplementation((_sc, key: string) => {
    if (token) { bridge.close(token); token = null; }
    if (key === 'Game') {
      hud.create(); hudActive = true;
      gameScene.apply(flowStart(gameScene.flow, balance));
    } else {
      if (hudActive) { h.scene.events.emit('shutdown'); hudActive = false; }
      token = bridge.open(key.toLowerCase() as ScreenId);
    }
  });
  const disposeAudio = installAudioUnlock(window, document);
  cleanups.push(() => {
    disposeAudio();
    if (hudActive) h.scene.events.emit('shutdown');
    host.dispose(); root.remove();
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });
  const pause = () => { const btn = h.find('pause-button'); btn.emit('pointerdown'); btn.emit('pointerup'); };
  const click = (id: string) => {
    const button = root.querySelector<HTMLButtonElement>(`[data-qa="${id}"]`);
    expect(button, id).not.toBeNull(); button!.click();
  };
  const visibility = (hidden: boolean) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: hidden ? 'hidden' : 'visible' });
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const play = () => { port.startScene('Home'); bridge.startRun(1); clock.advance(balance.ui.runVeil.fadeInMs + 100); gameScene.apply(flowTick(gameScene.flow, balance, balance.flow.countdownMs)); };
  // the same screen twice in a row changes nothing in the engine
  const musicCalls = () => f.calls.filter(c => !c.startsWith('sfx:') && c !== 'unlock').filter((c, i, all) => !['loading', 'game'].includes(c) || all[i - 1] !== c);
  return { balance, bridge, port, gameScene, h, root, clock, pause, click, visibility, play, musicCalls, session };
}

describe('A4 audio game flow', () => {
  it('AUD-R5 AUD-R6 AUD-R8 Home -> Play -> pause -> resume -> die -> Results -> Home sends ordered engine events', () => {
    const h = setup(); h.play(); h.pause(); h.click('pause-resume');
    h.gameScene.events.emit('sim-events', [{ type: 'died', cause: 'wall', x: 0, y: 0 }]);
    expect(f.calls).toContain('died');
    expect(f.calls.indexOf('died')).toBeLessThan(f.calls.indexOf('sfx:die'));
    expect(h.musicCalls()).toEqual(['menu', 'loading', 'resume', 'game', 'pause', 'resume', 'died']);
    h.h.flush(); h.h.flush();
    h.clock.advance(h.balance.juice.death.continueMs + h.balance.juice.death.skipLockMs);
    h.click('death-continue');
    expect(f.delays).toHaveLength(1); // AUD-R20 the menu music waits for the score, the phrase and the marbles
    expect(f.delays[0]).toBeGreaterThanOrEqual(h.balance.audio.resultsMusicDelayMs); // score 0: nothing counts up
    h.click('results-home');
    expect(h.musicCalls()).toEqual(['menu', 'loading', 'resume', 'game', 'pause', 'resume', 'died', 'menu', 'menu']);
  });

  it('AUD-R19 a win fades the gameplay music before the victory sound, once', () => {
    const h = setup(); h.play(); f.calls.length = 0;
    h.gameScene.events.emit('sim-events', [{ type: 'runWon', score: 1, timeMs: 1 }]);
    expect(f.calls.filter(c => c === 'died' || c === 'sfx:victory')).toEqual(['died', 'sfx:victory']);
  });

  it.each([false, true])('AUD-R7 hidden mid-run (already paused=%s) stays paused on visible until Resume', alreadyPaused => {
    const h = setup(); h.play(); if (alreadyPaused) h.pause();
    f.calls.length = 0;
    h.visibility(true); h.visibility(false);
    expect(h.gameScene.flow.status).toBe('paused');
    expect(h.musicCalls()).toEqual(alreadyPaused ? ['hidden', 'visible'] : ['hidden', 'pause', 'visible']);
    h.click('pause-resume');
    expect(h.musicCalls().at(-1)).toBe('resume');
    expect(h.gameScene.flow.status).toBe('countdown');
  });

  it('AUD-R5 AUD-R6 quit from pause reaches menu music through Results without resuming gameplay', () => {
    const h = setup(); h.play(); h.pause(); f.calls.length = 0;
    h.click('pause-quit'); h.h.flush();
    expect(h.session.summary()?.cause).toBe('quit');
    expect(h.musicCalls()).toEqual(['menu']);
    h.click('results-home'); expect(h.musicCalls()).toEqual(['menu', 'menu']);
  });

  it('AUD-R5 AUD-R6 Settings from pause preserves the gameplay track until Resume without a position-resetting screen event', () => {
    const h = setup(); h.play(); h.pause();
    expect(h.musicCalls()).toEqual(['menu', 'loading', 'resume', 'game', 'pause']);
    f.calls.length = 0;
    h.click('pause-settings');
    expect(h.musicCalls()).toEqual([]);
    expect(h.gameScene.flow.status).toBe('paused');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(h.musicCalls()).toEqual([]);
    expect(h.gameScene.flow.status).toBe('paused');
    h.click('pause-resume');
    expect(h.musicCalls()).toEqual(['resume']);
    expect(h.gameScene.flow.status).toBe('countdown');
  });

  it('AUD-R8 death still fades gameplay once when sound effects are muted', () => {
    const h = setup(); h.play(); h.session.updateSettings({ sfxVolume: 0 }); f.calls.length = 0;
    const death = { type: 'died', cause: 'wall', x: 0, y: 0 };
    h.gameScene.events.emit('sim-events', [death, death]);
    expect(f.calls).toEqual(['died']);
  });

  it('AUD-R8 quick retry crosses the Results audio boundary even when its DOM screen is skipped', () => {
    const h = setup(); h.play();
    h.gameScene.events.emit('sim-events', [{ type: 'died', cause: 'wall', x: 0, y: 0 }]);
    const events = new Signals();
    const results = Object.assign(new ResultsScene(), { registry: h.h.scene.registry, events });
    h.clock.advance(h.balance.ui.runVeil.fadeOutMs + 1); // the first run's veil is long gone by the time Results shows
    const again = vi.spyOn(h.bridge, 'playAgain');
    f.calls.length = 0;
    results.create({ again: true });
    expect(h.musicCalls()).toEqual(['menu']);
    expect(again).not.toHaveBeenCalled();
    // Real Phaser shuts the old HUD down before the replacement Game/Hud is launched.
    h.h.scene.events.emit('shutdown');
    events.emit('create');
    h.clock.advance(h.balance.ui.runVeil.fadeInMs + 100); // META3-R4 the retry starts under the start veil
    expect(h.musicCalls()).toEqual(['menu', 'loading', 'resume']); // the countdown has not begun
  });

  it('AUD-R5 AUD-R7 AUD-R16 Marble selects its own music, the other meta screens menu; all receive global visibility events', () => {
    const h = setup(); h.port.startScene('Home'); h.bridge.goMarble(); h.bridge.goCharacters();
    h.bridge.goLoadout(); h.bridge.goSettings(); h.bridge.goHome();
    expect(h.musicCalls()).toEqual(['menu', 'marble', 'menu', 'menu', 'menu', 'menu']);
    h.visibility(true); h.visibility(false);
    expect(h.musicCalls().slice(-2)).toEqual(['hidden', 'visible']);
  });

  it('AUD-R5 first pointer or keyboard gesture unlocks music synchronously', () => {
    setup(); expect(f.calls).not.toContain('unlock');
    window.dispatchEvent(new Event('pointerdown')); expect(f.calls).toEqual(['unlock']);
    window.dispatchEvent(new Event('keydown')); expect(f.calls).toEqual(['unlock', 'unlock']);
  });
});
