// MEC-011-R15..R21, ECO-R9, R12, R13 what the player does to a skin: equip it, buy it or a pack of its shards, exchange "?" shards, collect
// for it, or learn that something is short.
import { setActiveSkin, type SkinId } from '../../art/skins';
import type { CharactersView } from '../../flow/charactersView';
import type { ShopAnswer } from '../../../session';
import type { MotionClock } from '../clock';
import type { UiBridge } from '../uiBridge';
import type { FooterButton } from './actionFooter';
import type { Preview } from './preview';
import type { RevealSlot } from './revealSlot';
import type { Stage } from './stage';

export interface SkinActions {
  /** The action button, on the previewed skin. */
  act(): void;
  /** ECO-R13 */
  exchange(): void;
  /** ECO-R9 */
  collect(): void;
  /** Double tap / double click: equips an owned skin; a locked or equipped one is left alone. */
  equipOwned(id: SkinId): void;
}

export interface SkinActionsOpts {
  bridge: UiBridge;
  timers: MotionClock;
  preview: Preview;
  stage: Stage;
  reveal: RevealSlot;
  /** What the buttons say. */
  shown(): CharactersView | null;
  render(): void;
  /** The button says no. */
  shake(which: FooterButton): void;
}

export function createSkinActions({ bridge, timers, preview, stage, reveal, shown, render, shake }: SkinActionsOpts): SkinActions {
  const { session, synth } = bridge;
  const guardMs = bridge.balance?.ui.chars.buyGuardMs ?? 0;
  let quietUntil = -Infinity; // ECO-R13 the second half of a double tap, also when it lands on the button that moved there
  const equip = (id: string): void => {
    if (!session.equipSkin(id)) return;
    setActiveSkin(id as SkinId);
    synth.play('uiTap');
    render();
  };
  const deny = (which: FooterButton): void => {
    synth.play('nope');
    shake(which);
    stage.deny();
  };
  const bought = (v: CharactersView, answer: ShopAnswer): void => {
    if (!answer.ok) return;
    quietUntil = timers.now() + guardMs;
    if (answer.gain && !answer.gain.unlocked) { // ECO-R12 one pack more, the skin is not complete yet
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
  /** ECO-R19 the date may have changed since the buttons were drawn: a tap never does what the button does not say. */
  const upToDate = (v: CharactersView): boolean => {
    const { kind, price } = shown()?.action ?? v.action;
    if (kind === v.action.kind && price === v.action.price) return true;
    render();
    return false;
  };
  const isQuiet = (): boolean => timers.now() < quietUntil;
  return {
    act: () => {
      const v = preview.view(), { kind, pack } = v.action;
      if (!upToDate(v)) return;
      if (kind === 'equip') equip(v.preview);
      else if (isQuiet()) return;
      else if (kind === 'buy') bought(v, pack ? session.buyPack(v.preview) : session.buySkin(v.preview));
      else if (kind === 'need') deny('action'); // META3-R8 the equipped badge is not a button, ECO-R27 neither is "Back tomorrow"
    },
    exchange: () => {
      const v = preview.view();
      if (!v.exchange || isQuiet()) return;
      if (v.exchange.ready) bought(v, session.exchange(v.preview));
      else deny('exchange');
    },
    collect: () => {
      if (!session.setCollect(preview.skin).ok) return;
      synth.play('uiTap');
      render();
    },
    equipOwned: id => { // META3-R37 the same path as the EQUIP button, no purchase
      const v = preview.view(id);
      if (!v.locked && v.action.kind === 'equip') equip(id);
    },
  };
}
