// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { createUiBridge } from '../../../src/game/dom/bridge';
import type { LoopHooks, PhaserPort, ScreenCtx, ScreenId } from '../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../src/game/dom/uiHost';
import { marbleScreen } from '../../../src/game/dom/screens/marbleScreen';
import * as marbleSim from '../../../src/game/marble/marbleSim';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';
import { grantMarbles } from '../../support/grantCoins';
import { coinPocket, skinEgg, type ShotGives } from '../../support/shots';

vi.mock('../../../src/game/marble/marbleSim', async importOriginal => ({ ...(await importOriginal<typeof import('../../../src/game/marble/marbleSim')>()) }));

const hooks = (): LoopHooks => ({ sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() });

function setup() {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const host = createUiHost(root, hooks());
  const balance = loadBalance();
  const store = memoryStore();
  const session = createSession({ balance, store, newSeed: () => 7, today: () => 20_000, now: () => 0 });
  grantMarbles(session, store);
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const port: PhaserPort = { prepareRun: d => d(), startScene: vi.fn() };
  const clock = new FakeClock();
  const screens = Object.fromEntries((['home', 'characters', 'loadout', 'results', 'settings'] as ScreenId[]).map(id => [id, (el: HTMLElement) => { el.innerHTML = id; }]));
  const bridge = createUiBridge({
    host, root, session, balance, synth, t, port, clock,
    screens: { ...screens, marble: (el: HTMLElement, ctx: ScreenCtx) => marbleScreen(el, ctx) } as never,
  });
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)!;
  return { bridge, clock, q, session };
}

describe('NAV-R10 real bridge + real Marble screen', () => {
  const forceCoins = (session: ReturnType<typeof setup>['session']) => {
    const real = session.shoot.bind(session);
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => { const r = real(); return r.ok ? { ...r, ...coinPocket(10) } as typeof r : r; });
  };

  it('NAV-R10 the dock hides at PUSH, before the landing, and returns after a coin result', () => {
    const { bridge, clock, q, session } = setup();
    forceCoins(session);
    bridge.open('marble');
    expect(q('nav-layer').hidden).toBe(false);
    q('marble-push').click();
    expect(q('nav-layer').hidden).toBe(true);
    clock.advance(100);
    expect(q('nav-layer').hidden).toBe(true);
    clock.advance(20000);
    expect(document.querySelector('[data-qa="marble-reveal"]')).toBeNull();
    expect(q('nav-layer').hidden).toBe(false);
  });

  it('NAV-R10 closing the Marble screen mid-flight leaves no stale busy for the next screen', () => {
    const { bridge, q } = setup();
    const tok = bridge.open('marble');
    q('marble-push').click();
    expect(q('nav-layer').hidden).toBe(true);
    bridge.close(tok);
    bridge.open('marble');
    expect(q('nav-layer').hidden).toBe(false);
  });

  const forceReward = (session: ReturnType<typeof setup>['session'], gives: ShotGives) => {
    const real = session.shoot.bind(session);
    vi.spyOn(session, 'shoot').mockImplementationOnce(() => { const r = real(); return r.ok ? { ...r, ...gives } as typeof r : r; });
  };

  it('NAV-R10 MM-R20 a shot without flight: the dock still hides from PUSH until the landing light ends', () => {
    vi.spyOn(marbleSim, 'simulateShot').mockReturnValue({ ok: false, tries: 1, landedSlot: null, frames: [], hits: [] });
    const { bridge, clock, q, session } = setup();
    forceReward(session, coinPocket(10));
    bridge.open('marble');
    q('marble-push').click();
    vi.mocked(marbleSim.simulateShot).mockRestore();
    expect(q('nav-layer').hidden).toBe(true);
    clock.advance(100);
    expect(q('nav-layer').hidden).toBe(true);
    clock.advance(loadBalance().ui.marble.landingLightMs);
    expect(q('nav-layer').hidden).toBe(false);
  });

  it('NAV-R10 a Mystery reveal keeps the dock hidden until it is dismissed, then it returns', () => {
    const { bridge, clock, q, session } = setup();
    forceReward(session, skinEgg());
    bridge.open('marble');
    q('marble-push').click();
    const b = loadBalance().ui.marble;
    clock.advance(20000); // the flight, the landing light and the draw of the colour
    expect(document.querySelector('[data-qa="marble-reveal"]')).not.toBeNull();
    expect(q('nav-layer').hidden).toBe(true);
    clock.advance(b.landEggDelayMs + b.landEggMs);
    for (let i = 0; i < b.eggTaps; i++) { document.querySelector<HTMLElement>('[data-qa="marble-reveal-egg-btn"]')?.click(); clock.advance(b.eggTapShakeMs); }
    clock.advance(b.preBoomMs + loadBalance().ui.skinReveal.boomPauseMs + loadBalance().ui.skinReveal.namePauseMs + loadBalance().ui.skinReveal.buttonPauseMs);
    document.querySelector<HTMLElement>('[data-qa="marble-reveal"]')?.click();
    clock.advance(b.closeFadeMs);
    expect(document.querySelector('[data-qa="marble-reveal"]')).toBeNull();
    expect(q('nav-layer').hidden).toBe(false);
  });
});
