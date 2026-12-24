// The real Marble screen in the real DOM host with the debug build's tools laid over it, as main.ts wires them.
import { vi } from 'vitest';
import { createShotDial } from '../../src/debug/shots';
import { attachMarbleTools } from '../../src/debug/marble';
import { marbleScreen } from '../../src/game/dom/screens/marbleScreen';
import type { LoopHooks, UiBridge } from '../../src/game/dom/uiBridge';
import { createUiHost } from '../../src/game/dom/uiHost';
import { t } from '../../src/game/text';
import { memoryStore } from '../../src/meta';
import { createSession } from '../../src/session';
import { FakeClock } from '../game/dom/fakeClock';
import { loadBalance } from '../support/balance';

export const q = (r: HTMLElement, qa: string) => r.querySelector<HTMLElement>(`[data-qa="${qa}"]`);

export function mountMarble(opts: { tools?: boolean } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const store = memoryStore();
  const dial = createShotDial();
  const session = createSession({ balance, store, newSeed: () => 7, now: () => 0, shots: dial.source });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const setNavBusy = vi.fn();
  const play = vi.fn();
  const bridge: UiBridge = {
    session, balance, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    metaHero: { setSlot: vi.fn(() => true), play, isLive: () => true },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goHome: vi.fn(), goMarble: vi.fn(),
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(), pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(), setNavBusy,
  };
  const hooks = { sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() } as unknown as LoopHooks;
  const host = createUiHost(root, hooks, { reduceMotion: () => false });
  const offTools = opts.tools === false ? () => {}
    : attachMarbleTools({ root, store, balance, session: () => session, bridge: () => bridge, dial, newSeed: () => 3 });
  const clock = new FakeClock();
  const token = host.mount({ id: 'marble', kind: 'screen', render: el => marbleScreen(el, { bridge, clock }) });
  const dispose = (): void => { host.dispose(); offTools(); };
  return { root, session, store, clock, balance, dial, synth, play, setNavBusy, host, token, dispose };
}
