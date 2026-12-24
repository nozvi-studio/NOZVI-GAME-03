// META3-R48 reveal geometry: the one head box both entries use, and the portrait's opaque rect the live rig is fitted to. No Phaser.

/** Fractions 0..1 of a box. */
export interface Frac { x: number; y: number; width: number; height: number }

/** marble.css `.mm-reveal-portrait`: left / top 3.5%, width / height 93% of the head box. */
export const PORTRAIT_INSET = 0.035;
export const PORTRAIT_SIZE = 0.93;
const SAMPLE_PX = 128;

/** META3-R48 the box of the pixels with alpha above `threshold` in RGBA data, as fractions of the image; null when there are none. */
export function alphaBounds(data: ArrayLike<number>, w: number, h: number, threshold: number): Frac | null {
  let left = w, top = h, right = -1, bottom = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((data[(y * w + x) * 4 + 3] ?? 0) <= threshold) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      bottom = y;
    }
  }
  return right < 0 ? null : { x: left / w, y: top / h, width: (right - left + 1) / w, height: (bottom - top + 1) / h };
}

/** META3-R48 the opaque box of a loaded `object-fit: contain` image inside its square element box; null when it cannot be measured (not loaded, no canvas, tainted). */
export function portraitBounds(img: HTMLImageElement, threshold: number): Frac | null {
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!(w > 0) || !(h > 0)) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SAMPLE_PX;
    canvas.height = SAMPLE_PX;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    const k = SAMPLE_PX / Math.max(w, h);
    ctx.drawImage(img, (SAMPLE_PX - w * k) / 2, (SAMPLE_PX - h * k) / 2, w * k, h * k);
    return alphaBounds(ctx.getImageData(0, 0, SAMPLE_PX, SAMPLE_PX).data, SAMPLE_PX, SAMPLE_PX, threshold);
  } catch {
    return null;
  }
}

export interface HeadBoxTuning { headCenterFrac: number; headWidthFrac: number; headHeightFrac: number; belowPx: number }
const HUD_GAP = 8;

/**
 * META3-R43 the head / halo box (egg, then skin) for a reveal screen of `width` x `height` layout px: the same for both entries and every rarity,
 * so the ray size and the vertical anchor never differ. It shrinks and moves only to stay between the HUD and the name column.
 */
export function revealHeadBox(width: number, height: number, hudBottom: number, c: HeadBoxTuning): { left: number; top: number; size: number } {
  const minTop = hudBottom + HUD_GAP;
  const size = Math.max(0, Math.min(width * c.headWidthFrac, height * c.headHeightFrac, height - minTop - c.belowPx));
  const centre = Math.max(minTop + size / 2, Math.min(height * c.headCenterFrac, height - c.belowPx - size / 2));
  return { left: (width - size) / 2, top: centre - size / 2, size };
}
