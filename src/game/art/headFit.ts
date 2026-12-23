// HEAD-R1 HEAD-R2 the size and place of a skin's head on Home and Skins, the same for the live rig, the still portrait and the locked shape. Pure: no Phaser, no DOM.
import type { HeadTuning } from '../../core';
import heads from './skinHeads.json'; // written by tools/skins/heads.py
import rigHeights from './skinRigHeights.json'; // skeleton units, checked against the real rigs by tests/game/revealRigBounds.test.ts

/** The canvas of silhouette.webp is this much larger than the portrait it was made from (room for its glow). */
export const SILHOUETTE_MARGIN = 1.25;

const own = <T>(table: Record<string, T>, id: string): T | undefined => (Object.hasOwn(table, id) ? table[id] : undefined);

/** HEAD-R1 scale of a width x height head in a slot: sqrt(width * height) = sizeFrac of the slot, never wider or taller than the limits. */
export function headScale(width: number, height: number, slotPx: number, t: HeadTuning): number {
  return slotPx * Math.min(t.sizeFrac / Math.sqrt(width * height), t.maxWidthFrac / width, t.maxHeightFrac / height);
}

/** HEAD-R2 CSS transform that puts a skin's portrait where its live rig stands: centred, chin at feetFrac. `margin` = canvas size over portrait size. */
export function portraitTransform(skin: string, t: HeadTuning, margin = 1): string {
  const box = own(heads as Record<string, number[]>, skin);
  if (!box) return '';
  const [x0, y0, x1, y1] = box as [number, number, number, number];
  const s = headScale(x1 - x0, y1 - y0, 1, t);
  const pct = (v: number): string => `${((v * 100) / margin).toFixed(2)}%`;
  return `translate(${pct(-((x0 + x1) / 2 - 0.5) * s)}, ${pct(t.feetFrac - 0.5 - (y1 - 0.5) * s)}) scale(${s.toFixed(4)})`;
}

/** HEAD-R1 what the resting rig really shows, in skeleton units from its feet origin: its bounds would also count the clear margin of its pictures (2 to 6 %). */
export function rigHead(skin: string): { x: number; y: number; width: number; height: number } | null {
  const box = own(heads as Record<string, number[]>, skin), height = own(rigHeights as Record<string, number>, skin);
  if (!box || !height) return null;
  const width = (height * (box[2]! - box[0]!)) / (box[3]! - box[1]!);
  return { x: -width / 2, y: 0, width, height };
}
