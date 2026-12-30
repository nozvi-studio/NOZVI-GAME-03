// MEC-011-R15..R21 what the player does to a skin: equip it, buy it, or learn that the coins are short.
import { setActiveSkin, type SkinId } from '../../art/skins';
import type { CharactersView } from '../../flow/charactersView';
import type { UiBridge } from '../uiBridge';
import type { Preview } from './preview';
import type { RevealSlot } from './revealSlot';
import type { Stage } from './stage';

export interface SkinActions {
  /** The action button, on the previewed skin. */
  act(): void;
  /** Double tap / double click: equips an owned skin; a locked or equipped one is left alone. */
  equipOwned(id: SkinId): void;
}

export interface SkinActionsOpts {
  bridge: UiBridge;
  preview: Preview;
  stage: Stage;
  reveal: RevealSlot;
  render(): void;
  /** The button says no. */
  shake(): void;
}

export function createSkinActions({ bridge, preview, stage, reveal, render, shake }: SkinActionsOpts): SkinActions {
  const { session, synth } = bridge;
  const equip = (id: string): void => {
    if (!session.equipSkin(id)) return;
    setActiveSkin(id as SkinId);
    synth.play('uiTap');
    render();
  };
  const buy = (v: CharactersView): void => {
    const bought = v.action.pack ? session.buyPack(v.preview) : session.buySkin(v.preview);
    if (!bought.ok) return;
    if (bought.gain && !bought.gain.unlocked) { // ECO-R12 one pack more, the skin is not complete yet
      synth.play('uiTap');
      render();
      return;
    }
    // ECO-R28 a skin, whole or completed by its last pack: it is equipped already
    setActiveSkin(v.preview as SkinId);
    stage.celebrate();
    render();
    reveal.play(v.preview as SkinId, v.rarity); // META3-R41 after the buy is saved and rendered
  };
  return {
    act: () => {
      const v = preview.view();
      if (v.action.kind === 'buy') buy(v);
      else if (v.action.kind === 'equip') equip(v.preview);
      else if (v.action.kind === 'need') {
        synth.play('nope');
        shake();
        stage.deny();
      } // META3-R8 the equipped badge is not a button
    },
    equipOwned: id => { // META3-R37 the same path as the EQUIP button, no purchase
      const v = preview.view(id);
      if (!v.locked && v.action.kind === 'equip') equip(id);
    },
  };
}
