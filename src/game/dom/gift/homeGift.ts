// ECO-R17, R18, R31 the daily gift on Home: the icon, its card and the eggs. Nothing opens by itself. Pure: no Phaser.
import { giftShown } from '../../../meta';
import type { MotionClock } from '../clock';
import { centreIn } from '../reveal/revealLayout';
import type { UiBridge } from '../uiBridge';
import { buildGiftCard } from './giftCard';
import { createGiftEggs, type GiftStage } from './giftEggs';
import { createGiftIcon } from './giftIcon';

export interface HomeGiftOpts {
  bridge: UiBridge;
  clock: MotionClock;
  screen: HTMLElement;
  /** The part of Home that holds the icon. */
  place: HTMLElement;
  /** Not to be used while the card or an egg is up. */
  behind: readonly HTMLElement[];
  stage: GiftStage;
  /** What PLAY of Home does. */
  play(): void;
}

export interface HomeGift {
  /** The card or an egg holds the screen. */
  readonly isOpen: boolean;
  /** Shows the card. */
  open(): void;
  /** Safe to call twice. */
  dispose(): void;
}

export function createHomeGift({ bridge, clock, screen, place, behind, stage, play }: HomeGiftOpts): HomeGift {
  const { session, synth, t } = bridge;
  let card: HTMLElement | null = null;
  const icon = createGiftIcon(t, () => {
    if (isOpen()) return;
    synth.play('uiTap');
    open();
  });
  const eggs = createGiftEggs({ bridge, clock, screen, stage, onDone: settle });
  const isOpen = (): boolean => card !== null || eggs.isOpen;
  const removeCard = (): void => {
    card?.remove();
    card = null;
  };
  const hold = (on: boolean): void => {
    for (const node of behind) node.inert = on;
    bridge.setNavBusy?.(on); // NAV-R10 the dock and its pills hide; ECO-R20 a changed date waits
  };
  // the model is read again: the date may have changed, or an egg is gone
  function settle(): void {
    hold(false);
    icon.update(session.giftModel());
    icon.el.focus();
  }
  function close(tapped: boolean): void {
    if (card === null) return;
    if (tapped) synth.play('uiTap');
    removeCard();
    settle();
  }
  function openEgg(egg: HTMLElement): void {
    if (card === null) return; // a double tap opens one egg
    const from = centreIn(screen, egg);
    removeCard();
    synth.play('uiTap');
    if (!eggs.open(from)) settle();
  }
  function open(): void {
    if (isOpen()) return;
    const m = session.giftModel();
    icon.update(m);
    const { overlay, first } = buildGiftCard(m, t, {
      close, openEgg,
      play: () => {
        synth.play('uiGo'); // AUD-R19 as the PLAY of the dock
        play(); // the card stays until the run covers it
      },
    });
    card = overlay;
    screen.appendChild(overlay);
    hold(true);
    first.focus();
  }
  icon.update(session.giftModel());
  if (giftShown(session.onboarding().step)) place.appendChild(icon.el); // ONB-R21
  return {
    get isOpen() { return isOpen(); },
    open,
    dispose() {
      removeCard();
      eggs.dispose();
      icon.el.remove();
    },
  };
}
