// BOARD-ART-R1 every sprite of one snapshot. Groups that are not here yet are still drawn by src/game/render.
import type { SimSnapshot } from '../../../core';
import { cyclePoses } from './cycles';
import { moverPoses } from './movers';
import type { ArtCtx, ArtPose } from './pose';
import { tilePoses } from './tiles';

export type { ArtCtx, ArtPose } from './pose';
export const boardArtPoses = (s: SimSnapshot, ctx: ArtCtx): ArtPose[] =>
  [...tilePoses(s, ctx), ...moverPoses(s, ctx), ...cyclePoses(s, ctx)];
