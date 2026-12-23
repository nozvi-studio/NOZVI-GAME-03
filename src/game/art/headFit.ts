// HEAD-R1 HEAD-R2 one visual size for every skin's head, live rig and still portrait alike. Pure: no Phaser, no DOM.
import type { SnakeRigShared } from '../../core';
import heads from './skinHeads.json'; // written by tools/skins/heads.py

/** The canvas of silhouette.webp is this much larger than the portrait it was made from (room for its glow). */
export const SILHOUETTE_MARGIN = 1.25;

type HeadTuning = Pick<SnakeRigShared, 'evenHead' | 'metaFeetFrac'>;

/** HEAD-R1 the scale that gives a width x height head the shared visual size, sqrt(width * height), in a slot; ears and gills stop at the limits. */
export function evenHeadScale(width: number, height: number, slotPx: number, cfg: Pick<HeadTuning, 'evenHead'>): number {
  const { sizeFrac, maxWidthFrac, maxHeightFrac } = cfg.evenHead;
  return slotPx * Math.min(sizeFrac / Math.sqrt(width * height), maxWidthFrac / width, maxHeightFrac / height);
}

/** HEAD-R2 CSS transform that puts a skin's portrait where its live rig stands: centred, chin on the feet line. `margin` = canvas size over portrait size. */
export function portraitTransform(skin: string, cfg: HeadTuning, margin = 1): string {
  const box = Object.hasOwn(heads, skin) ? (heads as Record<string, number[]>)[skin] : undefined;
  if (!box) return '';
  const [x0, y0, x1, y1] = box as [number, number, number, number];
  const s = evenHeadScale(x1 - x0, y1 - y0, 1, cfg);
  const pct = (v: number): string => `${((v * 100) / margin).toFixed(2)}%`;
  return `translate(${pct(-((x0 + x1) / 2 - 0.5) * s)}, ${pct(cfg.metaFeetFrac - 0.5 - (y1 - 0.5) * s)}) scale(${s.toFixed(4)})`;
}
