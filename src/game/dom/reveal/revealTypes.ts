// META3-R41..R52 what the two entries of the shared skin reveal take and give, and the state its parts share. No Phaser.
import type { ShardGain, SkinRarity, SkinTier } from '../../../meta';
import type { SkinId } from '../../art/skins';
import type { MotionClock } from '../clock';
import type { MetaHeroPort, UiBridge } from '../uiBridge';
import type { EggFxTuning } from './eggFx';

/** ECO-R5 what the egg gives; `colour` is the colour of the egg. A pack that completes its skin is shown as that skin. */
export type RevealCard = { colour: SkinTier } & (
  | { kind: 'skin'; skinId: SkinId; rarity: SkinTier }
  | { kind: 'shards'; gain: ShardGain }
  | { kind: 'wild'; amount: number; total: number }
  | { kind: 'coins'; amount: number; reason: 'complete' | 'full' }
);
export type RevealCue = 'eggTap1' | 'eggTap2' | 'eggTap3' | 'eggBoom';
export interface RevealTiming { // the `ui.marble` keys the reveal sequences read (MM-R62..R65)
  landEggDelayMs: number; landEggMs: number; landDimMs: number; blurDelayMs: number; blurMs: number;
  closeFadeMs: number; rarePreBoomMs: number; hitStopMs: number;
  dupHoldMs: number; dupCoinCount: number; dupCoinStaggerMs: number; dupCoinFlyMs: number; coinsInLeadMs: number; dupPlusMs: number; dupAutoCloseMs: number;
  dupFadeMs: number; skipFadeMs: number;
}
export type RevealFx = EggFxTuning & RevealTiming;
/** META3-R46 / R48 / R52 the `ui.skinReveal` balance block. */
export interface SkinRevealTuning {
  buildUpMs: number; shakeStartHz: number; shakeEndHz: number; shakeStartPx: number; shakeEndPx: number;
  shakeStartDeg: number; shakeEndDeg: number;
  performDelayMs: number; voiceDelayMs: number;
  /** the pauses between the effects: dim -> silhouette -> shake -> BOOM -> colour -> name -> button + hint (then `performDelayMs`). */
  introPauseMs: number; shakePauseMs: number; boomPauseMs: number; namePauseMs: number; buttonPauseMs: number;
  /** META3-R48 the reveal dim (DOM and canvas), and the alpha above which a portrait pixel counts as the animal. */
  backdropColor: number; backdropAlpha: number; portraitAlphaThreshold: number;
  /** META3-R43 the RARE ribbon's top, in reveal layout px. */
  ribbonTopPx: number;
  /** META3-R43 the shared head box (`revealHeadBox`). */
  headCenterFrac: number; headWidthFrac: number; headHeightFrac: number; belowPx: number;
}
export type RevealSound = 'skinGet' | 'skinVoice';
/** META3-R48 the live rig behind the DOM: the meta hero port and the screen's own slot, put back when the reveal closes. */
export interface RevealLive { port: MetaHeroPort; restore(): void }
export interface Point { x: number; y: number }
export interface RevealOpts {
  host: HTMLElement; card: RevealCard; reduced: boolean; clock: MotionClock; t: UiBridge['t']; splitMs: number; haloSpinMs: number;
  eggTapShakeMs: number; boomMs: number; eggIdleBobMs: number; eggTaps: number;
  fx: RevealFx; onCue(cue: RevealCue): void;
  tune: SkinRevealTuning; onSound(cue: RevealSound, skinId: SkinId): void; live?: RevealLive;
  origin?(): Point | null; // MM-R62 the Mystery pocket centre in reveal pixels (null / absent: bottom centre)
  coinTarget?(): Point | null; // MM-R64 the coin counter centre in reveal pixels (null / absent: top right)
  hudBottom?(): number | null; // the bottom of the HUD row in reveal pixels: the reveal content starts 8 px under it
  /** MM-R76 this egg's place when several wait ("1 / 3" above it). */
  place?: { index: number; total: number };
  /** MM-R76 taps counted before the first one: a further egg opens with a single tap. */
  tapsDone?: number;
  /** MM-R76 another egg follows: the screen behind stays covered and the dim stays. */
  more?: boolean;
  // MM-R64 the counter value for `fraction` of the coins; snap = final, no count-up
  onPop(): void; onCoins(fraction: number, snap: boolean): void;
  /** AUD-R16 `coinsInLeadMs` before the first coin lands. */
  onCoinsArriving?(): void;
  onEquip(): void; onClose(): void;
}
/** META3-R41 / R46 a bought skin: already owned and equipped; the reveal starts with its silhouette. */
export interface SkinRevealOpts {
  host: HTMLElement; skinId: SkinId; rarity: SkinRarity; reduced: boolean; clock: MotionClock; t: UiBridge['t'];
  haloSpinMs: number; boomMs: number; eggTapShakeMs: number; eggTaps: number; fx: RevealFx;
  onCue(cue: RevealCue): void; onClose(): void;
  tune: SkinRevealTuning; onSound(cue: RevealSound, skinId: SkinId): void; live?: RevealLive;
  onShake?(on: boolean): void; // SKV-R15 the build-up sound: on with the shake, off however it ends
}
export interface RevealHandle { snapOpen(): void; dispose(): void }

/** One reveal as its parts see it: the options of either entry, and which entry it was. */
export type RevealRun = RevealOpts & Pick<SkinRevealOpts, 'onShake'> & { readonly bought: boolean };

/**
 * Where the reveal is. `unopened`: nothing has opened yet (the egg waits for taps, or a bought skin builds up); `landing`: the egg arcs in;
 * `hot`: the white-hot pre-BOOM; `booming`: the silhouette after the BOOM; `shown`: the skin (or the prize) is on screen.
 */
export type RevealPhase = 'landing' | 'unopened' | 'hot' | 'booming' | 'shown';
export interface RevealState {
  phase: RevealPhase;
  ready: boolean; // MM-R63 "Tap anywhere" is live
  leaving: boolean;
  closed: boolean;
}
