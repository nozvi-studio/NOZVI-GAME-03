// ECO-R22 / MM-R65 the pictures and colours of a reveal by the tier of its egg. The colours of the DOM are in marble.css (`.is-tier-*`).
import type { SkinTier } from '../../../meta';
import type { MarbleArt } from '../../marble/marbleAssets';

/** A radial gradient: how far out, and the colour there. */
export type GlowStop = readonly [at: number, color: string];

export interface RevealTone {
  /** MM-R65 every tier above Common has the big show: white-hot egg, two shockwaves, confetti, a second ray fan, the ribbon. */
  readonly rich: boolean;
  readonly rays: MarbleArt;
  /** MM-R63 the ring of sparkles; the warm ones belong to gold. */
  readonly sparks: readonly MarbleArt[];
  readonly ribbon: MarbleArt | null;
  /** META3-R48 the halo on the canvas; the same colours as in marble.css. */
  readonly halo: readonly GlowStop[];
  /** The 16 rays of the big show's halo. */
  readonly haloRays: readonly GlowStop[];
}

const raysOf = (rgb: string): readonly GlowStop[] => [[0, `rgba(${rgb}, .95)`], [0.14, `rgba(${rgb}, .95)`], [0.7, `rgba(${rgb}, 0)`]];

export const REVEAL_TONES: Readonly<Record<SkinTier, RevealTone>> = {
  common: {
    rich: false, rays: 'raysGreen', sparks: ['sparkle', 'twinkleWhite'], ribbon: null,
    halo: [[0, 'rgba(196, 255, 154, .85)'], [0.42, 'rgba(88, 204, 2, .4)'], [0.7, 'rgba(88, 204, 2, 0)']],
    haloRays: raysOf('196, 255, 154'),
  },
  rare: {
    rich: true, rays: 'raysPurple', sparks: ['sparkle', 'twinkleWhite'], ribbon: 'ribbonRareBlank',
    halo: [[0, 'rgba(232, 204, 255, .95)'], [0.32, 'rgba(178, 104, 255, .55)'], [0.62, 'rgba(138, 60, 240, 0)']],
    haloRays: raysOf('214, 160, 255'),
  },
  epic: {
    rich: true, rays: 'raysGold', sparks: ['spark1', 'spark2', 'sparkle', 'twinkle1'], ribbon: 'ribbonEpicBlank',
    halo: [[0, 'rgba(255, 236, 150, .95)'], [0.32, 'rgba(255, 200, 70, .55)'], [0.62, 'rgba(255, 170, 30, 0)']],
    haloRays: raysOf('255, 222, 110'),
  },
};
