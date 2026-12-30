// Harness of marbleMultiShot.test.ts: the real Marble screen over a real session, with the rewards scripted shot by shot.
import { vi } from 'vitest';
import { marbleScreen } from '../../../src/game/dom/screens/marbleScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { coinsOf, type OkShot } from '../../../src/game/flow/marbleView';
import { playerStore } from '../../support/playerStore';
import { createSession } from '../../../src/session';
import { coinEgg, coinPocket, skinEgg, type ShotGives } from '../../support/shots';
import { loadBalance } from '../../support/balance';
import { grantMarbles } from '../../support/grantCoins';
import { FakeClock } from './fakeClock';

type Balance = ReturnType<typeof loadBalance>;
export type Reward = { slot: number } & ShotGives;
/** A marble in a coin pocket, and marbles in the egg pocket. */
export const coins = (amount: number, slot = amount === 25 ? 1 : 0): Reward => ({ slot, ...coinPocket(amount) });
export const skin = (skinId?: string): Reward => ({ slot: 2, ...skinEgg(skinId) });
export const coinsInEgg = (amount = 25): Reward => ({ slot: 2, ...coinEgg(amount) });

export const fakeShot = (slot: number, ok = true, frames = 10) => ({
  ok, tries: 1, landedSlot: ok ? slot : null,
  frames: Array.from({ length: frames }, (_, i) => ({ x: 725 - i * 10, y: 355 + i * (810 / (frames - 1)) })),
  hits: [] as { frame: number; kind: 'bumper' | 'peg'; id: number }[],
});
export const bumperShot = (slot: number) => ({ ...fakeShot(slot), hits: [{ frame: 2, kind: 'bumper' as const, id: 0 }] });

const cleanups: (() => void)[] = [];
export function cleanUp(): void {
  for (const c of cleanups.splice(0)) c();
  document.body.replaceChildren();
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  vi.restoreAllMocks();
}

export const ptr = (el: HTMLElement, type: string): void => {
  el.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, cancelable: true }));
};
export const visibility = (value: 'hidden' | 'visible'): void => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value });
  document.dispatchEvent(new Event('visibilitychange'));
};

export interface MountOpts {
  /** Rewards in shot order; a shot beyond the list keeps the real roll. */
  script?: Reward[];
  cfg?: Partial<Balance['ui']['marble']>;
  reduced?: boolean;
  /** Marbles left on the save. */
  leave?: number;
}

export function mount(opts: MountOpts = {}) {
  const root = document.createElement('div');
  if (opts.reduced) root.classList.add('reduced-motion');
  document.body.appendChild(root);
  const balance = loadBalance();
  Object.assign(balance.ui.marble, opts.cfg);
  const store = playerStore({ ownedSkins: ['snake', 'tuxedo'] });
  const session = createSession({ balance, store, newSeed: () => 7, today: () => 20_000, now: () => 0 });
  grantMarbles(session, store);
  if (opts.leave !== undefined) while (session.marbleModel().marbles > opts.leave) session.shoot();
  const script = opts.script ?? [];
  const realModel = session.marbleModel.bind(session);
  const realShoot = session.shoot.bind(session);
  // The scripted rewards are what the session "paid": its coin total moves by them and not by the real roll.
  const startCoins = realModel().coins;
  let paid = 0;
  let shots = 0;
  if (opts.script) vi.spyOn(session, 'marbleModel').mockImplementation(() => ({ ...realModel(), coins: startCoins + paid }));
  const shoot = vi.spyOn(session, 'shoot').mockImplementation(() => {
    const r = realShoot();
    const forced = script[shots];
    shots++;
    if (!r.ok) return r;
    const out = forced ? { ...r, ...forced } as typeof r : r;
    paid += coinsOf(out as OkShot);
    return out;
  });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const play = vi.fn();
  const setNavBusy = vi.fn();
  const bridge: UiBridge = {
    session, balance, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    metaHero: { setSlot: vi.fn(() => true), play, isLive: () => true, load: vi.fn(), setContext: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goHome: vi.fn(), goMarble: vi.fn(),
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(), pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
    setNavBusy,
  };
  const clock = new FakeClock();
  const screenCleanup = marbleScreen(root, { bridge, clock }) || (() => {});
  cleanups.push(screenCleanup);
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const all = (qa: string) => [...root.querySelectorAll<HTMLElement>(`[data-qa="${qa}"]`)];
  const push = q('marble-push')!;
  /** Marbles in the air: a landed one sinks into its pocket (MM-R87). */
  const flying = (): number => all('marble-ball').filter(b => !b.hidden && !b.classList.contains('is-sinking')).length;
  const m = balance.ui.marble;
  const text = (qa: string): string => q(qa)?.textContent ?? '';
  /** ECO-R21 until the draw of the last hit is over and the first egg opens; without an egg only the lead passes. */
  const eggOpens = (): void => {
    clock.advance(m.eggLeadMs);
    for (let i = 0; i < 400 && (q('marble-egg-fx') ?? q('marble-egg-row') ?? q('marble-pocket-mark')) && !q('marble-reveal'); i++) clock.advance(16);
  };
  return {
    root, session, balance, cfg: m, clock, synth, play, shoot, setNavBusy, q, all, push, text, flying, cleanup: screenCleanup,
    marbles: () => realModel().marbles,
    shownCoins: () => Number(q('marble-coins')?.querySelector('.d4-num')?.textContent),
    tap: () => push.click(),
    hold: () => { ptr(push, 'pointerdown'); clock.advance(m.holdMs); },
    release: () => ptr(push, 'pointerup'),
    /** Until no marble runs and, after that, long enough for every egg beat. */
    settle: () => {
      for (let i = 0; i < 400 && flying() > 0; i++) clock.advance(16);
      eggOpens();
    },
    lit: () => [0, 1, 2, 3, 4].filter(i => q(`marble-pocket-${i}`)!.classList.contains('is-lit')),
    pluses: () => all('marble-plus').filter(p => !p.hidden).map(p => p.textContent ?? ''),
    sounds: (name: string) => synth.play.mock.calls.filter(c => c[0] === name).length,
    eggOpens,
    /** MM-R55 / MM-R59 taps the open egg through to the shown skin. */
    openEgg: () => {
      clock.advance(m.landEggDelayMs + m.landEggMs);
      for (let i = 0; i < m.eggTaps && q('marble-reveal-egg-btn'); i++) {
        q('marble-reveal-egg-btn')!.click();
        clock.advance(m.eggTapShakeMs);
      }
      const r = balance.ui.skinReveal;
      clock.advance(m.rarePreBoomMs + m.hitStopMs + r.boomPauseMs + r.namePauseMs + r.buttonPauseMs);
    },
    /** Taps until this egg is over; shards count to the end first, and a completed skin comes after them (ECO-R23). */
    closeReveal: () => {
      for (let i = 0; i < 8 && q('marble-reveal') && !q('marble-reveal-egg-btn'); i++) {
        q('marble-reveal')!.click();
        clock.advance(m.closeFadeMs);
      }
    },
  };
}

export type Mounted = ReturnType<typeof mount>;

/** Opens every egg in turn and says what each one was. */
export function eggNames(m: Mounted): string[] {
  const names: string[] = [];
  for (let i = 0; i < 6 && m.q('marble-reveal'); i++) {
    m.openEgg();
    const name = m.text('marble-reveal-name');
    const closesItself = m.q('marble-reveal-plus') !== null;
    names.push(closesItself ? 'coins' : name);
    if (closesItself) m.clock.advance(m.balance.ui.marble.prizeAutoCloseMs + m.balance.ui.marble.prizeFadeMs);
    else m.closeReveal();
  }
  return names;
}
