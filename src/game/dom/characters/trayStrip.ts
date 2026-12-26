// META3-R29 / R30 the sideways strip under the tiles: centring the selection, and the two arrows that page it.
import { isReducedMotion } from '../animate';
import { icon } from '../icons';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';

export interface TrayStrip {
  readonly scroller: HTMLElement;
  readonly prev: HTMLButtonElement;
  readonly next: HTMLButtonElement;
  /** Disables the arrow at an end of the strip. */
  syncArrows(): void;
  /** Once more after the first layout. */
  syncAfterLayout(): void;
  /** Scrolls so the tile is in the middle. */
  centre(tile: HTMLElement, calm: boolean): void;
  dispose(): void;
}

export interface TrayStripOpts {
  t: UiBridge['t'];
  /** Reduce Motion is read from here when an arrow is pressed. */
  screen: HTMLElement;
  tiles(): HTMLElement[];
  /** AUD-R18 an arrow was pressed. */
  onPage(): void;
}

function arrow(t: UiBridge['t'], dir: 'prev' | 'next'): HTMLButtonElement { // META3-R29 small round arrow under the roster strip
  const b = el('button', `d4-chars-arrow is-${dir}`, { type: 'button', 'data-qa': `chars-${dir}`, 'aria-label': t(`characters.${dir}`) });
  b.innerHTML = icon('back', { size: 18 });
  return b;
}

function columnWidth(tiles: HTMLElement[]): number {
  const a = tiles[0]?.getBoundingClientRect();
  const c = tiles[2]?.getBoundingClientRect(); // the strip fills two rows column by column, so tile 2 starts the next column
  const pitch = a && c ? c.left - a.left : 0;
  return pitch > 0 ? pitch : (a?.width ?? 0);
}

// META3-R29 (owner 2026-12-21) one page is the visible width minus one column, in whole columns; the selection is untouched.
function page(scroller: HTMLElement, col: number, dir: -1 | 1, calm: boolean): void {
  const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
  if (col <= 0 || typeof scroller.scrollTo !== 'function') return;
  const cols = Math.max(1, Math.floor((scroller.clientWidth - col) / col));
  const left = Math.min(max, Math.max(0, scroller.scrollLeft + dir * cols * col));
  scroller.scrollTo({ left, behavior: calm ? 'auto' : 'smooth' });
}

function centre(scroller: HTMLElement, tile: HTMLElement, calm: boolean): void {
  if (typeof scroller.scrollTo !== 'function') return;
  const tr = tile.getBoundingClientRect();
  const sr = scroller.getBoundingClientRect();
  const left = tr.left - sr.left + scroller.scrollLeft - (scroller.clientWidth - tr.width) / 2;
  scroller.scrollTo({ left, behavior: calm ? 'auto' : 'smooth' });
}

export function createTrayStrip({ t, screen, tiles, onPage }: TrayStripOpts): TrayStrip {
  const scroller = el('div', 'd4-chars-scroll', { 'data-qa': 'chars-scroll' }); // META3-R9 only the grid scrolls
  const prev = arrow(t, 'prev');
  const next = arrow(t, 'next');
  let frame = 0;
  const syncArrows = (): void => {
    const max = scroller.scrollWidth - scroller.clientWidth;
    for (const [b, dis] of [[prev, scroller.scrollLeft <= 1], [next, scroller.scrollLeft >= max - 1]] as const) {
      b.setAttribute('aria-disabled', String(dis));
      b.classList.toggle('is-disabled', dis);
    }
  };
  const turn = (dir: -1 | 1): void => {
    page(scroller, columnWidth(tiles()), dir, isReducedMotion(screen));
    syncArrows();
  };
  prev.addEventListener('click', () => { onPage(); turn(-1); });
  next.addEventListener('click', () => { onPage(); turn(1); });
  scroller.addEventListener('scroll', syncArrows, { passive: true });
  return {
    scroller, prev, next, syncArrows,
    syncAfterLayout: () => {
      frame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(syncArrows) : 0;
    },
    centre: (tile, calm) => centre(scroller, tile, calm),
    dispose: () => {
      scroller.removeEventListener('scroll', syncArrows);
      if (frame && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
    },
  };
}
