// BOARD-ART-R1 every sprite of one snapshot. Groups that are not here yet are still drawn by src/game/render.
import type { SimSnapshot } from '../../../core';
import { cyclePoses } from './cycles';
import { moverPoses } from './movers';
import { patrolPoses } from './patrol';
import type { ArtCtx, ArtPose } from './pose';
import { stormPoses } from './storm';
import { tilePoses } from './tiles';
import { wallPoses } from './walls';

export type { ArtCtx, ArtPose } from './pose';
export const boardArtPoses = (s: SimSnapshot, ctx: ArtCtx): ArtPose[] =>
  [...tilePoses(s, ctx), ...moverPoses(s, ctx), ...patrolPoses(s, ctx), ...cyclePoses(s, ctx), ...wallPoses(s, ctx), ...stormPoses(s, ctx)];
