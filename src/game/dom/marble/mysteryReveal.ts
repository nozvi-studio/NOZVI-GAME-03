// MM-R40 / MM-R41 the Mystery result of a landed shot as a modal over the screen; the coins of a duplicate wait for it.
import { isSkinId, setActiveSkin } from '../../art/skins';
import { duplicateShowcase } from '../../flow/marbleView';
import type { MotionClock } from '../clock';
import { openReveal, type RevealCard, type RevealHandle } from '../reveal/skinReveal';
import type { coinPill } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import { skinOf, type Mascot } from './mascot';
import type { MarbleCfg } from './marbleDom';
import type { OkShot } from './shotPlayer';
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

type CoinHooks = Pick<Parameters<typeof openReveal>[0], 'origin' | 'coinTarget' | 'hudBottom' | 'onCoins' | 'onCoinsArriving'>;

const shownCount = (pill: HTMLElement, fallback: number): number => Number(pill.querySelector('.d4-num')?.textContent ?? fallback);

// Where the reveal starts and ends on the screen, and the coin counter it fills.
function screenHooks(o: MysteryRevealOpts, shot: OkShot, card: RevealCard): CoinHooks {
  const { screen, pockets, coins, clock } = o, { synth } = o.bridge;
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
      const amount = card.kind === 'duplicate' ? card.amount : 0;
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

function cardFor(shot: OkShot, balance: NonNullable<UiBridge['balance']>): RevealCard | null {
  const r = shot.reward;
  if (r.kind === 'coins') return null;
  const shown = r.kind === 'skin' ? r.skinId : duplicateShowcase(shot.state.ownedSkins, r.rarity, balance.skins, shot.seed);
  const skinId = shown && isSkinId(shown) ? shown : null;
  return r.kind === 'skin' && skinId ? { kind: 'skin', skinId, rarity: r.rarity }
    : { kind: 'duplicate', skinId, rarity: r.rarity, amount: r.kind === 'duplicate' ? r.amount : 0 };
}

export function createMysteryReveal(o: MysteryRevealOpts): MysteryReveal {
  const { bridge, cfg, clock, screen, behind, coins, mascot } = o;
  const { session, synth, t } = bridge;
  const balance = bridge.balance!;
  let handle: RevealHandle | null = null;
  const closed = (onClosed: () => void): void => {
    bridge.metaHero?.setContext?.('menu');
    handle = null;
    for (const node of behind) node.inert = false;
    screen.classList.remove('is-revealing');
    coins.el.classList.remove('is-pulse');
    onClosed();
  };
  const equip = (card: RevealCard): void => {
    if (card.kind !== 'skin' || !session.equipSkin(card.skinId)) return;
    setActiveSkin(card.skinId);
    mascot.setPortrait(card.skinId); // META3-R48 the live slot follows on close (the reveal holds it until then)
    synth.play('uiTap');
  };
  const open = (shot: OkShot, place: EggPlace, onClosed: () => void): void => {
    const card = cardFor(shot, balance);
    if (!card) return;
    for (const node of behind) node.inert = true;
    screen.classList.add('is-revealing'); // MM-R62 the coin counter stays readable above the reveal scrim
    const hooks = screenHooks(o, shot, card);
    bridge.metaHero?.setContext?.('reveal'); // SKA-R2 / SKA-R14 poke and denied ignored; no rig swap mid-reveal
    handle = openReveal({
      host: screen, card, reduced: o.reduced(), clock, t, splitMs: cfg.revealSplitMs, haloSpinMs: cfg.haloSpinMs,
      eggTapShakeMs: cfg.eggTapShakeMs, boomMs: cfg.boomMs, eggIdleBobMs: cfg.eggIdleBobMs, eggTaps: cfg.eggTaps,
      fx: cfg, tune: balance.ui.skinReveal, ...hooks,
      // MM-R76 the first egg takes all its taps, each further one the last tap only
      place, tapsDone: place.index > 1 ? cfg.eggTaps - 1 : 0, more: place.index < place.total,
      onCue: cue => synth.play(cue),
      onSound: (cue, id) => synth.play(cue, cue === 'skinGet' ? card.rarity : id), // META3-R46 / R52, SKV-R4 one sting per tier
      live: bridge.metaHero && { port: bridge.metaHero, restore: () => mascot.bind(skinOf(session.marbleModel().equipped)) }, // META3-R48
      onPop: () => {}, // the boom is enough: a new skin has its sting, a duplicate the sound of its coins (AUD-R16)
      onEquip: () => equip(card),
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
