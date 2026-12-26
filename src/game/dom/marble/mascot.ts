// MM-R5 the equipped mascot: its slot, the portrait and the live rig drawn on the canvas under the DOM.
import { isSkinId, type SkinId } from '../../art/skins';
import type { MascotReaction } from '../../flow/marbleView';
import type { MotionClock } from '../clock';
import { createHeroStage } from '../heroStage';
import { el } from '../screens/screenParts';
import type { StageRect } from '../stageSync';
import type { MetaHeroPort } from '../uiBridge';

export const skinOf = (equipped: string): SkinId => (isSkinId(equipped) ? equipped : 'snake');

// NAV-R5 no mascot on the Shop dock tab: a zero rect tells MetaBgScene not to draw the live rig
// (visibility:hidden alone keeps the slot's rect).
const NO_RECT: StageRect = { left: 0, top: 0, width: 0, height: 0 };

export interface Mascot {
  readonly el: HTMLElement;
  /** Binds the live rig to the slot (the portrait is the fallback when the rig is not live). */
  bind(skin: SkinId): void;
  setPortrait(skin: SkinId): void;
  react(kind: MascotReaction): void;
  destroy(): void;
}

export interface MascotOpts {
  screen: HTMLElement;
  skin: SkinId;
  clock: MotionClock;
  port: MetaHeroPort | undefined;
}

export function createMascot({ screen, skin, clock, port }: MascotOpts): Mascot {
  const slot = el('div', 'mm-layer mm-mascot', { 'data-qa': 'marble-mascot-slot' });
  const hero = createHeroStage(slot, { skin, interactive: false, clock });
  // META3-R42 no mascot during a reveal either (it replaces the MM-R63 / MM-R65 reveal mascot).
  const readRect = (): StageRect =>
    (screen.closest('.d4-nav-screen') || screen.classList.contains('is-revealing') ? NO_RECT : slot.getBoundingClientRect());
  return {
    el: slot,
    bind: next => { port?.setSlot({ skin: next, readRect }); },
    setPortrait: next => hero.setSkin(next),
    // MM-R5 the live rig (or the portrait fallback) plays the existing clips (denied = head shake).
    react: kind => {
      hero.react(kind);
      port?.play(kind);
    },
    destroy: () => {
      hero.destroy();
      port?.setContext?.('menu');
      port?.setSlot(null);
    },
  };
}
