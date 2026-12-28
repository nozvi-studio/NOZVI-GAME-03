// BOARD-ART-R15 pure (Phaser-free) plan of the rock and fence frame sheets: the moments kept as pictures, and where they lie.
import type { GameBalance } from '../config/gameBalance';
import type { CalmFenceFace, HazardRigKind, HazardRigPose } from './hazardRigModel';

/** Clips a level shows all the time or on many cells at once. Landing, breaking and angry fences are rare: the rig plays them. */
type SheetAnim = 'idle' | 'warn' | 'crumble';
export interface SheetClip {
  readonly id: string; readonly kind: HazardRigKind; readonly anim: SheetAnim; readonly face: CalmFenceFace | null;
  readonly count: number; readonly clipMs: number;
}
export interface SheetSpot { readonly x: number; readonly y: number }

const ANIMS: readonly SheetAnim[] = ['idle', 'warn', 'crumble'];
const FACES: Record<HazardRigKind, readonly (CalmFenceFace | null)[]> = { rock: [null], fence: ['look_l', 'look_r', 'sigh'] };

const clipId = (anim: string, face: string | null): string => `${anim}:${face ?? ''}`;
export const frameName = (id: string, i: number): string => `${id}:${i}`;

/** Every clip of one kind. A crumble is played faster than it was made, so it needs only the frames of its time on screen. */
export function sheetClips(kind: HazardRigKind, b: GameBalance): SheetClip[] {
  const cfg = b.ui.hazardRig, clipMs = { idle: cfg[kind].idleMs, warn: cfg[kind].warnMs, crumble: cfg[kind].crumbleMs };
  const shownMs = { ...clipMs, crumble: b.hazard.crumbleMs };
  return ANIMS.flatMap(anim => FACES[kind].map(face => {
    const count = Math.round(shownMs[anim] * cfg.sheetFps / 1000);
    return { id: clipId(anim, face), kind, anim, face, count, clipMs: clipMs[anim] };
  }));
}

/** The picture for a pose, or null when only the rig can show it. */
export function sheetFrame(p: Pick<HazardRigPose, 'anim' | 'face' | 'timeSec'>, clips: ReadonlyMap<string, SheetClip>): string | null {
  const id = clipId(p.anim, p.face), c = clips.get(id);
  if (!c) return null;
  return frameName(id, Math.min(c.count - 1, Math.max(0, Math.floor(p.timeSec * 1000 / c.clipMs * c.count))));
}

/** Rows of boxes, in the given order; null when they do not fit into a square of `max` px. */
export function packRows(boxes: readonly { w: number; h: number }[], max: number): { spots: SheetSpot[]; height: number } | null {
  const spots: SheetSpot[] = [];
  let x = 0, y = 0, row = 0;
  for (const { w, h } of boxes) {
    if (x + w > max) { x = 0; y += row; row = 0; }
    if (w > max || y + h > max) return null;
    spots.push({ x, y });
    x += w; row = Math.max(row, h);
  }
  return { spots, height: y + row };
}
