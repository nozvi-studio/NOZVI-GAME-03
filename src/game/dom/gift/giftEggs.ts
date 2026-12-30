// ECO-R17 opens the waiting eggs of the daily gift on Home, one after the other, with the reveal of the marble machine. Each egg is
// saved before it is shown: closing the app in the middle loses no prize and leaves the other eggs unopened. No Phaser.
import type { SkinId } from '../../art/skins';
import { isReducedMotion } from '../animate';
import type { MotionClock } from '../clock';
import { openEggReveal } from '../reveal/eggReveal';
import type { Point, RevealHandle } from '../reveal/skinReveal';
import type { UiBridge } from '../uiBridge';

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

export function createGiftEggs({ bridge, clock, screen, stage, onDone }: GiftEggsOpts): GiftEggs {
  const { session, balance } = bridge;
  let handle: RevealHandle | null = null;
  const closed = (index: number, total: number): void => {
    handle = null;
    if (index < total && show(index + 1, total, null)) return;
    onDone();
  };
  function show(index: number, total: number, from: Point | null): boolean {
    if (!balance) return false;
    const opened = session.openGiftEgg();
    if (!opened.ok) return false;
    stage.cover();
    handle = openEggReveal({
      bridge, host: screen, egg: opened.egg, clock, reduced: isReducedMotion(screen),
      ...(from && { origin: () => from }),
      place: { index, total }, tapsDone: index > 1 ? balance.ui.marble.eggTaps - 1 : 0, more: index < total, // MM-R76
      restoreRig: () => stage.restore(),
      onEquipped: skin => stage.setSkin(skin),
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
    },
  };
}
