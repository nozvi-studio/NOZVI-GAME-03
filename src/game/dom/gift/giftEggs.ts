// ECO-R17 opens the waiting eggs of the daily gift on Home, one after the other, with the reveal of the marble machine. Each egg is
// saved before it is shown: closing the app in the middle loses no prize and leaves the other eggs unopened. No Phaser.
import { setActiveSkin, type SkinId } from '../../art/skins';
import { wonSkin } from '../../flow/marbleView';
import type { Session } from '../../../session';
import { isReducedMotion } from '../animate';
import type { MotionClock } from '../clock';
import { centreIn } from '../reveal/revealLayout';
import { openReveal, type Point, type RevealCard, type RevealHandle } from '../reveal/skinReveal';
import { coinPill } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

type OpenedEgg = Extract<ReturnType<Session['openGiftEgg']>, { ok: true }>['egg'];

/** What Home gives away for a reveal and takes back after it. */
export interface GiftStage {
  /** The live logo leaves the canvas: it is drawn above the light of the reveal. */
  cover(): void;
  /** Hero and logo are bound to their places again. */
  restore(): void;
  setSkin(skin: SkinId): void;
}

export interface GiftEggsOpts {
  bridge: UiBridge;
  clock: MotionClock;
  screen: HTMLElement;
  stage: GiftStage;
  onDone(): void;
}

export interface GiftEggs {
  readonly isOpen: boolean;
  /** Opens all eggs that wait; `from`: where the first one flies up. False when there is nothing to show. */
  open(from: Point | null): boolean;
  dispose(): void;
}

// ECO-R8 shards that complete their skin are shown as the skin, as at the machine.
function cardOf({ colour, prize }: OpenedEgg): RevealCard {
  const skinId = wonSkin(prize);
  if (skinId !== null) return { kind: 'skin', skinId, rarity: colour, colour };
  if (prize.kind === 'skin') return { kind: 'skin', skinId: prize.skinId, rarity: colour, colour };
  return { ...prize, colour };
}

export function createGiftEggs({ bridge, clock, screen, stage, onDone }: GiftEggsOpts): GiftEggs {
  const { session, synth, t, balance } = bridge;
  let handle: RevealHandle | null = null;
  let coins: ReturnType<typeof coinPill> | null = null; // Home has no coin counter of its own above a reveal
  const dropCoins = (): void => {
    coins?.cancel();
    coins?.el.remove();
    coins = null;
  };
  const equip = (card: RevealCard): void => {
    if (card.kind !== 'skin' || !session.equipSkin(card.skinId)) return;
    setActiveSkin(card.skinId);
    stage.setSkin(card.skinId);
    synth.play('uiTap');
  };
  const landCoins = (amount: number, before: number, fraction: number, snap: boolean): void => {
    if (!coins) return;
    if (snap) coins.snap(before + amount);
    else coins.set(before + Math.round(amount * fraction), clock);
  };
  const closed = (index: number, total: number): void => {
    handle = null;
    dropCoins();
    if (index < total && show(index + 1, total, null)) return;
    bridge.metaHero?.setContext?.('menu');
    onDone();
  };
  function show(index: number, total: number, from: Point | null): boolean {
    if (!balance) return false;
    const before = session.skinsModel().coins;
    const opened = session.openGiftEgg();
    if (!opened.ok) return false;
    const card = cardOf(opened.egg), cfg = balance.ui.marble;
    const amount = card.kind === 'coins' ? card.amount : 0;
    if (amount > 0) {
      coins = coinPill('gift-coins', before);
      coins.el.classList.add('d4-gift-coins');
      screen.appendChild(coins.el);
    }
    stage.cover();
    bridge.metaHero?.setContext?.('reveal'); // SKA-R2 / SKA-R14
    handle = openReveal({
      host: screen, card, reduced: isReducedMotion(screen), clock, t, splitMs: cfg.revealSplitMs, haloSpinMs: cfg.haloSpinMs,
      eggTapShakeMs: cfg.eggTapShakeMs, boomMs: cfg.boomMs, eggIdleBobMs: cfg.eggIdleBobMs, eggTaps: cfg.eggTaps,
      fx: cfg, tune: balance.ui.skinReveal,
      origin: () => from,
      coinTarget: () => (coins ? centreIn(screen, coins.el) : null),
      place: { index, total }, tapsDone: index > 1 ? cfg.eggTaps - 1 : 0, more: index < total, // MM-R76
      onCue: cue => synth.play(cue),
      onSound: (cue, id) => synth.play(cue, cue === 'skinGet' ? card.colour : id), // SKV-R4 one sting per tier
      live: bridge.metaHero && { port: bridge.metaHero, restore: () => stage.restore() }, // META3-R48
      onPop: () => {},
      onCoinsArriving: () => synth.play('marbleCoinsIn'),
      onCoins: (fraction, snap) => landCoins(amount, before, fraction, snap),
      onEquip: () => equip(card),
      onClose: () => closed(index, total),
    });
    return true;
  }
  return {
    get isOpen() { return handle !== null; },
    open: from => handle === null && show(1, session.giftModel().eggs, from),
    dispose() {
      if (handle) bridge.metaHero?.setContext?.('menu');
      handle?.dispose();
      handle = null;
      dropCoins();
    },
  };
}
