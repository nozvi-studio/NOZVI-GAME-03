// Test-only: a happy-dom page with a real session and bridge, pictures and animation frames that the test drives.
import { vi } from 'vitest';
import { defaultSave, memoryStore, save, SAVE_KEY, type KeyValueStore, type OnboardingStep, type SaveDataV2 } from '../../../../src/meta';
import { createSession } from '../../../../src/session';
import { createUiBridge } from '../../../../src/game/dom/bridge';
import { homeScreen } from '../../../../src/game/dom/screens/homeScreen';
import type { LoopHooks, MetaHeroPort, PhaserPort } from '../../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../../src/game/dom/uiHost';
import { t } from '../../../../src/game/text';
import { loadBalance } from '../../../support/balance';
import { FakeClock } from '../fakeClock';

export const BALANCE = loadBalance();
const M = BALANCE.ui.marble;

export class FakeImage {
  static made: FakeImage[] = [];
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  src = '';
  constructor() { FakeImage.made.push(this); }
  static loadAll(): void { for (const image of [...FakeImage.made]) image.onload?.(); }
}

/** Animation frames that run only when the test says so. */
export function fakeFrames() {
  let next = 1, now = 0;
  const waiting = new Map<number, (at: number) => void>();
  return {
    raf: (frame: (at: number) => void): number => { waiting.set(next, frame); return next++; },
    caf: (id: number): void => { waiting.delete(id); },
    get pending() { return waiting.size; },
    /** One frame, `ms` after the one before. */
    step(ms = 16): void {
      now += ms;
      const due = [...waiting.values()];
      waiting.clear();
      for (const frame of due) frame(now);
    },
  };
}

export const fakeContext = (): CanvasRenderingContext2D => ({ setTransform: vi.fn(), clearRect: vi.fn() }) as unknown as CanvasRenderingContext2D;
export const stubCanvas = (): void => { vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => fakeContext()) as never); };

const saved = (store: KeyValueStore): SaveDataV2 => JSON.parse(store.get(SAVE_KEY)!).data;
const hooks = (): LoopHooks => ({ sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() });

export function setup(step: OnboardingStep = 'intro', store: KeyValueStore = memoryStore()) {
  if (step !== 'intro') save(store, { ...defaultSave(), onboarding: step });
  const root = document.createElement('div');
  root.id = 'ui-root';
  document.body.appendChild(root);
  const clock = new FakeClock();
  const session = createSession({ balance: BALANCE, store, newSeed: () => 1, today: () => 20_000, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const host = createUiHost(root, hooks());
  const metaHero: MetaHeroPort = { setSlot: vi.fn(() => false), play: vi.fn(), isLive: () => false, setContext: vi.fn() };
  const metaLogo = { setSlot: vi.fn(), tap: vi.fn() };
  const port: PhaserPort = { prepareRun: d => d(), startScene: vi.fn(), metaHero, metaLogo };
  const bridge = createUiBridge({ host, root, session, balance: BALANCE, synth, t, port, screens: { home: homeScreen }, clock });
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const dockShown = () => !q('nav-layer')!.hidden;
  const step_ = () => session.onboarding().step;
  /** Three taps and everything the reveal shows after them. */
  const openEgg = () => {
    clock.advance(M.landEggDelayMs + M.landEggMs);
    for (let i = 0; i < M.eggTaps; i++) {
      q('marble-reveal-egg-btn')!.click();
      clock.advance(M.eggTapShakeMs);
    }
    for (let ms = 0; ms < 8000 && !q('marble-reveal-continue')?.classList.contains('is-in'); ms += 50) clock.advance(50);
  };
  const closeReveal = () => {
    q('marble-reveal')!.click();
    clock.advance(M.closeFadeMs);
  };
  return { root, store, session, clock, bridge, host, synth, metaHero, metaLogo, q, dockShown, step: step_, stored: () => saved(store).onboarding, openEgg, closeReveal };
}
