// META3-R37 two taps on the same tile within ui.doubleTap.windowMs (touch-safe; dblclick covers a mouse) equip an owned skin.
import type { SkinId } from '../../art/skins';
import type { UiBridge } from '../uiBridge';

export interface DoubleTapOpts {
  /** `ui.doubleTap`; without it only dblclick equips. */
  tuning: NonNullable<UiBridge['balance']>['ui']['doubleTap'] | undefined;
  now(): number;
  select(id: SkinId): void;
  equip(id: SkinId): void;
}

/** One memory of the last tap for all tiles. The listeners live and die with their tile. */
export function createDoubleTap({ tuning, now, select, equip }: DoubleTapOpts): (tile: HTMLElement, id: SkinId) => void {
  let lastTap: { id: SkinId; t: number; x: number; y: number } | null = null;
  let lastUp = { x: 0, y: 0 };
  return (tile, id) => {
    tile.addEventListener('click', () => {
      const at = now();
      const prev = lastTap;
      lastTap = { id, t: at, x: lastUp.x, y: lastUp.y };
      select(id);
      if (!tuning || !prev || prev.id !== id) return;
      if (at - prev.t > tuning.windowMs || Math.hypot(lastUp.x - prev.x, lastUp.y - prev.y) > tuning.tapMaxMovePx) return;
      lastTap = null;
      equip(id);
    });
    tile.addEventListener('pointerup', e => { lastUp = { x: e.clientX, y: e.clientY }; });
    tile.addEventListener('dblclick', () => {
      lastTap = null;
      select(id);
      equip(id);
    });
  };
}
