// MM-R40 / MM-R41 the egg of a landed shot as a modal over the screen; its coins wait for it.
import type { OkShot } from '../../flow/marbleView';
import type { MotionClock } from '../clock';
import { openEggReveal, type EggRevealOpts } from '../reveal/eggReveal';
import type { RevealHandle } from '../reveal/skinReveal';
import type { coinPill } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import { skinOf, type Mascot } from './mascot';
import type { MarbleCfg } from './marbleDom';
import { WAITING_EGG } from './waitingEgg';

/** MM-R76 which egg of the waiting ones this is, from 1. */
export interface EggPlace { index: number; total: number }

export interface MysteryReveal {
  readonly isOpen: boolean;
  /** `onClosed` runs once the reveal is gone: the result is told then, so a screen reader does not spoil it. */
  open(shot: OkShot, place: EggPlace, onClosed: () => void): void;
  snapOpen(): void;
  dispose(): void;
}

export interface MysteryRevealOpts {
  bridge: UiBridge;
  cfg: MarbleCfg;
  clock: MotionClock;
  screen: HTMLElement;
  /** Inert while the reveal is up. */
  behind: readonly HTMLElement[];
  pockets: readonly HTMLElement[];
  coins: ReturnType<typeof coinPill>;
  mascot: Mascot;
  reduced(): boolean;
  /** MM-R74 the coins the counter may show now: an unopened egg's coins are not in it. */
  shownCoins(): number;
}

type CoinHooks = Pick<EggRevealOpts, 'origin' | 'originWidthPx' | 'coinTarget' | 'hudBottom' | 'onCoins' | 'onCoinsArriving'>;

type EggShot = Extract<OkShot, { pocket: 'egg' }>;

const shownCount = (pill: HTMLElement, fallback: number): number => Number(pill.querySelector('.d4-num')?.textContent ?? fallback);

// Where the reveal starts and ends on the screen, and the coin counter it fills.
function screenHooks(o: MysteryRevealOpts, shot: EggShot): CoinHooks {
  const { screen, pockets, coins, clock } = o, { synth } = o.bridge, { prize } = shot.egg;
  // MM-R64 the counter holds its old value until the coins land (MM-R41 / MM-R43); MM-R76 it counts up egg by egg
  const held = o.shownCoins();
  let heard = false; // AUD-R16 the coins have their sound
  // the UI host scales the stage: on-screen px -> layout px
  const scale = (): number => (screen.offsetWidth > 0 ? screen.getBoundingClientRect().width / screen.offsetWidth : 1);
  // a point in screen pixels (the reveal covers the screen); null without layout
  const centre = (n: HTMLElement): { x: number; y: number } | null => {
    const r = n.getBoundingClientRect(), b = screen.getBoundingClientRect(), k = scale();
    return r.width > 0 ? { x: (r.left - b.left + r.width / 2) / k, y: (r.top - b.top + r.height / 2) / k } : null;
  };
  return {
    origin: () => { // MM-R62 the waiting egg itself flies up
      const p = pockets[shot.slot], at = p ? centre(p) : null;
      return at && { x: at.x, y: at.y - WAITING_EGG.rise };
    },
    originWidthPx: WAITING_EGG.width,
    coinTarget: () => centre(coins.el), // MM-R64
    hudBottom: () => {
      const r = coins.el.getBoundingClientRect(), b = screen.getBoundingClientRect();
      return r.height > 0 ? (r.bottom - b.top) / scale() : null;
    },
    onCoinsArriving: () => {
      heard = true;
      synth.play('marbleCoinsIn');
    },
    // MM-R64 per landing the counter ticks up and pulses; the final value snaps.
    onCoins: (fraction, snap) => {
      // the count-up starts from what the counter shows now, never from the previous target
      const shownNow = shownCount(coins.el, held);
      const amount = prize.kind === 'coins' ? prize.amount : 0;
      const target = held + (snap ? amount : Math.round(amount * fraction));
      if (snap) {
        if (!heard && amount > 0) synth.play('marbleWin'); // skipped, or no flight: one coin sound for all of them
        heard = true;
        coins.snap(target);
        return;
      }
      coins.snap(shownNow);
      coins.set(target, clock);
      coins.el.classList.remove('is-pulse');
      void coins.el.offsetWidth; // restarts the pulse animation
      coins.el.classList.add('is-pulse');
    },
  };
}

export function createMysteryReveal(o: MysteryRevealOpts): MysteryReveal {
  const { bridge, cfg, clock, screen, behind, coins, mascot } = o;
  let handle: RevealHandle | null = null;
  const closed = (onClosed: () => void): void => {
    handle = null;
    for (const node of behind) node.inert = false;
    screen.classList.remove('is-revealing');
    coins.el.classList.remove('is-pulse');
    onClosed();
  };
  const open = (shot: OkShot, place: EggPlace, onClosed: () => void): void => {
    if (shot.pocket !== 'egg') return;
    for (const node of behind) node.inert = true;
    screen.classList.add('is-revealing'); // MM-R62 the coin counter stays readable above the reveal scrim
    handle = openEggReveal({
      bridge, host: screen, egg: shot.egg, clock, reduced: o.reduced(), ...screenHooks(o, shot),
      // MM-R76 the first egg takes all its taps, each further one the last tap only
      place, tapsDone: place.index > 1 ? cfg.eggTaps - 1 : 0, more: place.index < place.total,
      restoreRig: () => mascot.bind(skinOf(bridge.session.marbleModel().equipped)), // META3-R48
      onEquipped: id => mascot.setPortrait(id), // META3-R48 the live slot follows on close (the reveal holds it until then)
      onClose: () => closed(onClosed),
    });
  };
  return {
    get isOpen() { return handle !== null; },
    open,
    snapOpen: () => handle?.snapOpen(),
    dispose: () => {
      handle?.dispose();
      handle = null;
      for (const node of behind) node.inert = false;
    },
  };
}
