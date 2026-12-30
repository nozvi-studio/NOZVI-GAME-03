// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { createUiBridge } from '../../../src/game/dom/bridge';
import type { LoopHooks, PhaserPort } from '../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../src/game/dom/uiHost';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';

function makeHooks(): LoopHooks {
  return { sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() };
}

function makeDeps() {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const hooks = makeHooks();
  const host = createUiHost(root, hooks);
  const session = createSession({ balance: loadBalance(), store: memoryStore(), newSeed: () => 1, today: () => 20_000, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  let deferredDone: (() => void) | null = null;
  const calls: string[] = [];
  const port: PhaserPort = {
    prepareRun: vi.fn(done => { calls.push('prepare'); deferredDone = done; }),
    startScene: vi.fn((key, data) => { calls.push(`start:${key}:${JSON.stringify(data ?? {})}`); }),
  };
  const bridge = createUiBridge({
    host,
    session,
    synth,
    t,
    port,
    screens: {
      home: el => { el.innerHTML = '<p data-qa="s-home">home</p>'; },
      characters: el => { el.innerHTML = '<p data-qa="s-characters">chars</p>'; },
    },
  });
  return { root, host, hooks, synth, port, bridge, calls, fireDone: () => deferredDone?.() };
}

describe('D4-P3-R3 ui bridge', () => {
  it('D4-P3-R3 open returns a token and stale close after next open never wipes the new screen', () => {
    const { root, host, bridge } = makeDeps();
    const a = bridge.open('home');
    expect(root.querySelector('[data-qa="s-home"]')).not.toBeNull();
    const b = bridge.open('characters');
    expect(bridge.close(a)).toBe(false);
    expect(host.activeId()).toBe('characters');
    expect(root.querySelector('[data-qa="s-characters"]')).not.toBeNull();
    expect(bridge.close(b)).toBe(true);
    expect(host.activeId()).toBeNull();
    host.dispose();
    root.remove();
  });

  it('D4-P3-R3 ASSET-R8 startRun waits for the run assets before Game and ignores double taps', () => {
    const { root, host, synth, bridge, calls, fireDone } = makeDeps();
    bridge.startRun(5);
    bridge.startRun(5);
    expect(synth.unlock).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(['prepare']);
    fireDone();
    expect(calls).toEqual(['prepare', 'start:Game:{"level":5,"source":"home","unranked":false}']);
    host.dispose();
    root.remove();
  });

  it('D4-P3-R3 Escape on characters navigates home, Escape on home does nothing, unknown screen throws', () => {
    const { root, host, port, bridge } = makeDeps();
    bridge.open('home');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(port.startScene).not.toHaveBeenCalled();

    bridge.open('characters');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(port.startScene).toHaveBeenCalledWith('Home');

    expect(() => bridge.open('results')).toThrow('no screen: results');
    host.dispose();
    root.remove();
  });

  it('D4-P4-R4 overlays port mounts pause/death modals, keeps countdown passive, and openSettingsOverlay emits settings-closed once', () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const hooks = makeHooks();
    const host = createUiHost(root, hooks);
    const session = createSession({ balance: loadBalance(), store: memoryStore(), newSeed: () => 1, today: () => 20_000, now: () => 0 });
    const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
    const emit = vi.fn();
    const port: PhaserPort = { prepareRun: d => d(), startScene: vi.fn(), emit };
    let closeOverlay: (() => void) | null = null;
    const bridge = createUiBridge({
      host, root, session, synth, t, port,
      screens: {
        settings: (_el, ctx) => { closeOverlay = ctx.params?.onClosed as () => void; },
      },
    });

    // Passive countdown never sets isModalOpen()
    bridge.overlays.countdown(3, { title: 'L1', subtitle: 'Ready' });
    expect(bridge.overlays.isModalOpen()).toBe(false);
    expect(root.querySelector('.d4-countdown-layer')).not.toBeNull();

    // Pause opens modal
    const onResume = vi.fn();
    bridge.overlays.showPause(
      { title: 'PAUSED', subtitle: 'Level 1 · Garden', chip: null, buttons: [{ id: 'resume', label: 'Resume', tone: 'green' }] },
      { onResume, onSettings: vi.fn(), onQuit: vi.fn() },
    );
    expect(bridge.overlays.isModalOpen()).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(onResume).toHaveBeenCalledTimes(1);

    // Settings overlay closes idempotently and emits settings-closed once
    const onClosed = vi.fn();
    bridge.openSettingsOverlay(onClosed);
    expect(bridge.overlays.isModalOpen()).toBe(true);
    closeOverlay!();
    closeOverlay!();
    expect(emit).toHaveBeenCalledWith('settings-closed');
    expect(emit).toHaveBeenCalledTimes(1);
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(bridge.overlays.isModalOpen()).toBe(false);

    // hideAll removes countdown layer
    bridge.overlays.hideAll();
    expect(root.querySelector('.d4-countdown-layer')).toBeNull();
    host.dispose();
    root.remove();
  });
});

describe('DBG-R3 refresh after an external save change', () => {
  it('DBG-R3 refresh re-renders the active screen under the same token', () => {
    const { root, host, bridge } = makeDeps();
    const token = bridge.open('characters');
    const before = root.querySelector('[data-qa="s-characters"]');
    bridge.refresh!();
    expect(root.querySelectorAll('[data-qa="s-characters"]')).toHaveLength(1);
    expect(root.querySelector('[data-qa="s-characters"]')).not.toBe(before);
    expect(bridge.close(token)).toBe(true); // the scene's token still closes the screen
    bridge.refresh!(); // nothing mounted: no-op
    expect(root.querySelector('[data-qa="s-characters"]')).toBeNull();
    host.dispose();
    root.remove();
  });
});

const DEATH_CARD = { lockMs: 300, continueMs: 5000 };
describe('AUD-R18 every button answers', () => {
  it.each([
    ['death-again', 'uiGo', 0], ['death-continue', 'uiTap', 60000],
  ])('AUD-R18 AUD-R19 the death card button %s plays %s once, the countdown alone nothing', (qa, cue, waitMs) => {
    vi.useFakeTimers();
    const { root, host, synth, bridge } = makeDeps(), onChoice = vi.fn();
    try {
      bridge.overlays.deathCard({ ...DEATH_CARD, onChoice });
      vi.advanceTimersByTime(DEATH_CARD.lockMs + waitMs);
      expect(synth.play).not.toHaveBeenCalled();
      root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)!.click();
      expect(onChoice).toHaveBeenCalledTimes(1);
      expect(synth.play.mock.calls).toEqual([[cue]]);
    } finally { host.dispose(); root.remove(); vi.useRealTimers(); }
  });
});
