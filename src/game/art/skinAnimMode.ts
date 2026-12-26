// SKA-R9 / SKA-R10 the fallback matrix (Reduce Motion x WebGL) every skin-animation layer reads. Pure: no Phaser.
import type { GameBalance } from '../config/gameBalance';

export interface SkinAnimModeInput { readonly reduced: boolean; readonly webgl: boolean }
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
/** SKA-R9 Reduce Motion draws no particles. */
const NO_PARTICLES = 0;

/** SKA-R9 Reduce Motion always wins (any renderer); SKA-R10 non-WebGL: static head, tail-tip tweens on, fewer particles. */
export function skinAnimMode(i: SkinAnimModeInput, cfg: GameBalance['skinAnim']): SkinAnimMode {
  if (i.reduced) {
    return { rigHead: false, fx: false, fxCountScale: NO_PARTICLES, tailTipShown: true, tailTipMotion: false, markingMotion: false, unlockBurst: false, ownSfx: true };
  }
  return {
    rigHead: i.webgl, fx: true, fxCountScale: i.webgl ? FULL_COUNT_SCALE : cfg.fx.nonWebglCountScale,
    tailTipShown: true, tailTipMotion: true, markingMotion: true, unlockBurst: true, ownSfx: true,
  };
}
