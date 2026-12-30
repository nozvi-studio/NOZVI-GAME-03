// HEAD-R1 HEAD-R2 the size and place of a skin's head on Home and Skins, the same for the live rig, the still portrait and the locked shape. Pure: no Phaser, no DOM.
import type { HeadTuning } from '../config/gameBalance';
import heads from './skinHeads.json'; // written by tools/skins/heads.py
import rigHeights from './skinRigHeights.json'; // skeleton units, checked against the real rigs by tests/game/revealRigBounds.test.ts

/** The canvas of silhouette.webp is this much larger than the portrait it was made from (room for its glow). */
export const SILHOUETTE_MARGIN = 1.25;

const own = <T>(table: Record<string, T>, id: string): T | undefined => (Object.hasOwn(table, id) ? table[id] : undefined);

/** HEAD-R1 one holder for every skin: the scale that makes a head (headHeight, without leaf, tuft, gills) heightFrac of the slot tall; the whole drawing stops at maxWidthFrac. */
export function headScale(width: number, headHeight: number, slotPx: number, t: HeadTuning): number {
  return slotPx * Math.min(t.heightFrac / headHeight, t.maxWidthFrac / width);
}

/** HEAD-R2 CSS transform that puts a skin's portrait where its live rig stands: centred, chin at feetFrac. `margin` = canvas size over portrait size. */
export function portraitTransform(skin: string, t: HeadTuning, margin = 1): string {
  const box = own(heads as Record<string, number[]>, skin);
  if (!box) return '';
  const [x0, , x1, chin, top] = box as [number, number, number, number, number];
  const s = headScale(x1 - x0, chin - top, 1, t);
  const pct = (v: number): string => `${((v * 100) / margin).toFixed(2)}%`;
  return `translate(${pct(-((x0 + x1) / 2 - 0.5) * s)}, ${pct(t.feetFrac - 0.5 - (chin - 0.5) * s)}) scale(${s.toFixed(4)})`;
}

/** META3-R11 the locked shape on the stage, and whatever is drawn over it: centred, then where the head stands. */
export const silhouetteTransform = (skin: string, t: HeadTuning): string =>
  `translate(-50%, -50%) ${portraitTransform(skin, t, SILHOUETTE_MARGIN)}`;

/** ECO-R27 where the filling of a locked shape begins, in percent of the silhouette canvas from its top: 0 is the chin, 1 the top of the drawing. */
export function shardLevel(skin: string, frac: number): number {
  const box = own(heads as Record<string, number[]>, skin), y0 = box?.[1] ?? 0, y1 = box?.[3] ?? 1;
  const y = y1 - Math.min(1, Math.max(0, frac)) * (y1 - y0);
  return ((y + (SILHOUETTE_MARGIN - 1) / 2) / SILHOUETTE_MARGIN) * 100;
}

/** HEAD-R1 what the resting rig really shows, in skeleton units from its feet origin: its bounds would also count the clear margin of its pictures (2 to 6 %). */
export function rigHead(skin: string): { x: number; y: number; width: number; height: number; headHeight: number } | null {
  const box = own(heads as Record<string, number[]>, skin), height = own(rigHeights as Record<string, number>, skin);
  if (!box || !height) return null;
  const [x0, y0, x1, chin, top] = box as [number, number, number, number, number], unit = height / (chin - y0);
  return { x: (-(x1 - x0) * unit) / 2, y: 0, width: (x1 - x0) * unit, height, headHeight: (chin - top) * unit };
}
