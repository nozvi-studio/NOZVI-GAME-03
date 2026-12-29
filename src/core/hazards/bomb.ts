import { baseTickMs } from '../ramp';
import type { Balance } from '../balance';
import type { BombView, Cell, FamilyKey, HazardFamily, HitCtx, SimState, StepCtx } from '../types';
import { plusArea, stepBlast, type BlastState } from './blocks/areaBlast';

export interface BombInstance { id: number; x: number; y: number; t: number; warnMs: number; landed: boolean; blast: BlastState | null }
const bombs = (s: SimState) => s.families.bomb.bombs;
const at = (c: Cell, x: number, y: number) => c.x === x && c.y === y;
export const inArea = (m: BombInstance, x: number, y: number) => m.blast?.area.some(c => at(c, x, y)) ?? false;
export const counting = (m: BombInstance) => m.landed && m.blast?.phase === 'count';
export const active = (m: BombInstance) => m.blast?.phase === 'active';

// MEC-017 presentation view: warn (bomb cell), count (countdown + area outline), active (filled area).
export function bombView(m: BombInstance): BombView {
  const blast = m.blast;
  const warn = !m.landed || !blast;
  const state = warn ? 'warn' as const : blast.phase === 'count' ? 'count' as const : 'active' as const;
  const leftMs = warn ? Math.max(0, m.warnMs - m.t) : blast.phase === 'count' ? blast.countdownMs : blast.activeMs;
  return { id: m.id, x: m.x, y: m.y, state, leftMs, area: blast ? blast.area.map(c => ({ ...c })) : [] };
}
export const bombSnapshot = (s: SimState): BombView[] => bombs(s).map(bombView);

/** MEC-017-R2 a bomb that starts to warn; the area exists from here, the countdown starts on landing. */
export function newBomb(id: number, cell: Cell, area: readonly Cell[], s: SimState, b: Balance): BombInstance {
  return { id, x: cell.x, y: cell.y, t: 0, warnMs: b.bomb.warnMs, landed: false,
    blast: { area: area.map(c => ({ ...c })), countdownMs: b.bomb.countdownMs, activeMs: baseTickMs(s, b), phase: 'count' } };
}

/** MEC-017-R1..R3 one millisecond of a bomb, for the random and the authored ones; `owner` is the family that hits the head. */
export function stepBomb(m: BombInstance, s: SimState, ctx: StepCtx & HitCtx, owner: FamilyKey): 'keep' | 'gone' {
  const b = ctx.balance;
  if (!m.blast) return 'gone';
  if (!m.landed) {
    // MEC-017-R1 TimedCells rule: land at the first ms after the warning with no snake cell on the bomb.
    if (m.t < m.warnMs) m.t++;
    if (m.t < m.warnMs || ctx.snakeOn(m.x, m.y)) return 'keep';
    m.landed = true;
    m.blast.countdownMs = b.bomb.countdownMs;
    ctx.emit({ type: 'dust', x: m.x, y: m.y });
    return 'keep';
  }
  const blast = m.blast, step = stepBlast(blast);
  if (step === 'activated') {
    // MEC-017-R3 TR-B7 the window is one base tick measured now; Slow-mo and level-up slowdown do not stretch it.
    blast.activeMs = baseTickMs(s, b);
    ctx.emit({ type: 'bombBlast', x: m.x, y: m.y, cells: blast.area.map(c => ({ ...c })) });
    // At most one hit per blast: later entries are snake moves, which resolveHeadCell handles via headHit 'area'.
    const head = s.snake[0]!;
    if (inArea(m, head.x, head.y)) { blast.hit = true; ctx.hitHead(owner, head.x, head.y, 'area', s.dir); }
  }
  return step === 'done' ? 'gone' : 'keep';
}

// MEC-017-R1..R6 timed bomb: lands like a rock, counts down, then a plus area is lethal to the head for one base tick.
export const bomb: HazardFamily = {
  key: 'bomb', cause: 'bomb', capClass: 'small', maxActiveKey: 'bomb.maxActive', breakable: true,
  spawn(s, ctx) {
    const b = ctx.balance, cfg = b.bomb, { cols, rows } = s.board;
    if (bombs(s).length >= cfg.maxActive) return null;
    for (let i = 0; i < cfg.tries; i++) {
      const cell = { x: ctx.rng.int(cols), y: ctx.rng.int(rows) };
      // MEC-017-R1 / L2 the area is exempt from the near-head rule but must not hold reserved cells.
      const area = plusArea(cell.x, cell.y, cfg.arm, cols, rows);
      if (!ctx.candidateValid(s, [cell], { nearDist: b.fairness.nearHeadDist, wallCells: [cell], extraFree: area })) continue;
      bombs(s).push(newBomb(s.families.bomb.nextId++, cell, area, s, b));
      return [cell];                                                // MEC-017-L3 the director emits hazardIncoming
    }
    return null;
  },
  update(s, ctx) {
    s.families.bomb.bombs = bombs(s).filter(m => stepBomb(m, s, ctx, 'bomb') === 'keep');
  },
  count: s => bombs(s).length,
  solidAt: (s, x, y) => bombs(s).some(m => counting(m) && at(m, x, y)),
  bfsWallAt: (s, x, y) => bombs(s).some(m => !active(m) && at(m, x, y)),
  reservedAt: (s, x, y) => bombs(s).some(m => at(m, x, y) || inArea(m, x, y)),
  headHit: (s, x, y) => (bombs(s).some(m => active(m) && !m.blast!.hit && inArea(m, x, y)) ? 'area' : null),
  // MEC-017-R3 the head-entry path marks every active blast covering the cell as spent.
  onAreaHit(s, x, y) { for (const m of bombs(s)) if (active(m) && inArea(m, x, y)) m.blast!.hit = true; },
  // MEC-017-R4 Shield entering the counting bomb defuses it: removed with no blast.
  onBreak(s, x, y) { s.families.bomb.bombs = bombs(s).filter(m => !(counting(m) && at(m, x, y))); },
  snapshot: bombSnapshot,
};
