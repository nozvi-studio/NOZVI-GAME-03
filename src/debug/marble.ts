// MEC-010-R13 MM-R54 the marble screen's tools: a grant pill and the debug sheet, laid over the screen through its seams.
import { rngFrom, seedRng } from '../core';
import { el } from '../game/dom/screens/screenParts';
import {
  DIALOG_OPEN, MODEL_CHANGED, SCREEN_MOUNTED, SCREEN_UNMOUNTED, type DialogRequest, type ScreenEventDetail,
} from '../game/dom/screenEvents';
import type { UiBridge } from '../game/dom/uiBridge';
import { defaultSkinState } from '../meta';
import { DEBUG_MARBLES, DEBUG_ROLLS } from './config';
import { buildDebugSheet } from './marbleSheet';
import { simulateOdds, type OddsReport } from './odds';
import { editSave, type SaveAccess, type SaveEdit } from './save';
import type { ShotDial } from './shots';
import { MARBLE_TEXT } from './strings';

export interface MarbleToolDeps extends SaveAccess {
  root: HTMLElement;
  bridge(): UiBridge | undefined;
  dial: ShotDial;
  newSeed(): number;
}

function addTools(view: HTMLElement, deps: MarbleToolDeps): void {
  const currencies = view.querySelector('.mm-currencies');
  const bridge = deps.bridge();
  if (!currencies || !bridge) return;
  const { balance, dial } = deps;
  const play = (): void => bridge.synth.play('uiTap');
  const change = (edit: SaveEdit): boolean => {
    if (!editSave(deps, edit)) return false;
    view.dispatchEvent(new CustomEvent(MODEL_CHANGED));
    return true;
  };

  const grant = el('button', 'd4-btn d4-btn--gold d4-debug-pill', {
    type: 'button', 'data-qa': 'marble-debug-marbles', 'aria-label': MARBLE_TEXT.addMarbles,
  });
  grant.textContent = `+${DEBUG_MARBLES}`;
  grant.addEventListener('click', () => { if (change(d => ({ ...d, marbles: d.marbles + DEBUG_MARBLES }))) play(); });

  const open = el('button', 'd4-btn d4-btn--sky d4-debug-pill', {
    type: 'button', 'data-qa': 'marble-debug-open', 'aria-label': MARBLE_TEXT.open, 'aria-haspopup': 'dialog',
  });
  open.textContent = MARBLE_TEXT.title;
  const roll = (n: number): OddsReport | null => {
    const session = deps.session();
    if (!session) return null;
    const data = session.save();
    return simulateOdds(data, balance.marbleMachine, balance.skins, n, rngFrom(seedRng(deps.newSeed()))); // nothing is saved
  };
  const build: DialogRequest['build'] = close => {
    const odds = bridge.session.marbleModel().odds;
    return buildDebugSheet({
      dial, mysterySlots: odds.flatMap((row, i) => (row.kind === 'mystery' ? [i] : [])), slotCount: odds.length,
      rolls: DEBUG_ROLLS, roll, play, close,
      resetSkins: () => {
        const { ownedSkins, equippedSkin } = defaultSkinState();
        change(d => ({ ...d, ownedSkins, equippedSkin }));
      },
      clearPity: () => { change(d => ({ ...d, pity: 0 })); },
    });
  };
  const request: DialogRequest = { opener: open, build };
  open.addEventListener('click', () => view.dispatchEvent(new CustomEvent<DialogRequest>(DIALOG_OPEN, { detail: request })));
  currencies.append(grant, open);
}

export function attachMarbleTools(deps: MarbleToolDeps): () => void {
  const on = (type: string, run: (view: HTMLElement) => void): (() => void) => {
    const listener = (e: Event): void => {
      const { id, el: view } = (e as CustomEvent<ScreenEventDetail>).detail;
      if (id === 'marble') run(view);
    };
    deps.root.addEventListener(type, listener);
    return () => deps.root.removeEventListener(type, listener);
  };
  const offs = [
    on(SCREEN_MOUNTED, view => addTools(view, deps)),
    on(SCREEN_UNMOUNTED, () => { deps.dial.force = null; }), // MM-R54 a force never outlives the screen that shows it
  ];
  return () => { for (const off of offs) off(); };
}
