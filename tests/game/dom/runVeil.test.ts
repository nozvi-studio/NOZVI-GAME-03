// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { createUiBridge } from '../../../src/game/dom/bridge';
import { createRunVeil } from '../../../src/game/dom/runVeil';
import type { LoopHooks, PhaserPort, ScreenId } from '../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../src/game/dom/uiHost';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

const hooks = (): LoopHooks => ({ sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() });
const cfg = loadBalance().ui.runVeil;

function unit(reduced = false) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const clock = new FakeClock();
  const veil = createRunVeil(root, clock, cfg, () => reduced);
  const el = () => root.querySelector<HTMLElement>('[data-qa="run-veil"]');
  return { root, clock, veil, el };
}

describe('META3-R4 TI-54 run veil unit', () => {
  it('META3-R4 the veil is in the DOM before the run starts, and the run starts only once it is opaque', () => {
    const { clock, veil, el } = unit();
    const then = vi.fn();
    veil.cover(then);
    expect(el()).not.toBeNull();
    expect(then).not.toHaveBeenCalled();
    clock.advance(1); clock.frame();
    expect(el()!.classList.contains('is-opaque')).toBe(true);
    clock.advance(cfg.fadeInMs - 20);
    expect(then).not.toHaveBeenCalled(); // still fading in
    clock.advance(cfg.fadeInMs + 100);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('META3-R4 release fades out below the countdown layer, then removes the veil', () => {
    const { clock, veil, el } = unit();
    veil.cover(() => {});
    clock.advance(cfg.fadeInMs + 100);
    veil.release();
    expect(el()!.classList.contains('is-out')).toBe(true);
    expect(el()).not.toBeNull();
    clock.advance(cfg.fadeOutMs + 1);
    expect(el()).toBeNull();
    expect(veil.isUp()).toBe(false);
  });

  it('META3-R4 fallback timeout removes a veil that never gets a first-frame signal', () => {
    const { clock, veil, el } = unit();
    veil.cover(() => {});
    clock.advance(cfg.maxMs + 1);
    expect(el()).toBeNull();
  });

  it('META3-R4 an error while starting removes the veil', () => {
    const { clock, veil, el } = unit();
    veil.cover(() => { throw new Error('boom'); });
    expect(() => clock.advance(cfg.fadeInMs + 100)).toThrow('boom');
    expect(el()).toBeNull();
  });

  it('META3-R4 Reduce Motion: instant opaque veil, no fade, instant removal', () => {
    const { clock, veil, el } = unit(true);
    const then = vi.fn();
    veil.cover(then);
    expect(el()!.classList.contains('is-instant')).toBe(true);
    clock.advance(40);
    expect(then).toHaveBeenCalledTimes(1); // no fade-in wait
    veil.release();
    expect(el()).toBeNull();
  });
});

function bridgeSetup() {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const host = createUiHost(root, hooks());
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const clock = new FakeClock();
  let veilUpAtStart: boolean | null = null;
  const startScene = vi.fn(() => { veilUpAtStart = root.querySelector('[data-qa="run-veil"]')?.classList.contains('is-opaque') ?? false; });
  const port: PhaserPort = { ensureSkins: (_s, d) => d(), startScene };
  const screens = Object.fromEntries((['home', 'characters', 'loadout', 'results', 'settings', 'marble'] as ScreenId[]).map(id => [id, () => {}]));
  const bridge = createUiBridge({ host, root, session, balance, synth, t, port, screens, activeSkin: () => 'snake', debug: false, clock });
  return { root, bridge, startScene, clock, veilUpAtStart: () => veilUpAtStart };
}

describe('META3-R4 TI-54 run veil in the bridge', () => {
  it('META3-R4 startRun shows the veil first and starts the scene only under the opaque veil', () => {
    const { root, bridge, startScene, clock, veilUpAtStart } = bridgeSetup();
    bridge.startRun(1);
    expect(root.querySelector('[data-qa="run-veil"]')).not.toBeNull();
    expect(startScene).not.toHaveBeenCalled();
    clock.advance(1000);
    expect(startScene).toHaveBeenCalledTimes(1);
    expect(veilUpAtStart()).toBe(true);
  });

  it('META3-R4 a double tap starts one run, even after the scene started (veil still up)', () => {
    const { bridge, startScene, clock } = bridgeSetup();
    bridge.startRun(1);
    bridge.startRun(1);
    clock.advance(1000);
    bridge.startRun(1);
    clock.advance(1000);
    expect(startScene).toHaveBeenCalledTimes(1);
  });

  it('META3-R4 the countdown starting releases the veil; the countdown layer stays', () => {
    const { root, bridge, clock } = bridgeSetup();
    bridge.startRun(1);
    clock.advance(1000);
    bridge.overlays.countdown(3, null);
    expect(root.querySelector('[data-qa="run-veil"]')!.classList.contains('is-out')).toBe(true);
    clock.advance(cfg.fadeOutMs + 1);
    expect(root.querySelector('[data-qa="run-veil"]')).toBeNull();
    expect(root.querySelector('.d4-countdown-layer')).not.toBeNull();
  });

  it('META3-R4 Results Play again goes through the same veil', () => {
    const { root, bridge, startScene, clock } = bridgeSetup();
    bridge.playAgain();
    expect(root.querySelector('[data-qa="run-veil"]')).not.toBeNull();
    expect(startScene).not.toHaveBeenCalled();
    clock.advance(1000);
    expect(startScene).toHaveBeenCalledTimes(1);
  });
});
