// BOARD-ART-R7 what a sprite of the board looks like in one frame. Pure: poses depend on the snapshot and the hit beat only.
import type { GameBalance } from '../../config/gameBalance';
import type { TelegraphCtx } from '../../render/telegraph';
import type { BoardArtFrame } from './frames';

export interface ArtPose {
  readonly frame: BoardArtFrame;
  /** Cell; fractions move the sprite off the cell centre. */
  readonly x: number; readonly y: number;
  /** A lift in cells that does not change what lies over what. */
  readonly dy?: number;
  /** Size in cells. */
  readonly scaleX: number; readonly scaleY: number;
  readonly rotation: number; readonly flipX: boolean; readonly alpha: number;
  /** Below the snake on the floor, among the obstacles, or above the snake. */
  readonly layer: 'ground' | 'danger' | 'top';
}
export interface ArtCtx { tel: TelegraphCtx; reduced: boolean; cfg: GameBalance['ui']['boardArt']; crumbleMs: number }

export const artPose = (frame: BoardArtFrame, x: number, y: number, size: number, o: Partial<ArtPose> = {}): ArtPose =>
  ({ frame, x, y, scaleX: size, scaleY: size, rotation: 0, flipX: false, alpha: 1, layer: 'danger', ...o });
