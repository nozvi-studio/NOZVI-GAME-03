// src/core/hazards/fixedTerrain.ts - MEC-019 fixed terrain family: live cells of the current template.
import type { Balance } from '../balance';
import { blueprintLayout, layoutPieces, startLane } from '../blueprint';
import { boardSize } from '../board';
import { breachCells, diffLayout } from '../fixedTerrain';
import { placeMango } from '../mango';
import { rngFrom } from '../rng';
import type { FixedTerrainCell, HazardFamily, SimSnapshot, SimState, StepCtx } from '../types';
import { directorOn } from '../level';
import { clearPieces, joinPieces } from './pieces';
import { reservedByFamilies } from './queries';
import { families } from './families';

const at = (s: SimState, x: number, y: number): FixedTerrainCell | undefined =>
  s.families.fixedTerrain.cells.find(c => c.x === x && c.y === y);

const mangoOn = (s: SimState, x: number, y: number): boolean =>
  (!!s.mango && s.mango.x === x && s.mango.y === y) || s.rainMangoes.some(m => m.x === x && m.y === y);

// BP-R4 (MEC-019-R3) the start level's layout (every stage up to it) is solid before the first step, also for a checkpoint start.
// BP-R7 all blueprint kinds share the terrain lifecycle.
export function applyStartTerrain(s: SimState, b: Balance): void {
  if (!b.terrainSet) return;
  const l = blueprintLayout(b.terrainSet, b, s.level, s.terrainSeed);
  // BP-R12 (owner 2026-12-03) the lane is only checked on run-start levels; a start anywhere else (debug, editor Play) skips lane tiles,
  // which then arrive later through the normal warn path (BP-R5).
  const lane = new Set(startLane(b, boardSize(b, s.level).cols).map(c => `${c.x},${c.y}`));
  s.families.fixedTerrain = { templateId: l.id, variant: 0,
    cells: l.tiles.filter(c => !lane.has(`${c.x},${c.y}`)).map(c => ({ ...c, state: 'solid' as const, leftMs: 0 })) };
  if (!b.director.enabled) joinPieces(s, layoutPieces(b.terrainSet, b, s.level, s.terrainSeed), b); // HM-R4
}

// MEC-019-R9 presentation view; the name comes from the biome blueprint in the balance.
export function fixedTerrainSnapshot(s: SimState, b: Balance): SimSnapshot['fixedTerrain'] {
  const st = s.families.fixedTerrain;
  return { name: b.terrainSet?.blueprints.find(x => `b${x.biome}` === st.templateId)?.name ?? null, cells: st.cells.map(c => ({ ...c })) };
}

// BP-R7 only R/F kill; ice is a BFS wall until crumble, mud never is; every cell is reserved.
export const fixedTerrain: HazardFamily = {
  key: 'fixedTerrain', cause: 'terrain', capClass: 'none', maxActiveKey: null, breakable: true,
  spawn: () => null,
  // MEC-019-R4 crumbling cells disappear; a warning cell turns solid when its time is over and the cell is clear (FT-7).
  update(s, ctx) {
    const st = s.families.fixedTerrain;
    if (st.cells.every(c => c.state === 'solid')) return;
    const others = families().filter(f => f.key !== 'fixedTerrain');
    st.cells = st.cells.filter(c => {
      if (c.state === 'solid') return true;
      if (c.leftMs > 0) c.leftMs -= 1;
      if (c.leftMs > 0) return true;
      if (c.state === 'crumble') return false;
      if (!ctx.snakeOn(c.x, c.y) && !mangoOn(s, c.x, c.y) && !reservedByFamilies(s, c.x, c.y, others)) c.state = 'solid';
      return true;
    });
  },
  // Intentional no-op: a Shield hit on fixed terrain goes through the breach branch in resolveHeadCell (MEC-019-R6), never the generic branch; onBreak exists only because the registry requires it on every breakable family (MEC-006-R24).
  onBreak() { /* no-op */ },
  snapshot: s => structuredClone(s.families.fixedTerrain),
  solidAt: (s, x, y) => { const c = at(s, x, y); return c?.state === 'solid' && (c.kind === 'R' || c.kind === 'F'); },
  bfsWallAt: (s, x, y) => { const c = at(s, x, y); return !!c && c.state !== 'crumble' && c.kind !== 'M'; },
  tileAt: (s, x, y) => {
    const c = at(s, x, y);
    return c?.state === 'solid' ? c.kind === 'I' ? 'ice' : c.kind === 'M' ? 'mud' : null : null;
  },
  reservedAt: (s, x, y) => !!at(s, x, y),
  count: s => s.families.fixedTerrain.cells.length,
};

// BP-R6 at a biome change, before the grid grows: every terrain cell crumbles and the blueprint id is dropped.
export function clearTerrain(s: SimState, b: Balance, ctx: StepCtx): void {
  if (!b.terrainSet) return;
  clearPieces(s, b); // HM-R10
  const st = s.families.fixedTerrain;
  st.cells = st.cells.map(c => c.state === 'crumble' ? c : { ...c, state: 'crumble' as const, leftMs: b.hazard.crumbleMs });
  ctx.emit({ type: 'terrainChanged', templateId: st.templateId ?? '', name: '', variant: 0, newTemplate: false, cleared: true });
  st.templateId = null;
}

// BP-R5 / MEC-019-R4 called from the level-up chain: diff the live cells against the new level's layout (stages only add inside a biome).
// BP-R7 I/M additions warn through the same lifecycle as R/F.
export function changeTerrain(s: SimState, b: Balance, ctx: StepCtx): void {
  if (!b.terrainSet) return;
  const st = s.families.fixedTerrain, next = blueprintLayout(b.terrainSet, b, s.level, s.terrainSeed);
  const live = st.cells.filter(c => c.state !== 'crumble'), d = diffLayout(live, next.tiles);
  const joined = directorOn(b, ctx) ? [] : joinPieces(s, layoutPieces(b.terrainSet, b, s.level, s.terrainSeed), b); // HM-R4
  const sameWalls = d.warn.length === 0 && d.crumble.length === 0 && next.id === st.templateId;
  if (sameWalls && joined.length === 0) return;
  const fading = st.cells.filter(c => c.state === 'crumble' && !next.tiles.some(n => n.x === c.x && n.y === c.y));
  st.cells = [...d.keep, ...fading,
    ...d.crumble.map(c => ({ ...c, state: 'crumble' as const, leftMs: b.hazard.crumbleMs })),
    ...d.warn.map(c => ({ ...c, state: 'warn' as const, leftMs: b.fixedTerrain.warnMs }))];
  const fresh = (x: number, y: number) => [...d.warn, ...joined].some(c => c.x === x && c.y === y);
  // FT-7 pickups on new cells: orbs and rain mangoes expire, the regular mango is placed again.
  s.orbs = s.orbs.filter(o => { if (!fresh(o.x, o.y)) return true; ctx.emit({ type: 'orbExpired', x: o.x, y: o.y }); return false; });
  s.rainMangoes = s.rainMangoes.filter(m => { if (!fresh(m.x, m.y)) return true; ctx.emit({ type: 'rainMangoExpired', x: m.x, y: m.y }); return false; });
  const m = s.mango, head = s.snake[0]!;
  if (m && fresh(m.x, m.y) && !(m.x === head.x && m.y === head.y)) { // a mango under the head is the one being eaten
    const from = { x: m.x, y: m.y };
    placeMango(s, b, rngFrom(s.rng));
    ctx.emit({ type: 'mangoDisplaced', from, to: s.mango ? { x: s.mango.x, y: s.mango.y } : null });
  }
  if (sameWalls) return;
  ctx.emit({ type: 'terrainChanged', templateId: next.id, name: next.name, variant: 0, newTemplate: next.id !== st.templateId });
  st.templateId = next.id; st.variant = 0;
}

// MEC-019-R6 Shield on terrain: consume the Shield, break the terrain cells in the area ahead, start invulnerability; no bonk pause.
// BP-R7 Shield breaches leave I/M cells intact and exclude them from the broken-cell event.
export function breachTerrain(s: SimState, ctx: StepCtx, x: number, y: number): void {
  const sh = ctx.balance.skills.shield, st = s.families.fixedTerrain;
  const area = breachCells(s.snake[0]!, s.dir, sh.terrainBreach.w, sh.terrainBreach.len);
  const hit = (c: FixedTerrainCell) => (c.kind === 'R' || c.kind === 'F') && area.some(a => a.x === c.x && a.y === c.y);
  const broken = st.cells.filter(c => c.state !== 'crumble' && hit(c)).map(c => ({ x: c.x, y: c.y }));
  st.cells = st.cells.filter(c => c.state === 'crumble' || !hit(c));
  s.shield = null;
  ctx.emit({ type: 'skillEnded', skill: 'shield', reason: 'consumed' });
  ctx.emit({ type: 'shieldBroke', x, y, family: 'fixedTerrain' });
  ctx.emit({ type: 'terrainBreached', cells: broken });
  s.invuln = { leftMs: sh.invulnMs };
  ctx.emit({ type: 'invulnStarted', ms: sh.invulnMs });
}
