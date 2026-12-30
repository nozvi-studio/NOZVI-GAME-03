// MEC-008-R4 D4-P3 simplified Home: one PLAY at the highest checkpoint; passive status pill; mascot bubble. Pure.
import type { HomeModel, SkinModel, SkinsModel } from '../../session';

export interface HomeView {
  playLevel: number;
  status: { key: 'home.status.next' | 'home.status.nextClear' | 'home.status.startsAt'; level: number };
  bubble: { key: 'home.bubble.ready' | 'home.bubble.first'; level: number };
  /** Retained for HudScene & P1 QA compatibility until D4-P5. */
  hint: { key: 'hud.nextCheckpoint' | 'hud.nextCheckpointClear'; level: number } | null;
  /** @deprecated Retained only for frozen P1 QA suite compatibility. */
  primary: { key: 'home.play' | 'home.playCheckpoint'; level: number };
  /** @deprecated */ secondaryL1: boolean;
  /** @deprecated */ stepper: number[];
  /** @deprecated */ carry: number | null;
}

const sorted = (m: HomeModel): number[] => [...m.checkpoints].sort((a, b) => a - b);

// MEC-008-R4 D4-P3 simplified Home: one PLAY at the highest checkpoint.
export function homeView(m: HomeModel, selected: number = m.defaultStart): HomeView {
  const stepper = sorted(m);
  const has = stepper.length > 0;
  const playLevel = has ? Math.max(...stepper) : 1;
  const legacyLevel = has && stepper.includes(selected) ? selected : has ? m.defaultStart : 1;
  const nm = m.nextMilestone;
  const status = nm
    ? { key: (nm.requiresClear ? 'home.status.nextClear' : 'home.status.next') as 'home.status.next' | 'home.status.nextClear', level: nm.reach }
    : { key: 'home.status.startsAt' as const, level: playLevel };
  const bubble = playLevel === 1 && !has
    ? { key: 'home.bubble.first' as const, level: 1 }
    : { key: 'home.bubble.ready' as const, level: playLevel };
  return {
    playLevel,
    status,
    bubble,
    hint: nm ? { key: nm.requiresClear ? 'hud.nextCheckpointClear' : 'hud.nextCheckpoint', level: nm.reach } : null,
    primary: { key: has ? 'home.playCheckpoint' : 'home.play', level: legacyLevel },
    secondaryL1: has,
    stepper,
    carry: m.carriedEnergy > 0 ? m.carriedEnergy : null,
  };
}

export interface CoinOffer {
  /** `today`: the pack of today is bought (ECO-R27). */
  kind: 'buy' | 'need' | 'today';
  /** ECO-R12 the offer is a pack of shards, not the whole skin. */
  pack: boolean;
  price: number; missing: number;
}

/** ECO-R11, R12, R26, R27 what coins do for a locked skin: the button on Skins and the dot of the tab both ask here. */
export function coinOffer(m: SkinsModel, s: SkinModel): CoinOffer | null {
  if (s.owned) return null;
  const pack = s.shards !== null && (s.rarity === 'rare' || s.rarity === 'epic') ? m.packs[s.rarity] : null;
  const price = pack ? pack.price : s.price;
  if (price === null) return null;
  const offer = { pack: pack !== null, price, missing: 0 };
  if (pack?.today) return { ...offer, kind: 'today' };
  return m.coins >= price ? { ...offer, kind: 'buy' } : { ...offer, kind: 'need', missing: price - m.coins };
}

// D4-P3-R2 ECO-R32 the dot of the Skin tab: a Common, or a pack of today, can be paid with coins ("?" shards do not light it).
export function canAffordUnowned(m: SkinsModel): boolean {
  return m.skins.some(s => coinOffer(m, s)?.kind === 'buy');
}
