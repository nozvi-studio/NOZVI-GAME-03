// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { memoryStore } from '../../src/meta';
import { createSession } from '../../src/session';
import { createUiBridge } from '../../src/game/dom/bridge';
import { settingsScreen } from '../../src/game/dom/screens/settingsScreen';
import type { LoopHooks } from '../../src/game/dom/uiBridge';
import { createUiHost } from '../../src/game/dom/uiHost';
import { SETTINGS_CLOSED } from '../../src/game/flow/settingsView';
import { t } from '../../src/game/text';
import { loadBalance } from '../support/balance';

it('P3b3-R7 / D4-P4-R2 a double Back tap on the overlay emits settings-closed and calls back once', () => {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const hooks: LoopHooks = {
    sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn(),
  };
  const host = createUiHost(root, hooks);
  const session = createSession({ balance: loadBalance(), store: memoryStore(), newSeed: () => 1, today: () => 20_000, now: () => 0 });
  const emit = vi.fn(), closed = vi.fn();
  const bridge = createUiBridge({
    host, root, session,
    synth: { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() },
    t,
    port: { prepareRun: d => d(), startScene: vi.fn(), emit },
    screens: { settings: settingsScreen },
  });

  bridge.openSettingsOverlay(closed);

  const backBtn = root.querySelector<HTMLButtonElement>('[data-qa="settings-back"]')!;
  backBtn.click();
  backBtn.click();
  expect(emit.mock.calls.filter(c => c[0] === SETTINGS_CLOSED)).toHaveLength(1);
  expect(closed).toHaveBeenCalledTimes(1);

  host.dispose();
  root.remove();
});

