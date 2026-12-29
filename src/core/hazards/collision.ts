import { effectiveTick } from '../tick';
import type { CauseKey, Cell, Dir, FamilyKey, HazardFamily, HitKind, SimState, StepCtx, TileKind } from '../types';
import { breachTerrain } from './fixedTerrain';
import { headHitAt, solidFamilyWithPriority, tileAt } from './queries';
import { families } from './families';
import { FAMILY } from './registry';

export type HeadCellResult =
  | { kind: 'clear' }
  | { kind: 'death'; cause: CauseKey }
  | { kind: 'broke'; family: FamilyKey }
  | { kind: 'absorbed'; family: FamilyKey };

const canBreak = (f: HazardFamily, s: SimState, x: number, y: number): boolean => f.breakable && (f.breakableAt?.(s, x, y) ?? true);
/** The closed ring of the shrinking board, random or authored (HM-R7). */
const ringAt = (s: SimState, x: number, y: number): boolean =>
  [FAMILY.shrink, FAMILY.pieces].some(f => f?.solidAt(s, x, y) && (f.causeAt?.(s, x, y) ?? f.cause) === 'shrink');

// MEC-004-R6 snake-move solid and head-hit stage.
export function resolveHeadCell(s: SimState, x: number, y: number, ctx: StepCtx): HeadCellResult {
  // MEC-019-R7 invulnerable: only the closed shrinking ring still kills (the board edge is checked by the caller).
  if (s.invuln) return ringAt(s, x, y) ? { kind: 'death', cause: 'shrink' } : { kind: 'clear' };
  const solid = solidFamilyWithPriority(s, x, y);
  const hit = solid ? { family: solid, kind: 'mover' as const } : headHitAt(s, x, y);
  if (!hit || hit.family.cause === null) return { kind: 'clear' };
  // MEC-013-R5 / MEC-015-R7 head entry emits the same mover contact event as update-time entry (coconut and npc).
  const key = hit.family.keyAt?.(s, x, y) ?? hit.family.key;
  if (hit.kind === 'mover' && (key === 'coconut' || key === 'npc')) ctx.emit({ type: 'moverHit', family: key, x, y });
  // MEC-019-R6 Shield on fixed terrain breaches an area instead of one cell and does not bonk.
  if (s.shield && hit.family.key === 'fixedTerrain') { breachTerrain(s, ctx, x, y); return { kind: 'broke', family: 'fixedTerrain' }; }
  if (s.shield && (hit.kind === 'area' || canBreak(hit.family, s, x, y))) {
    consumeShield(s, ctx, hit.family, x, y, hit.kind, s.dir);
    return { kind: hit.kind === 'area' ? 'absorbed' : 'broke', family: key };
  }
  return { kind: 'death', cause: hit.family.causeAt?.(s, x, y) ?? hit.family.cause };
}

// MEC-004-R8 update-time hit dispatch.
export function applyHeadHit(s: SimState, ctx: StepCtx, key: FamilyKey, x: number, y: number, kind: HitKind, dir: Dir): void {
  if (s.status !== 'playing') return;
  if (s.invuln) return; // MEC-019-R7 update-time hits pass through
  const family = families().find(f => f.key === key);
  if (!family || family.cause === null) return;
  if (s.shield && (kind === 'area' || canBreak(family, s, x, y))) {
    consumeShield(s, ctx, family, x, y, kind, dir);
    return;
  }
  const context = deathContext(s, s.snake[0]!);
  const cause = family.causeAt?.(s, x, y) ?? family.cause;
  s.status = 'over';
  s.outcome = { won: false, cause };
  ctx.emit({ type: 'died', cause, x, y, ...(context ? { context } : {}) });
}

// MEC-004-R15 tile at the head when a fatal step or hit begins.
export function deathContext(s: SimState, headBefore: Cell): TileKind | undefined {
  return tileAt(s, headBefore.x, headBefore.y) ?? undefined;
}

// MEC-006-R26..R28 mover/solid breaks bonk (no rubble since owner 2026-11-06); area absorption does neither.
function consumeShield(s: SimState, ctx: StepCtx, family: HazardFamily, x: number, y: number, kind: HitKind, dir: Dir): void {
  const b = ctx.balance, key = family.keyAt?.(s, x, y) ?? family.key; // before the break removes it
  if (kind === 'mover') family.onBreak?.(s, x, y);
  else if (kind === 'area') family.onAreaHit?.(s, x, y);              // MEC-017-R3 one hit per blast on every path
  s.shield = null;
  ctx.emit({ type: 'skillEnded', skill: 'shield', reason: 'consumed' });
  if (kind === 'mover') {
    // MEC-012-EC7 lead ruling: bonk duration intentionally includes the current head tile.
    s.acc = -b.skills.shield.bonkPauseTicks * effectiveTick(s, b);
  }
  ctx.emit({ type: 'shieldBroke', x, y, family: key });
}
