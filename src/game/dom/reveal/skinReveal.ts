// META3-R41..R45 the shared skin reveal (Marble egg and Characters buy) on top of MM-R40 / MM-R62..R68: landing beat (MM-R62),
// tap-to-open egg (MM-R55) with build-up (MM-R58), white-hot pre-BOOM and BOOM (MM-R59), split (MM-R52), skin silhouette then colour
// burst (MM-R60), then NO card: big skin + name + button + "Tap anywhere" (MM-R63); shards and "?" fly to a counter (ECO-R23), coins
// too, and they close it (MM-R64); each tier has its colour, Rare and Epic the big show (MM-R65, ECO-R22). No mascot (META3-R42). A skin
// without an egg starts as a shaking silhouette that builds up to the BOOM (META3-R46), then the live rig performs (META3-R48). The order is in revealSequence.ts, the parts beside it, the VFX in eggFx.ts
// (MM-R61). No Phaser.
import { startReveal } from './revealSequence';
import type { SkinTier } from '../../../meta';
import type { RevealCard, RevealHandle, RevealOpts, SkinRevealOpts } from './revealTypes';

export { buildUpPose } from './buildUp';
export type {
  PieceEvent, Point, RevealCard, RevealCue, RevealFx, RevealHandle, RevealLive, RevealOpts, RevealSound, RevealTiming, SkinRevealOpts,
  SkinRevealTuning,
} from './revealTypes';

/** ECO-R8 the skin that the last pack completes: it needs no egg of its own, and it is not worn yet. */
const unlockedSkin = ({ card }: RevealOpts): RevealCard | null => card.kind === 'shards' && card.gain.unlocked
  ? { kind: 'skin', skinId: card.gain.skinId, rarity: card.colour, colour: card.colour } : null;

/** Entry for the full egg flow, on any DOM screen (`eggReveal.ts` fills in the usual options). */
export function openReveal(o: RevealOpts): RevealHandle {
  const skin = unlockedSkin(o), egg = { ...o, noEgg: false, equipped: false };
  if (!skin) return startReveal(egg);
  // ECO-R23 the pieces first, then the skin on the same dark screen; the caller sees one reveal
  const { live: _rig, ...pieces } = egg; // the screen gets its rig back after the skin, not between the two
  let now = startReveal({
    ...pieces, more: true,
    onClose: () => { now = startReveal({ ...o, card: skin, noEgg: true, equipped: false }); },
  });
  return { snapOpen: () => now.snapOpen(), dispose: () => now.dispose() };
}

/** META3-R41 / R46 entry for a bought skin (Characters). */
export function openSkinReveal(o: SkinRevealOpts): RevealHandle {
  const rarity: SkinTier = o.rarity === 'default' ? 'common' : o.rarity;
  return startReveal({
    ...o, noEgg: true, equipped: true, card: { kind: 'skin', skinId: o.skinId, rarity, colour: rarity }, splitMs: 0, eggIdleBobMs: 0,
    onEquip: () => {},
  });
}
