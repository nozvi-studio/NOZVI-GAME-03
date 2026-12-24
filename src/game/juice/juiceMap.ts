import type { Balance, BoardSize, SkillId } from '../../core';
import type { SfxName } from '../audio/synthVoice';
import type { BoardVisual, ColorId, JuiceCtx, JuiceCue, JuiceInput, ScreenVisual } from './types';

const SKILL_SFX: Record<SkillId, SfxName> = { slowmo: 'skillSlowmo', tailSnip: 'skillSnip', shield: 'skillShield', mangoRain: 'skillRain' };
const SKILL_COLOR: Record<SkillId, ColorId> = { slowmo: 'slowmo', tailSnip: 'tailSnip', shield: 'shield', mangoRain: 'mangoRain' };

export interface DeathTimeline { shakeMs: number; flashMs: number; cardInMs: number; totalMs: number; skipLockMs: number }
/** P3a-R7 death sequence timing; total <= 1.5 s is enforced by parseBalance. */
export function deathTimeline(b: Balance, reduced: boolean): DeathTimeline {
  const d = b.juice.death, r = b.juice.reduced;
  return { shakeMs: reduced ? 0 : d.shakeMs, flashMs: reduced ? r.softMs : d.flashMs, cardInMs: d.cardInMs,
    totalMs: reduced ? r.deathTotalMs : d.totalMs, skipLockMs: d.skipLockMs };
}
/** P3a-R8 banner entrance: slide + scale normally, a soft fade when reduced. */
export function bannerMotion(b: Balance, reduced: boolean): { inMs: number; slidePx: number; scaleFrom: number } {
  const n = b.juice.banner;
  return reduced ? { inMs: b.juice.reduced.softMs, slidePx: 0, scaleFrom: 1 } : { inMs: n.inMs, slidePx: n.slidePx, scaleFrom: n.scaleFrom };
}
/** P3a-R11 drop the oldest items so `list.length <= max`. */
export function trimOldest<T>(list: T[], max: number): void { if (list.length > max) list.splice(0, list.length - max); }

/** MOT-3 one bump per HUD target per batch: keep the first position, with the largest scale (R10 and a level-up can both bump the level bar). */
export function dedupeBumps(list: readonly ScreenVisual[]): ScreenVisual[] {
  const out: ScreenVisual[] = [];
  for (const v of list) {
    if (v.kind !== 'barBump') { out.push(v); continue; }
    const i = out.findIndex(o => o.kind === 'barBump' && o.target === v.target);
    if (i < 0) out.push(v);
    else if (v.scale > (out[i] as Extract<ScreenVisual, { kind: 'barBump' }>).scale) out[i] = v;
  }
  return out;
}
const boardCentre = (g: BoardSize): { x: number; y: number } => ({ x: (g.cols - 1) / 2, y: (g.rows - 1) / 2 });

/** Derived inputs read their cells from the current snapshot, so they are always on the current grid (see derived.ts). */
const DERIVED: ReadonlySet<JuiceInput['type']> = new Set(['checkpointUnlocked', 'landedAt', 'turned', 'mangoSpawned']);
/**
 * GRID-R3 grid of each input of a batch: sim events emitted before a boardResized hold old-grid coordinates,
 * so walk back from the current grid and undo each resize (old = new - 2 * offset).
 */
export function inputGrids(list: readonly JuiceInput[], current: BoardSize): BoardSize[] {
  const out: BoardSize[] = new Array<BoardSize>(list.length);
  let g = current;
  for (let i = list.length - 1; i >= 0; i--) {
    const ev = list[i]!;
    out[i] = DERIVED.has(ev.type) ? current : g;
    if (ev.type === 'boardResized') g = { cols: ev.cols - 2 * ev.offset, rows: ev.rows - 2 * ev.offset };
  }
  return out;
}

/** GRID-R3 move the cell-positioned visuals of a cue by k cells (emit grid -> current grid, k = (current.cols - emit.cols) / 2). */
export function toGrid(list: readonly BoardVisual[], k: number): readonly BoardVisual[] {
  if (k === 0) return list;
  return list.map(v => ('x' in v ? { ...v, x: v.x + k, y: v.y + k } : v));
}

// P3a-R1..R9 one event -> one cue; reduced motion and settings are applied here so they are unit-tested.
export function mapJuice(ev: JuiceInput, ctx: JuiceCtx): JuiceCue {
  const j = ctx.balance.juice, r = ctx.reduced, cap = j.reduced.flashAlphaMax, soft = j.reduced.softMs, e = j.events;
  const grid = ctx.board ?? ctx.balance.board; // GRID-R3
  const cue: JuiceCue = { board: [], screen: [], sounds: [], haptic: null, death: null };
  const board = (v: BoardVisual): void => { cue.board.push(v); };
  const screen = (v: ScreenVisual): void => { cue.screen.push(v); };
  const burst = (x: number, y: number, color: ColorId, key: keyof typeof j.bursts): void => {
    if (!r) board({ kind: 'burst', x, y, color, ...j.bursts[key] });
  };
  switch (ev.type) {
    case 'ate': // P3a-R1
      burst(ev.x, ev.y, ev.golden ? 'gold' : 'food', ev.golden ? 'golden' : 'eat');
      board({ kind: 'floatText', x: ev.x, y: ev.y, points: ev.points, big: ev.golden });
      if (!r) { board({ kind: 'gulp' }); screen({ kind: 'barBump', target: 'score', scale: j.barBump.scale, ms: j.barBump.ms }); }
      cue.sounds = [ev.golden ? 'golden' : 'eat']; cue.haptic = j.haptics.eatMs; break;
    case 'orbEaten': // P3a-R2
      if (!r) {
        screen({ kind: 'sparks', from: { x: ev.x, y: ev.y }, cols: grid.cols, count: j.orb.sparkCount, ms: j.orb.sparkMs, staggerMs: j.orb.sparkStaggerMs, color: 'orb' });
        screen({ kind: 'barBump', target: 'energyBar', scale: j.orb.barBumpScale, ms: j.barBump.ms });
      }
      cue.sounds = ['orb']; cue.haptic = j.haptics.orbMs; break;
    case 'skillUsed': { // P3a-R3 (Slow-mo tint is drawn by the board and HUD layers, U2-2)
      const color = SKILL_COLOR[ev.skill];
      if (!r) {
        screen({ kind: 'flash', color, alpha: j.skill.flashAlpha, ms: j.skill.flashMs });
        screen({ kind: 'iconPop', slot: ev.slot, color, scale: j.skill.iconPopScale, ms: j.skill.iconPopMs });
      }
      if (ev.skill === 'shield') board({ kind: 'tint', color, alpha: j.skill.tintAlpha, fadeMs: j.skill.tintFadeMs, ms: ctx.balance.skills.shield.durationMs });
      cue.sounds = [SKILL_SFX[ev.skill]]; cue.haptic = j.haptics.castMs; break;
    }
    case 'skillEnded': if (ev.skill === 'shield') board({ kind: 'tintEnd', fadeMs: j.skill.tintFadeMs }); break;
    case 'skillRejected': if (ev.reason !== 'empty') cue.sounds = ['nope']; break;
    case 'levelUp': // P3a-R4 / P3a-R5
      if (!r) board({ kind: 'snakePop', ms: j.level.popMs });
      board({ kind: 'levelGlow', alpha: r ? cap : j.level.glowAlpha, ms: r ? soft : j.level.glowMs });
      if (ev.biomeChanged) board({ kind: 'biomeSweep', biome: ev.biome, alpha: r ? cap : j.biome.sweepAlpha, ms: r ? soft : j.biome.sweepMs, sweep: !r });
      if (!r) screen({ kind: 'barBump', target: 'levelBar', scale: j.barBump.scale, ms: j.barBump.ms });
      cue.sounds = [ev.biomeChanged ? 'biome' : 'level'];
      cue.haptic = ev.biomeChanged ? j.haptics.biomeMs : j.haptics.level; break;
    case 'checkpointUnlocked': // P3a-R6 (derived by the player from save growth; not a sim event)
      screen({ kind: 'flagPlant', level: ev.level, ms: r ? 0 : j.checkpoint.flagMs });
      cue.sounds = ['checkpoint']; cue.haptic = j.haptics.checkpointMs; break;
    case 'died': // P3a-R7 X eyes are the capy's own dead pose (GameScene)
      burst(ev.x, ev.y, 'snake', 'death');
      if (!r) board({ kind: 'shake', amplitudePx: j.death.shakePx, ms: j.death.shakeMs });
      screen({ kind: 'deathFlash', alpha: r ? cap : j.death.flashAlpha, ms: r ? soft : j.death.flashMs, vignette: !r });
      cue.sounds = ['die']; cue.haptic = j.haptics.deathMs; cue.death = { cause: ev.cause }; break;
    case 'rotted': burst(ev.x, ev.y, 'rock', 'rot'); cue.sounds = ['rot']; break;
    case 'dust': burst(ev.x, ev.y, 'rock', 'dust'); break;
    case 'landed': cue.sounds = ['land']; break;
    case 'rampEnded': // MOT-3-R10 "GO" cue
      if (r) screen({ kind: 'flash', color: 'food', alpha: cap, ms: soft });
      else {
        screen({ kind: 'flash', color: 'food', alpha: e.goFlashAlpha, ms: e.goFlashMs });
        board({ kind: 'snakePop', ms: j.level.popMs });
        screen({ kind: 'barBump', target: 'levelBar', scale: j.barBump.scale, ms: j.barBump.ms });
      }
      cue.sounds = ['go']; break;
    case 'shieldBroke': // MOT-3-R6
      board({ kind: 'tintEnd', fadeMs: j.skill.tintFadeMs });
      if (r) screen({ kind: 'flash', color: 'shield', alpha: cap, ms: soft });
      else {
        board({ kind: 'burst', x: ev.x, y: ev.y, color: 'shield', count: e.shieldBreakBurst, speed: j.bursts.eat.speed, lifeMs: e.shieldBurstLifeMs });
        board({ kind: 'ringPulse', x: ev.x, y: ev.y, color: 'shield', scale: e.ringScale, ms: e.ringMs });
        board({ kind: 'shake', amplitudePx: j.death.shakePx * e.shieldShakeFactor, ms: e.shieldShakeMs });
        if (ctx.shieldSlot != null) screen({ kind: 'iconPop', slot: ctx.shieldSlot, color: 'shield', scale: j.skill.iconPopScale, ms: j.skill.iconPopMs });
      }
      cue.sounds = ['shieldBreak']; break;
    case 'skillUnlocked': { // MOT-3-R7 (the unlock banner stays as it is)
      const color = SKILL_COLOR[ev.skill];
      if (!r) {
        if (ev.slot !== null) screen({ kind: 'iconPop', slot: ev.slot, color, scale: j.skill.iconPopScale * e.unlockPopFactor, ms: j.skill.iconPopMs + e.unlockExtraMs });
        screen({ kind: 'sparks', from: boardCentre(grid), cols: grid.cols, count: j.orb.sparkCount, ms: j.orb.sparkMs, staggerMs: j.orb.sparkStaggerMs, color });
      }
      cue.sounds = ['unlock']; break;
    }
    case 'runWon': { // MOT-3-R8 plays once and must finish inside the run-over hold (validator: winGlowMs <= juice.death.totalMs)
      if (r) board({ kind: 'levelGlow', alpha: cap, ms: soft });
      else {
        const { cols, rows } = grid, g = j.bursts.golden;
        board({ kind: 'levelGlow', alpha: j.level.glowAlpha, ms: e.winGlowMs });
        if (ctx.head) board({ kind: 'burst', x: ctx.head.x, y: ctx.head.y, color: 'gold', count: e.winBurstCount, speed: g.speed, lifeMs: g.lifeMs });
        for (const [x, y] of [[0, 0], [cols - 1, 0], [0, rows - 1], [cols - 1, rows - 1]] as const)
          board({ kind: 'burst', x, y, color: 'gold', count: e.winCornerBurst, speed: g.speed, lifeMs: g.lifeMs });
        board({ kind: 'snakePop', ms: j.level.popMs });
        screen({ kind: 'flash', color: 'gold', alpha: j.skill.flashAlpha, ms: j.skill.flashMs });
      }
      cue.sounds = ['victory']; break; // AUD-R15
    }
    case 'landedAt': // MOT-3-R9 cells were derived from the snapshot (derived.ts landedCells); the 'land' sound is on the sim event
      if (!r) {
        for (const c of ev.cells.slice(0, e.landCellsMax))
          board({ kind: 'burst', x: c.x, y: c.y, color: 'rock', count: e.landDust, speed: j.bursts.dust.speed, lifeMs: j.bursts.dust.lifeMs });
        if (e.landShakeFamilies[ev.hazardType]) board({ kind: 'shake', amplitudePx: e.landShakePx, ms: e.landShakeMs });
      }
      break;
    case 'mangoSpawned': // MOT-3-R11 (a golden mango skips the puff: its sparkle, R13, marks it)
      if (!r && !ev.golden) board({ kind: 'burst', x: ev.x, y: ev.y, color: 'food', count: e.spawnPuffCount, speed: j.bursts.eat.speed, lifeMs: e.spawnPuffLifeMs });
      break;
    case 'turned': // MOT-3-R12
      if (!r) board({ kind: 'turnTilt', dx: ev.dx, dy: ev.dy, deg: e.turnTiltDeg, ms: e.turnMs });
      break;
    default: break;
  }
  if (!ctx.sound) cue.sounds = [];     // P3a-R9
  if (!ctx.haptics) cue.haptic = null; // P3a-R9
  return cue;
}
