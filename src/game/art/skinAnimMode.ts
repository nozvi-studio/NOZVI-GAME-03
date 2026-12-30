// SKA-R10 the fallback matrix (WebGL or not) every skin-animation layer reads. Pure: no Phaser.
import type { GameBalance } from '../config/gameBalance';

export interface SkinAnimModeInput { readonly webgl: boolean }
export interface SkinAnimMode {
  /** Rigby2D head allowed (also needs a rigged, loaded skin: shouldUseSkinRig). */
  readonly rigHead: boolean;
  /** Themed skin FX (eat sparks, trail; S4 death burst). */
  readonly fx: boolean;
  /** Multiplier on FX particle counts (SKA-R10). */
  readonly fxCountScale: number;
  readonly tailTipShown: boolean;
  readonly tailTipMotion: boolean;
  readonly markingMotion: boolean;
  readonly unlockBurst: boolean;
  readonly ownSfx: boolean;
}

/** SKA-R10 WebGL keeps the configured particle counts. */
const FULL_COUNT_SCALE = 1;

/** SKA-R10 non-WebGL: static head, tail-tip tweens on, fewer particles. */
export function skinAnimMode(i: SkinAnimModeInput, cfg: GameBalance['skinAnim']): SkinAnimMode {
  return {
    rigHead: i.webgl, fx: true, fxCountScale: i.webgl ? FULL_COUNT_SCALE : cfg.fx.nonWebglCountScale,
    tailTipShown: true, tailTipMotion: true, markingMotion: true, unlockBurst: true, ownSfx: true,
  };
}
