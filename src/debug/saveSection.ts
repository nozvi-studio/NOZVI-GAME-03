// DBG-R9 / DBG-R10 marbles, coins and skins: edits of the save, seen at once by the screen that is up.
import { activeSkin, isSkinId, setActiveSkin } from '../game/art/skins';
import { MODEL_CHANGED, SCREEN_MOUNTED, SCREEN_UNMOUNTED, type ScreenEventDetail } from '../game/dom/screenEvents';
import type { UiBridge } from '../game/dom/uiBridge';
import { addCoins, defaultSkinState, skinIds, targetOf } from '../meta';
import { DEBUG_COINS, DEBUG_MARBLES, DEBUG_WILD } from './config';
import { button, row, section } from './panelKit';
import { asNewPlayer, editSave, type SaveAccess, type SaveEdit } from './save';

export interface SaveToolDeps extends SaveAccess {
  root: HTMLElement;
  bridge(): UiBridge | undefined;
  /** The Marble screen went away: a forced shot does not outlive it (MM-R54). */
  onMarbleLeft(): void;
  /** Loads the game again from its loading picture, without a start level. */
  restart(): void;
}

export interface SaveTools {
  edit(change: SaveEdit): void;
  money(): HTMLElement;
  skins(): HTMLElement;
  /** DBG-R10 shards, "?" shards, waiting eggs and the calendar. */
  economy(): HTMLElement;
  /** ONB-R27 */
  player(): HTMLElement;
  dispose(): void;
}

/** ECO-R8 the Rare that collects now needs one more pack. */
const onePackMissing: SaveEdit = (d, b) => {
  const id = targetOf(d, b.skins, 'rare'), { need, pack } = b.economy.shards;
  return id === null ? d : { ...d, shards: { ...d.shards, [id]: need.rare - pack } };
};
/** ECO-R19 the clock of the phone cannot be moved from here, so the stored days move back: gift and packs are open again. */
const nextDay: SaveEdit = d => {
  const before = (day: number): number => Math.max(0, day - 1);
  return { ...d, giftDay: before(d.giftDay), packDay: { rare: before(d.packDay.rare), epic: before(d.packDay.epic) } };
};

export function createSaveTools(deps: SaveToolDeps): SaveTools {
  const { root } = deps;
  let marble: HTMLElement | null = null;
  const on = (type: string, run: (view: HTMLElement) => void): (() => void) => {
    const listener = (e: Event): void => {
      const { id, el: view } = (e as CustomEvent<ScreenEventDetail>).detail;
      if (id === 'marble') run(view);
    };
    root.addEventListener(type, listener);
    return () => root.removeEventListener(type, listener);
  };
  const offs = [
    on(SCREEN_MOUNTED, view => { marble = view; }),
    on(SCREEN_UNMOUNTED, () => { marble = null; deps.onMarbleLeft(); }),
  ];
  const edit = (change: SaveEdit): void => {
    const session = editSave(deps, change);
    if (!session) return;
    const equipped = session.skinsModel().equipped;
    if (isSkinId(equipped) && equipped !== activeSkin()) setActiveSkin(equipped); // MEC-011-R9
    // the Marble screen takes the new model and keeps its running marbles; any other screen is drawn again
    if (marble) {
      marble.dispatchEvent(new CustomEvent(MODEL_CHANGED));
      deps.bridge()?.refreshNav?.();
    } else deps.bridge()?.refresh?.();
  };
  return {
    edit,
    money: () => section('Marbles and coins', row(
      button('marbles', `+${DEBUG_MARBLES} marbles`, () => edit(d => ({ ...d, marbles: d.marbles + DEBUG_MARBLES }))),
      button('coins', `+${DEBUG_COINS} coins`, () => edit(d => ({ ...d, coins: addCoins(d, DEBUG_COINS).coins }))),
    )),
    skins: () => section('Skins', row(
      button('unlock', 'Unlock all skins', () => edit((d, b) => ({ ...d, ownedSkins: skinIds(b.skins) }))),
      button('reset', 'Reset skins', () => {
        const { ownedSkins, equippedSkin } = defaultSkinState();
        edit(d => ({ ...d, ownedSkins, equippedSkin }));
      }),
    )),
    economy: () => section('Shards and gift', row(
      button('last-pack', 'Next Rare: one pack missing', () => edit(onePackMissing)),
      button('wild', `+${DEBUG_WILD} "?"`, () => edit((d, b) => ({ ...d, wild: Math.min(b.economy.shards.wildMax, d.wild + DEBUG_WILD) }))),
      button('gift-egg', '+1 gift egg', () => edit(d => ({ ...d, giftEggs: d.giftEggs + 1 }))),
      button('next-day', 'Next day', () => edit(nextDay)),
    )),
    player: () => section('Player (the game reloads)', row(
      button('new-player', 'Start as a new player', () => { if (editSave(deps, asNewPlayer)) deps.restart(); }),
    )),
    dispose: () => { for (const off of offs) off(); },
  };
}
