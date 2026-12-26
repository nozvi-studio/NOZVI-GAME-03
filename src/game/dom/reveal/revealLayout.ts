// MM-R41 / META3-R43 the reveal's measured geometry, in reveal layout px. No Phaser.
import { revealHeadBox } from './revealFit';
import type { Point, RevealRun } from './revealTypes';

/** MM-R41 the HUD bottom, re-read on every resize. */
export function applyHud(overlay: HTMLElement, o: RevealRun): void {
  const hud = o.hudBottom?.() ?? null;
  if (hud !== null) overlay.style.setProperty('--mm-hud', `${hud}px`);
}

/** META3-R43 one head box for both entries and every rarity; without layout (a test DOM) the stylesheet places the slot. */
export function placeSpot(overlay: HTMLElement, spot: HTMLElement, o: RevealRun): void {
  const w = overlay.offsetWidth, h = overlay.offsetHeight;
  if (!(w > 0) || !(h > 0)) return;
  const box = revealHeadBox(w, h, o.hudBottom?.() ?? 0, o.tune);
  Object.assign(spot.style, {
    position: 'absolute', gridRow: 'auto', margin: '0',
    left: `${box.left}px`, top: `${box.top}px`, width: `${box.size}px`, height: `${box.size}px`,
  });
}

/** The centre of `n` inside the overlay; null without layout. */
export function centreIn(overlay: HTMLElement, n: HTMLElement): Point | null {
  const r = n.getBoundingClientRect(), b = overlay.getBoundingClientRect();
  const k = overlay.offsetWidth > 0 ? b.width / overlay.offsetWidth : 1; // on-screen px -> layout px (the UI host scales the stage)
  return r.width > 0 ? { x: (r.left - b.left + r.width / 2) / k, y: (r.top - b.top + r.height / 2) / k } : null;
}
