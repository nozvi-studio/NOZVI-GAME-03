// BOARD-ART-R1 R3 R5 ice tiles and the slide arrow (MEC-012-R2, R9). Mud is still drawn by src/game/render/tiles.ts.
import type { SimSnapshot } from '../../../core';
import { newPulse, telegraphPulse } from '../../render/telegraph';
import { artPose, type ArtCtx, type ArtPose } from './pose';

const SCRATCH = newPulse();
/** Which of the two pictures lies on a cell: fixed per cell and without a checker pattern. */
const picture = (x: number, y: number): 'ice_a' | 'ice_b' => ((x * 7 + y * 13) % 5 < 3 ? 'ice_a' : 'ice_b');

export function tilePoses(s: SimSnapshot, ctx: ArtCtx): ArtPose[] {
  const { cfg, reduced, tel } = ctx, out: ArtPose[] = [];
  for (const tile of s.tiles) {
    if (tile.family !== 'ice') continue;
    if (tile.state === 'warn') {
      const p = telegraphPulse(tile.leftMs, tel.warnMs.ice, tel.cfg, reduced, SCRATCH), alpha = p.urgent ? 1 : p.alpha;
      for (const c of tile.cells) out.push(artPose('ice_warn', c.x, c.y, cfg.iceSize * p.scale, { alpha, layer: 'ground' }));
      continue;
    }
    const alpha = tile.state === 'fade' ? cfg.fadeAlpha : cfg.iceAlpha; // it lies in the floor: quieter than the snake
    for (const c of tile.cells) {
      if (tile.state === 'active' && !c.on) continue;
      out.push(artPose(picture(c.x, c.y), c.x, c.y, cfg.iceSize, { alpha, layer: 'ground' }));
    }
  }
  const head = s.snake[0];
  if (s.headTile === 'ice' && head) {
    const { x, y } = s.dir, ahead = cfg.iceArrowAhead, rotation = Math.atan2(y, x);
    out.push(artPose('ice_arrow', head.x + x * ahead, head.y + y * ahead, cfg.iceArrowSize, { rotation, layer: 'top' }));
  }
  return out;
}
