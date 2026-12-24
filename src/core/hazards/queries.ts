import type { CauseKey, HazardFamily, HitKind, SimState, TileKind } from '../types';
import { families } from './families';

// MEC-004-R3 the first matching family owns a solid cell's cause.
export function solidFamilyAt(s: SimState, x: number, y: number, fams: readonly HazardFamily[] = families()): HazardFamily | null {
  for (const f of fams) if (f.solidAt(s, x, y)) return f;
  return null;
}

// MEC-002-R7 collision boundaries prefer solid rotten rocks, then registry order; no reordered arrays.
export function solidFamilyWithPriority(s: SimState, x: number, y: number): HazardFamily | null {
  const rotten = families().find(f => f.key === 'rottenRock');
  if (rotten?.solidAt(s, x, y)) return rotten;
  return solidFamilyAt(s, x, y);
}

// MEC-004-R3 prefer the selected family's per-cell cause, falling back to its default.
export function solidCauseAt(s: SimState, x: number, y: number, fams: readonly HazardFamily[] = families()): CauseKey | null {
  const family = solidFamilyAt(s, x, y, fams);
  return family ? family.causeAt?.(s, x, y) ?? family.cause : null;
}

// MEC-004-R3 placement and BFS compose every family, including optional test families.
export function bfsWall(s: SimState, x: number, y: number, fams: readonly HazardFamily[] = families()): boolean {
  return fams.some(f => f.bfsWallAt(s, x, y));
}

export function reservedByFamilies(s: SimState, x: number, y: number, fams: readonly HazardFamily[] = families()): boolean {
  return fams.some(f => f.reservedAt(s, x, y));
}

export function tileAt(s: SimState, x: number, y: number, fams: readonly HazardFamily[] = families()): TileKind | null {
  for (const f of fams) {
    const tile = f.tileAt?.(s, x, y);
    if (tile != null) return tile;
  }
  return null;
}

export function headHitAt(s: SimState, x: number, y: number, fams: readonly HazardFamily[] = families()): { family: HazardFamily; kind: HitKind } | null {
  for (const family of fams) {
    const kind = family.headHit?.(s, x, y);
    if (kind != null) return { family, kind };
  }
  return null;
}
