// SKA-R10 what changes for the skin effects without WebGL. Pure: no Phaser.
import type { GameBalance } from '../config/gameBalance';

/** SKA-R10 WebGL keeps the configured particle counts. */
const FULL_COUNT_SCALE = 1;

/** SKA-R10 multiplier on the particle counts of the skin effects: fewer without WebGL. */
export function skinFxCountScale(webgl: boolean, cfg: GameBalance['skinAnim']): number {
  return webgl ? FULL_COUNT_SCALE : cfg.fx.nonWebglCountScale;
}
