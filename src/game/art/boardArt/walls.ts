// BOARD-ART-R1 the wall that Tail Snip leaves (MEC-006): jelly cubes that shrink and fade when they crumble.
import type { SimSnapshot } from '../../../core';
import { artPose, type ArtCtx, type ArtPose } from './pose';

export function wallPoses(s: SimSnapshot, { cfg, crumbleMs, reduced }: ArtCtx): ArtPose[] {
  return s.snipWall.map(w => {
    if (w.state !== 'crumble') return artPose('snip_wall', w.x, w.y, cfg.snipSize);
    const left = Math.min(1, Math.max(0, w.leftMs / crumbleMs)); // BOARD-ART-R3 it cannot kill any more: smaller and pale at once
    const k = reduced ? 1 : left;
    return artPose('snip_wall', w.x, w.y, cfg.snipSize * cfg.snipCrumbleSize * k, { alpha: cfg.fadeAlpha * k });
  });
}
