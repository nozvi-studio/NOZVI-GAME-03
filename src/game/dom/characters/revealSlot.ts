// META3-R41 the shared skin reveal over this screen: what is inert under it, and the way back.
import type { SkinId } from '../../art/skins';
import type { SkinRarity } from '../../../meta';
import { isReducedMotion } from '../animate';
import type { MotionClock } from '../clock';
import { openSkinReveal, type RevealHandle } from '../reveal/skinReveal';
import type { UiBridge } from '../uiBridge';
import type { Stage } from './stage';

export interface RevealSlot {
  readonly isOpen: boolean;
  /** For a skin that was just bought, saved and rendered; an owned skin never comes here. */
  play(skinId: SkinId, rarity: SkinRarity): void;
  dispose(): void;
}

export interface RevealSlotOpts {
  bridge: UiBridge;
  timers: MotionClock;
  screen: HTMLElement;
  /** Everything of the screen that must not be used under the reveal. */
  covered(): readonly HTMLElement[];
  stage: Stage;
  onClosed(): void;
}

export function createRevealSlot({ bridge, timers, screen, covered, stage, onClosed }: RevealSlotOpts): RevealSlot {
  let reveal: RevealHandle | null = null;
  const setRevealing = (on: boolean): void => {
    for (const n of covered()) n.inert = on;
    bridge.setNavBusy?.(on); // the dock and its pills hide under the reveal
  };
  const close = (): void => {
    reveal = null;
    setRevealing(false);
  };
  const play = (skinId: SkinId, rarity: SkinRarity): void => {
    const { synth, t, balance } = bridge;
    const m = balance?.ui.marble;
    if (!m) return;
    setRevealing(true);
    reveal = openSkinReveal({
      host: screen, skinId, rarity, reduced: isReducedMotion(screen), clock: timers, t,
      haloSpinMs: m.haloSpinMs, boomMs: m.boomMs, eggTapShakeMs: m.eggTapShakeMs, eggTaps: m.eggTaps, fx: m,
      tune: balance.ui.skinReveal,
      onCue: cue => synth.play(cue),
      onSound: (cue, id) => synth.play(cue, cue === 'skinGet' ? rarity : id), // META3-R46 / R52, SKV-R4 one sting per tier
      onShake: on => { // SKV-R15
        if (on) synth.play('skinShake');
        else synth.stop?.('skinShake');
      },
      live: bridge.metaHero && { port: bridge.metaHero, restore: () => stage.restoreSlot() }, // META3-R48 the stage slot comes back
      onClose: () => {
        close();
        onClosed();
      },
    });
  };
  return {
    get isOpen() { return reveal !== null; },
    play,
    dispose: () => {
      if (!reveal) return;
      reveal.dispose();
      close();
    },
  };
}
