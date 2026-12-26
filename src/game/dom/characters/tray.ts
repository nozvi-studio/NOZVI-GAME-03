// META3-R9 / R32 the tray frame: the scrolling tiles, the owned counter and the arrows on its edges.
import type { SkinId } from '../../art/skins';
import type { CharactersView } from '../../flow/charactersView';
import type { MotionClock } from '../clock';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import { createDoubleTap } from './doubleTap';
import type { Preview } from './preview';
import { createTrayStrip } from './trayStrip';
import { createTrayTiles } from './trayTiles';

export interface Tray {
  readonly el: HTMLElement;
  show(v: CharactersView): void;
  /** The newly selected tile pops (unless `calm`) and moves to the middle of the strip. */
  reveal(id: SkinId, calm: boolean): void;
  neighbour(id: SkinId, dir: -1 | 1): SkinId | undefined;
  syncAfterLayout(): void;
  dispose(): void;
}

export interface TrayOpts {
  bridge: UiBridge;
  screen: HTMLElement;
  preview: Preview;
  timers: MotionClock;
  select(id: SkinId): void;
  equip(id: SkinId): void;
}

function pop(tile: HTMLElement): void {
  tile.classList.remove('is-pop');
  void tile.offsetWidth; // restart the CSS animation
  tile.classList.add('is-pop');
}

export function createTray({ bridge, screen, preview, timers, select, equip }: TrayOpts): Tray {
  const { t, session } = bridge;
  const tray = el('section', 'd4-chars-tray', { 'data-qa': 'chars-tray' });
  const count = el('span', 'd4-chars-count', { 'data-qa': 'chars-count' }); // META3-R35 small, absolutely placed in the top-right corner
  // META3-R30 two rows scrolling sideways together, filled column by column
  const grid = el('div', 'd4-chars-grid', { 'data-layout': 'strip' });
  const tiles = createTrayTiles({
    t,
    rarityOf: new Map(session.skinsModel().skins.map(s => [s.id, s.rarity])),
    tokens: preview.view().tokens,
    bind: createDoubleTap({ tuning: bridge.balance?.ui.doubleTap, now: () => timers.now(), select, equip }),
  });
  const strip = createTrayStrip({ t, screen, tiles: () => tiles.all(), onPage: () => bridge.synth.play('uiTap') });
  tiles.mount(grid);
  strip.scroller.appendChild(grid);
  tray.append(strip.scroller, count, strip.prev, strip.next); // META3-R32 the arrows sit on the frame's edges, between the rows
  return {
    el: tray,
    show: v => {
      count.textContent = t('characters.count', { owned: v.ownedCount, total: v.total });
      strip.syncArrows(); // META3-R29 the arrows follow the strip's scroll position, not the selection
      tiles.show(v.tokens);
    },
    reveal: (id, calm) => {
      const tile = tiles.get(id);
      if (!tile) return;
      if (!calm) pop(tile);
      strip.centre(tile, calm); // keep the selected tile centred in the strip
    },
    neighbour: (id, dir) => tiles.neighbour(id, dir),
    syncAfterLayout: () => strip.syncAfterLayout(),
    dispose: () => strip.dispose(),
  };
}
