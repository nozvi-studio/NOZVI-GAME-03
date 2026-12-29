// src/core/hazards/pieceViews.ts - the authored pieces as the views of the random families, so the board draws them the same way (HM-R3).
import type { Balance } from '../balance';
import { isPatrol, type PieceFamily } from '../pieces';
import type {
  BombView, Cell, CoconutView, GateView, HazardView, NpcView, ShrinkView, SimState, SpikeView,
} from '../types';
import { cyclePhase, cycleWarnLeft } from './blocks/cycleCells';
import { moverCell, moverDir, type MoverState } from './blocks/mover';
import { bombView } from './bomb';
import { cellTime, cycleTime, phasesOf, type PieceInstance } from './pieces';

interface PieceViews {
  gate: GateView[]; spike: SpikeView[]; coconut: CoconutView[]; npc: NpcView[];
  maze: HazardView[]; bomb: BombView[]; shrink: ShrinkView | null;
}
const NO_VIEWS: PieceViews = { gate: [], spike: [], coconut: [], npc: [], maze: [], bomb: [], shrink: null };
/** Where a hedge or the storm is in its cycle: `t` ms into a phase that lasts `ms`; null while it is down. */
interface WallPhase { state: 'warn' | 'up' | 'fade'; t: number; ms: number }
function wallPhase(p: PieceInstance, b: Balance, clockMs: number): WallPhase | null {
  const { warnMs, upMs } = phasesOf(p, b), fadeMs = b.hazard.crumbleMs, t = cycleTime(p, clockMs);
  if (p.fadeMs !== null) return p.cells.length ? { state: 'fade', t: fadeMs - p.fadeMs, ms: fadeMs } : null;
  if (t < 0 || t >= warnMs + upMs + fadeMs) return null;
  if (t < warnMs) return { state: 'warn', t, ms: warnMs };
  return t < warnMs + upMs ? { state: 'up', t: t - warnMs, ms: upMs } : { state: 'fade', t: t - warnMs - upMs, ms: fadeMs };
}
const HEDGE_STATE = { warn: 'warn', up: 'solid', fade: 'crumble' } as const;
const STORM_STATE = { warn: 'warn', up: 'closed', fade: 'fade' } as const;
function hedgeView(p: PieceInstance, b: Balance, clockMs: number): HazardView[] {
  const phase = wallPhase(p, b, clockMs), cells = p.cells.filter(c => clockMs >= c.restUntilMs); // HM-R7 a broken cell is not there
  if (!phase || cells.length === 0) return [];
  const { warnMs, upMs } = phasesOf(p, b);
  return [{ type: 'maze', state: HEDGE_STATE[phase.state], t: phase.t, warnMs, lifeMs: upMs,
    cells: cells.map(c => ({ x: c.x, y: c.y, on: c.up, ageMs: c.up ? c.ageMs ?? 0 : 0 })) }];
}
function stormView(p: PieceInstance, b: Balance, clockMs: number): ShrinkView | null {
  const phase = wallPhase(p, b, clockMs);
  return phase && { state: STORM_STATE[phase.state], leftMs: phase.ms - phase.t, cells: p.cells.map(c => ({ x: c.x, y: c.y, on: c.up })) };
}
const moverView = (id: number, m: MoverState): CoconutView => {
  const place = ({ x, y }: Cell): Cell => ({ x, y }), cell = moverCell(m);
  return { id, path: m.path.map(place), cell: cell && place(cell), state: m.state, t: m.t, warnMs: m.warnMs };
};
/** The pieces as the views of the random families, so the board draws them the same way. */
export function pieceViews(s: SimState, b: Balance): PieceViews {
  const st = s.families.pieces;
  if (!st) return NO_VIEWS;
  const cells = (p: PieceInstance) => p.cells.map(c => {
    const phases = phasesOf(p, b), t = cellTime(p, c, phases, st.clockMs);
    return { x: c.x, y: c.y, delay: 0, vis: c.vis, warnLeftMs: cyclePhase(phases, t) === 'warn' ? cycleWarnLeft(phases, t) : 0 };
  });
  const of = (family: PieceFamily): PieceInstance[] => st.list.filter(p => p.family === family);
  const storm = of('shrink')[0];
  const life = (p: PieceInstance) => ({ id: p.id, t: st.clockMs, lifeMs: p.periodMs });
  return {
    gate: of('gate').map(p => ({ ...life(p), state: p.fadeMs === null ? 'live' : 'crumble', fence: [], gate: cells(p) })),
    spike: of('spike').map(p => ({ ...life(p), ending: p.fadeMs !== null, cells: cells(p) })),
    coconut: of('coconut').flatMap(({ id, mover: m }) => (m ? [moverView(id, m)] : [])),
    npc: st.list.flatMap(({ id, family, mover: m }) =>
      (m && isPatrol(family) ? [{ ...moverView(id, m), variant: family, dir: moverDir(m) }] : [])),
    maze: of('hedge').flatMap(p => hedgeView(p, b, st.clockMs)),
    bomb: of('bomb').flatMap(p => (p.bomb ? [bombView(p.bomb)] : [])),
    shrink: storm ? stormView(storm, b, st.clockMs) : null,
  };
}
