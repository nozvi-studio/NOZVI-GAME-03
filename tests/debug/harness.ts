// The debug build as main.ts starts it, over the real DOM host and Marble screen; `phaser` must be mocked by the test.
import { vi } from 'vitest';
import type { UiBridge, LoopHooks } from '../../src/game/dom/uiBridge';
import { startDebug } from '../../src/debug';
import type { KeyValueStore } from '../../src/meta';
import { marbleScreen } from '../../src/game/dom/screens/marbleScreen';
import { createUiHost } from '../../src/game/dom/uiHost';
import { t } from '../../src/game/text';
import { playerStore } from '../support/playerStore';
import { createSession, type ShotSource } from '../../src/session';
import { FakeClock } from '../game/dom/fakeClock';
import { loadBalance } from '../support/balance';

export const q = (r: HTMLElement, qa: string) => r.querySelector<HTMLElement>(`[data-qa="${qa}"]`);

export function mountDebug(opts: { search?: string; store?: KeyValueStore } = {}) {
  const root = document.createElement('div');
  root.id = 'ui-root';
  document.body.appendChild(root);
  const balance = loadBalance(), store = opts.store ?? playerStore(), registry = new Map<string, unknown>();
  const location = { search: opts.search ?? '?debug=1' };
  const active = new Set<string>(), paused = new Set<string>();
  const scene = {
    add: vi.fn(), getScene: () => ({ events: { on: vi.fn() }, flow: { status: 'playing' }, snapshot: () => ({ level: 4 }) }),
    isActive: (k: string) => active.has(k), isPaused: (k: string) => paused.has(k),
    pause: (k: string) => { active.delete(k); paused.add(k); }, resume: (k: string) => { paused.delete(k); active.add(k); },
  };
  const game = {
    registry: { get: (k: string) => registry.get(k), set: (k: string, v: unknown) => { registry.set(k, v); } }, scene,
  } as unknown as import('phaser').Game;
  const build = startDebug({ store, balance, win: { location } as unknown as Window });
  build.preBoot(game);
  const session = createSession({ balance, store, newSeed: () => 7, today: () => 20_000, now: () => 0, shots: registry.get('shotSource') as ShotSource });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const play = vi.fn(), refresh = vi.fn(), refreshNav = vi.fn();
  const bridge: UiBridge = {
    session, balance, synth, t, refresh, refreshNav,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), showResume: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    metaHero: { setSlot: vi.fn(() => true), play, isLive: () => true },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goHome: vi.fn(), goMarble: vi.fn(),
    openSettingsOverlay: vi.fn(), pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(), setNavBusy: vi.fn(),
  };
  registry.set('session', session);
  registry.set('uiBridge', bridge);
  const hooks = {
    sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn(),
  } as unknown as LoopHooks;
  const host = createUiHost(root, hooks);
  build.postBoot(game, root);
  const clock = new FakeClock();
  const mountMarble = () => host.mount({ id: 'marble', kind: 'screen', render: el => marbleScreen(el, { bridge, clock }) });
  const click = (qa: string): void => {
    const node = q(root, qa);
    if (!node) throw new Error(`no ${qa}`);
    node.click();
  };
  return {
    root, session, store, clock, balance, registry, location, active, paused, play, refresh, host, click, mountMarble,
    openPanel: () => click('debug-bubble'), closePanel: () => click('debug-close'),
  };
}
