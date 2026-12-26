// ANIM-PICKUP-R1..R4 pure pickup poses sampled on the simulation clock.
import type { Balance, SimEvent, SimSnapshot } from '../../core';
import type { GameBalance } from '../config/gameBalance';
import { rampIn, rampOut, type BoardRigPose, type RigTrack } from './boardRigModel';

export type PickupKind = 'mango' | 'golden' | 'orb';

export interface PickupItem {
  kind: PickupKind;
  key: string;
  x: number;
  y: number;
  ageMs: number;
  lifeMs: number;
}

export interface PickupGhost extends PickupItem {
  startMs: number;
}

const EXPIRE_HOLD_SEC = 0.05; // Hold the clip's empty final frame per Task 4.
const keyOf = (kind: PickupKind, x: number, y: number): string => `pk:${kind}:${x},${y}`;
// ANIM-PICKUP-R4 ghosts get their own key so a pickup respawned on the same cell keeps its live rig.
const GHOST_PREFIX = 'ghost:';

// ANIM-PICKUP-R1 Map each snapshot pickup to its own age and lifetime.
export function pickupItems(s: SimSnapshot, b: Balance): PickupItem[] {
  const items: PickupItem[] = [];
  const mango = s.mango;
  if (mango) {
    const { x, y, ageMs, totalMs: lifeMs } = mango;
    const kind = mango.golden ? 'golden' : 'mango';
    items.push({ kind, key: keyOf(kind, x, y), x, y, ageMs, lifeMs });
  }

  const orbLife = b.energy.orbLifeMs;
  for (const { x, y, leftMs } of s.orbs) {
    items.push({ kind: 'orb', key: keyOf('orb', x, y), x, y, ageMs: orbLife - leftMs, lifeMs: orbLife });
  }

  const rainLife = b.skills.mangoRain.mangoLifeMs;
  for (const { x, y, leftMs } of s.rainMangoes) {
    items.push({ kind: 'mango', key: keyOf('mango', x, y), x, y, ageMs: rainLife - leftMs, lifeMs: rainLife });
  }
  return items;
}

interface Urgency {
  timeSec: number;
  urgentAlpha: number;
  blinkAlpha: number | null;
}

// ANIM-PICKUP-R3 Both urgency tracks share a clock and have individual ramp weights.
function urgency(it: PickupItem, b: GameBalance): Urgency | null {
  const c = b.ui.pickupRig;
  const sinceUrgent = (it.ageMs - (1 - c.urgentLeft) * it.lifeMs) / 1000;
  if (sinceUrgent < 0) return null;

  const mixIn = c.mixInMs / 1000;
  const sinceBlink = (it.ageMs - (1 - c.orbBlinkLeft) * it.lifeMs) / 1000;
  return {
    timeSec: sinceUrgent % (c.urgentLoopMs / 1000),
    urgentAlpha: rampIn(sinceUrgent, mixIn),
    blinkAlpha: it.kind === 'orb' && sinceBlink >= 0 ? rampIn(sinceBlink, mixIn) : null,
  };
}

function urgencyTracks(u: Urgency, loopSec: number, advanceSec = 0, weight = 1): RigTrack[] {
  const timeSec = (u.timeSec + advanceSec) % loopSec;
  const tracks: RigTrack[] = [{ track: 2, anim: 'urgent', loop: true, timeSec, alpha: u.urgentAlpha * weight }];
  if (u.blinkAlpha !== null) {
    tracks.push({ track: 3, anim: 'urgent_blink', loop: true, timeSec, alpha: u.blinkAlpha * weight });
  }
  return tracks;
}

function idleTime(it: PickupItem, b: GameBalance): number {
  const { appearMs, idleMs } = b.ui.pickupRig;
  return ((it.ageMs - appearMs) / 1000) % (idleMs[it.kind] / 1000);
}

// ANIM-PICKUP-R2, ANIM-PICKUP-R3 Sample appear or idle and any active urgency tracks.
export function livePickupPose(it: PickupItem, b: GameBalance): BoardRigPose {
  const c = b.ui.pickupRig;
  const appearing = it.ageMs < c.appearMs;
  const u = urgency(it, b);
  const base: RigTrack = appearing
    ? { track: 0, anim: 'appear', loop: false, timeSec: it.ageMs / 1000, alpha: 1 }
    : { track: 0, anim: 'idle', loop: true, timeSec: idleTime(it, b), alpha: 1 };
  return {
    kind: it.kind, group: 'items', key: it.key, x: it.x, y: it.y, alpha: 1,
    priority: appearing ? 2 : u ? 1 : 0,
    settled: !appearing && !u,
    tracks: [base, ...(u ? urgencyTracks(u, c.urgentLoopMs / 1000) : [])],
  };
}

const EXPIRY_KINDS = {
  rotted: ['mango', 'golden'],
  orbExpired: ['orb'],
  rainMangoExpired: ['mango'],
} satisfies Record<string, readonly PickupKind[]>;

// ANIM-PICKUP-R4 Resolve expiry against remembered cells in event order.
export function ghostsFromEvents(prev: readonly PickupItem[], events: readonly SimEvent[], s: SimSnapshot, nowMs: number): { ghosts: PickupGhost[]; prev: PickupItem[] } {
  let items = [...prev];
  const ghosts: PickupGhost[] = [];
  for (const event of events) {
    if (event.type === 'boardResized') {
      items = shiftItems(items, event.offset);
      ghosts.splice(0, ghosts.length, ...shiftItems(ghosts, event.offset)); // RIG-BOARD-R9 in event order
      continue;
    }
    if (event.type !== 'rotted' && event.type !== 'orbExpired' && event.type !== 'rainMangoExpired') continue;

    const { x, y } = event;
    if (s.fixedTerrain.cells.some(cell => cell.x === x && cell.y === y && cell.state === 'warn')) continue;

    const kinds: readonly PickupKind[] = EXPIRY_KINDS[event.type];
    const hit = items.find(item => item.x === x && item.y === y && kinds.includes(item.kind));
    if (hit) ghosts.push({ ...hit, key: GHOST_PREFIX + hit.key, startMs: nowMs });
  }
  return { ghosts, prev: items };
}

// ANIM-PICKUP-R4 Mix from idle into expire and fade active urgency tracks.
export function ghostPose(g: PickupGhost, nowMs: number, b: GameBalance): BoardRigPose | null {
  const c = b.ui.pickupRig;
  const since = (nowMs - g.startMs) / 1000;
  const expire = c.expireMs / 1000;
  if (since > expire + EXPIRE_HOLD_SEC) return null;

  const tracks: RigTrack[] = [{
    track: 0, anim: 'expire', loop: false, timeSec: Math.min(since, expire), alpha: 1,
    mixFrom: { anim: 'idle', timeSec: idleTime(g, b) + since },
    mixSec: since,
    mixDurSec: c.expireMixMs / 1000,
  }];
  const u = urgency(g, b);
  const mixOut = c.mixOutMs / 1000;
  if (u && since < mixOut) {
    tracks.push(...urgencyTracks(u, c.urgentLoopMs / 1000, since, rampOut(since, mixOut)));
  }
  return {
    kind: g.kind, group: 'items', key: g.key, x: g.x, y: g.y, alpha: 1,
    priority: 3, settled: false, tracks,
  };
}

// ANIM-PICKUP-R4 Shift remembered coordinates and their key suffixes together.
export function shiftItems<T extends { x: number; y: number; key: string }>(list: readonly T[], k: number): T[] {
  return list.map(item => {
    const x = item.x + k;
    const y = item.y + k;
    return { ...item, x, y, key: item.key.replace(/:-?\d+,-?\d+$/, `:${x},${y}`) };
  });
}
