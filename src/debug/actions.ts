// DBG-R9 the entries of the bubble menu.
import { activeSkin, isSkinId, setActiveSkin } from '../game/art/skins';
import { addCoins, defaultSkinState, skinIds } from '../meta';
import { DEBUG_COINS } from './config';
import { editSave, type SaveAccess, type SaveEdit } from './save';

export interface DebugDeps extends SaveAccess {
  root: HTMLElement;
  /** Re-render the visible screen and the dock. */
  refresh(): void;
}

export interface DebugAction {
  id: string;
  label: string;
  edit: SaveEdit;
}

export const ACTIONS: readonly DebugAction[] = [
  { id: 'coins', label: `+${DEBUG_COINS} coins`, edit: d => ({ ...d, coins: addCoins(d, DEBUG_COINS).coins }) },
  { id: 'unlock', label: 'Unlock all skins', edit: (d, b) => ({ ...d, ownedSkins: skinIds(b.skins) }) },
  { id: 'reset', label: 'Reset skins', edit: d => {
    const { ownedSkins, equippedSkin } = defaultSkinState();
    return { ...d, ownedSkins, equippedSkin };
  } },
];

export function runAction(action: DebugAction, deps: DebugDeps): void {
  const session = editSave(deps, action.edit);
  if (!session) return;
  const equipped = session.skinsModel().equipped;
  if (isSkinId(equipped) && equipped !== activeSkin()) setActiveSkin(equipped); // MEC-011-R9
  deps.refresh();
}
