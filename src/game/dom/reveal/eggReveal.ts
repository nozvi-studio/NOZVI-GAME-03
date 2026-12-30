// ECO-R17 / R23 an egg that the session has opened, shown over any DOM screen: the machine's, or Home for the egg of day 7.
import { setActiveSkin, type SkinId } from '../../art/skins';
import type { EggResult } from '../../../meta';
import type { MotionClock } from '../clock';
import type { UiBridge } from '../uiBridge';
import { openReveal, type PieceEvent, type RevealCard, type RevealHandle, type RevealOpts } from './skinReveal';

/** What only the screen knows; without them the egg comes from below and coins get a counter of their own. */
type ScreenHooks = Partial<Pick<RevealOpts,
  'origin' | 'originWidthPx' | 'coinTarget' | 'hudBottom' | 'onCoins' | 'onCoinsArriving' | 'place' | 'tapsDone' | 'more'>>;

export interface EggRevealOpts extends ScreenHooks {
  bridge: UiBridge;
  /** The screen's root (`.d4-screen`): everything else in it is hidden until the reveal closes. */
  host: HTMLElement;
  egg: EggResult;
  clock: MotionClock;
  reduced: boolean;
  /** META3-R48 puts the screen's own rig back. Without it the skin stays a picture. */
  restoreRig?(): void;
  /** The player put the new skin on; it is saved and active. */
  onEquipped?(skinId: SkinId): void;
  onClose(): void;
}

/** ECO-R5 the prize as a card; the numbers are the session's. */
export function eggCard({ colour, prize }: EggResult, wildMax: number): RevealCard {
  if (prize.kind === 'skin') return { kind: 'skin', skinId: prize.skinId, rarity: colour, colour };
  return prize.kind === 'wild' ? { ...prize, max: wildMax, colour } : { ...prize, colour };
}

export function openEggReveal(o: EggRevealOpts): RevealHandle {
  const { bridge, host, egg, clock, reduced, restoreRig, onEquipped, onClose, ...hooks } = o;
  const { session, synth, t, metaHero } = bridge, balance = bridge.balance!;
  const m = balance.ui.marble, card = eggCard(egg, balance.economy.shards.wildMax);
  const wonId = card.kind === 'skin' ? card.skinId : card.kind === 'shards' && card.gain.unlocked ? card.gain.skinId : null;
  const equip = (): void => {
    if (wonId === null || !session.equipSkin(wonId)) return;
    setActiveSkin(wonId);
    onEquipped?.(wonId);
    synth.play('uiTap');
  };
  if (wonId !== null) metaHero?.load?.(wonId); // SKA-R14
  metaHero?.setContext?.('reveal'); // SKA-R2 / SKA-R14 poke and denied ignored; no rig swap mid-reveal
  return openReveal({
    host, card, reduced, clock, t, splitMs: m.revealSplitMs, haloSpinMs: m.haloSpinMs, eggTapShakeMs: m.eggTapShakeMs, boomMs: m.boomMs,
    eggIdleBobMs: m.eggIdleBobMs, eggTaps: m.eggTaps, fx: m, tune: balance.ui.skinReveal, ...hooks,
    onCue: cue => synth.play(cue),
    onSound: (cue, id) => synth.play(cue, cue === 'skinGet' ? card.colour : id), // META3-R46 / R52, SKV-R4 one sting per tier
    onPiece: (event: PieceEvent, left) => { // RES-MF-R8 the sounds of the marbles on Results: each landing a little louder
      if (event === 'fly') synth.play('marbleFly');
      else synth.play('marbleStar', undefined, undefined, -left * balance.ui.results.marbleFlight.landStepDb);
    },
    onShake: on => { // SKV-R15
      if (on) synth.play('skinShake');
      else synth.stop?.('skinShake');
    },
    live: metaHero && restoreRig && { port: metaHero, restore: restoreRig }, // META3-R48
    onEquip: equip,
    onClose: () => {
      metaHero?.setContext?.('menu');
      onClose();
    },
  });
}
