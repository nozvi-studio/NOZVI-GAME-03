// @vitest-environment happy-dom
// TI-41 one Escape press reaches both real keydown listeners (DOM overlay host and game keyboard) on one window.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUiHost } from '../../src/game/dom/uiHost';
import { createFlow, flowKey, flowResume, flowStart, flowTick, flowTurn, type FlowEffect } from '../../src/game/flow/runFlow';
import { bindKeyboard } from '../../src/game/input/keyboard';
import { loadBalance } from '../support/balance';

vi.mock('phaser', () => ({ default: { Scenes: { Events: { SHUTDOWN: 'shutdown' } } } }));
const b = loadBalance();
let teardown: () => void = () => {};
afterEach(() => teardown());

/** A run that is playing, with the listeners bound in the given order (the app binds the host first). */
function playing(first: 'host' | 'keyboard') {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const flow = createFlow();
  flowStart(flow, b); flowTick(flow, b, b.flow.countdownMs); flowTurn(flow, b, ...b.snake.startDir);
  let host!: ReturnType<typeof createUiHost>;
  let pause: symbol | null = null;
  let shutdown: () => void = () => {};
  const openPause = (): void => { pause = host.mount({ id: 'pause', kind: 'modal', render: () => {}, onEscape: () => apply(flowResume(flow, b)) }); };
  const openSettings = (): void => {
    host.close(pause!);
    const settings: symbol = host.mount({ id: 'settings', kind: 'modal', render: () => {}, onEscape: () => { host.close(settings); openPause(); } });
  };
  const apply = (effects: FlowEffect[]): void => {
    for (const e of effects) {
      if (e.type === 'showPaused') openPause();
      if (e.type === 'hideOverlay' && pause) { host.close(pause); pause = null; }
    }
  };
  const makeHost = (): void => {
    host = createUiHost(root, { sleep() {}, wake() {}, inputEnabled() {}, keyboardCapture() {}, canvasVisible() {} });
  };
  const bind = (): void => {
    const scene = { sys: { isActive: () => true }, events: { once: (_: string, fn: () => void) => { shutdown = fn; }, emit() {} },
      turn() {}, flowKey: (code: 'Space' | 'KeyP' | 'Escape') => apply(flowKey(flow, b, code)) };
    bindKeyboard(scene as never, () => host.isModalOpen());
  };
  if (first === 'host') { makeHost(); bind(); } else { bind(); makeHost(); }
  teardown = () => { shutdown(); host.dispose(); root.remove(); };
  const escape = (): void => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
  };
  return { flow, escape, openSettings, overlay: () => host.activeId() };
}

describe.each(['host', 'keyboard'] as const)('TI-41 Escape with the %s listener bound first', first => {
  it('TI-41 one Escape while playing pauses, and the same press does not close the overlay', () => {
    const g = playing(first);
    g.escape();
    expect(g.flow.status).toBe('paused');
    expect(g.overlay()).toBe('pause');
  });

  it('TI-41 one Escape on Pause resumes and stays resumed', () => {
    const g = playing(first);
    g.escape();
    g.escape();
    expect(g.flow.status).toBe('countdown');
    expect(g.overlay()).toBeNull();
  });

  it('TI-41 Escape on Settings opened from Pause goes back to Pause only', () => {
    const g = playing(first);
    g.escape();
    g.openSettings();
    g.escape();
    expect(g.flow.status).toBe('paused');
    expect(g.overlay()).toBe('pause');
  });
});
