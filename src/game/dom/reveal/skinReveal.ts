// META3-R41..R45 the shared skin reveal (Marble egg and Characters buy) on top of MM-R40 / MM-R62..R68: landing beat (MM-R62),
// tap-to-open egg (MM-R55) with build-up (MM-R58), white-hot pre-BOOM and BOOM (MM-R59), split (MM-R52), skin silhouette then colour
// burst (MM-R60), then NO card: big skin + name + button + "Tap anywhere" (MM-R63), shards, "?" and coins show their number and auto-close
// (MM-R64), a Rare skin is golden (MM-R65). No mascot (META3-R42). A bought skin starts as a shaking silhouette that builds up to the
// BOOM (META3-R46), then the live rig performs (META3-R48). The order is in revealSequence.ts, the parts beside it, the VFX in eggFx.ts
// (MM-R61). No Phaser.
import { startReveal } from './revealSequence';
import type { SkinTier } from '../../../meta';
import type { RevealHandle, RevealOpts, SkinRevealOpts } from './revealTypes';

export { buildUpPose } from './buildUp';
export type {
  Point, RevealCard, RevealCue, RevealFx, RevealHandle, RevealLive, RevealOpts, RevealSound, RevealTiming, SkinRevealOpts,
  SkinRevealTuning,
} from './revealTypes';

/** Entry for the full egg flow (Marble). */
export function openReveal(o: RevealOpts): RevealHandle { return startReveal({ ...o, bought: false }); }

/** META3-R41 / R46 entry for a bought skin (Characters). */
export function openSkinReveal(o: SkinRevealOpts): RevealHandle {
  const rarity: SkinTier = o.rarity === 'default' ? 'common' : o.rarity;
  return startReveal({
    ...o, bought: true, card: { kind: 'skin', skinId: o.skinId, rarity, colour: rarity }, splitMs: 0, eggIdleBobMs: 0,
    onPop: () => {}, onCoins: () => {}, onEquip: () => {},
  });
}
