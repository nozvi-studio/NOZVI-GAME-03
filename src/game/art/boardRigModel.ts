// RIG-BOARD-R1 Pure poses for manually sampled board rig tracks.
export type BoardRigKind = 'mango' | 'golden' | 'orb';
export const BOARD_RIG_REGISTRY: Record<BoardRigKind, { key: string; skeleton: string; atlas: string }> = {
  mango: { key: 'rig/mango', skeleton: 'rigs/mango/mango.json', atlas: 'rigs/mango/mango.atlas' },
  golden: { key: 'rig/golden', skeleton: 'rigs/golden/golden.json', atlas: 'rigs/golden/golden.atlas' },
  orb: { key: 'rig/orb', skeleton: 'rigs/orb/orb.json', atlas: 'rigs/orb/orb.atlas' },
};
export type BoardRigGroup = 'ground' | 'items' | 'movers';

export interface RigTrack {
  track: number;
  anim: string;
  loop: boolean;
  timeSec: number;
  alpha: number;
  mixFrom?: { anim: string; timeSec: number };
  mixSec?: number;
  mixDurSec?: number;
}

export interface BoardRigPose {
  kind: BoardRigKind;
  group: BoardRigGroup;
  key: string;
  x: number;
  y: number;
  alpha: number;
  priority: number;
  settled: boolean;
  tracks: readonly RigTrack[];
}

// RIG-BOARD-R1 Smoothstep with clamped endpoints.
export const smooth01 = (x: number): number => {
  const u = x <= 0 ? 0 : x >= 1 ? 1 : x;
  return u * u * (3 - 2 * u);
};

// RIG-BOARD-R1 Ramp in over elapsed simulation seconds.
export const rampIn = (sinceSec: number, durSec: number): number =>
  smooth01(durSec > 0 ? sinceSec / durSec : 1);

// RIG-BOARD-R1 Ramp out over elapsed simulation seconds.
export const rampOut = (sinceSec: number, durSec: number): number =>
  1 - rampIn(sinceSec, durSec);

export interface Admission {
  drawn: BoardRigPose[];
  apply: Set<string>;
}

const byPriority = (p: BoardRigPose, q: BoardRigPose): number =>
  q.priority - p.priority || p.y - q.y || p.x - q.x;

// RIG-BOARD-R7 Admit by priority, then apply all unsettled poses before spending the remaining budget.
export function admitPoses(poses: readonly BoardRigPose[], maxLive: number, maxApply: number): Admission {
  const drawn = [...poses].sort(byPriority).slice(0, maxLive);
  const apply = new Set<string>();
  for (const p of drawn) {
    if (!p.settled) apply.add(p.key);
  }
  for (const p of drawn) {
    if (p.settled && apply.size < maxApply) apply.add(p.key);
  }
  return { drawn, apply };
}
