// BOARD-ART-R3..R7 R13 R14 the patrol monsters of levels 21-30 and their routes.
// The one-eyed jelly is slow (`cat`), the peeking pot is fast (`chicken`).
import type { Cell, NpcView, SimSnapshot } from '../../../core';
import { newPulse, telegraphPulse } from '../../render/telegraph';
import type { BoardArtFrame } from './frames';
import { artPose, type ArtCtx, type ArtPose } from './pose';

const SCRATCH = newPulse(), TURN = 2 * Math.PI;
const FEET = 0.48; // the feet stand this far below the middle of the cell (tools/art/patrolLayers.py); a squash keeps them there
const PHASE_MS = 900; // monsters do not blink together
const sameCell = (a: Cell, b: Cell | undefined): boolean => a.x === b?.x && a.y === b.y;

function routePoses(n: NpcView, ctx: ArtCtx): ArtPose[] {
  const cfg = ctx.cfg.patrol;
  const dots = (frame: BoardArtFrame, size: number, alpha: number): ArtPose[] =>
    n.path.map(c => artPose(frame, c.x, c.y, size, { alpha, layer: 'ground' }));
  if (n.state !== 'warn') return dots('route_rest', cfg.routeRestSize, cfg.routeRestAlpha);
  const p = telegraphPulse(n.warnMs - n.t, n.warnMs, ctx.tel.cfg, ctx.reduced, SCRATCH);
  return dots('route_warn', cfg.routeWarnSize * p.scale, p.urgent ? 1 : p.alpha);
}

function monsterPoses(n: NpcView, s: SimSnapshot, ctx: ArtCtx): ArtPose[] {
  if (!n.cell || n.state !== 'move') return [];
  const cfg = ctx.cfg.patrol, still = ctx.reduced, { x, y } = n.cell, head = s.snake[0];
  // One hop per step: `t` runs from the moment the monster entered the cell, and stands still while it waits for the body.
  const f = still || n.t >= cfg.hopMs ? 0 : n.t / cfg.hopMs;
  const hop = Math.sin(f * Math.PI), squash = f > 0 ? cfg.squash * Math.cos(f * TURN) : 0;
  const sx = cfg.size * (1 + squash), sy = cfg.size * (1 - squash);
  const layer = (frame: BoardArtFrame, dx = 0, lift = 0, o: Partial<ArtPose> = {}): ArtPose =>
    artPose(frame, x + dx * sx, y, 1, { scaleX: sx, scaleY: sy, dy: FEET - hop * cfg.hop - (FEET + lift) * sy, ...o });
  const lookX = still || !head ? 0 : head.x - x, lookY = still || !head ? 0 : head.y - y, far = Math.hypot(lookX, lookY) || 1;
  if (n.variant === 'cat') {
    if (!still && (s.timeMs + n.id * PHASE_MS) % cfg.blinkEveryMs < cfg.blinkMs) return [layer('jelly_blink')];
    return [layer('jelly_body'), layer('jelly_pupil', lookX / far * cfg.pupilMove, -lookY / far * cfg.pupilMove), layer('jelly_lid')];
  }
  const atEnd = sameCell(n.cell, n.path[0]) || sameCell(n.cell, n.path[n.path.length - 1]);
  if (!still && atEnd && n.t < cfg.lidShutMs) return [layer('pot_body'), layer('pot_lid', 0, cfg.lidRest)];
  const flipX = lookX < 0;
  return [layer('pot_body'), layer('pot_eyes', 0, 0, { flipX }),
    layer('pot_lid', 0, cfg.lidRest + cfg.lidLift * (1 + hop * cfg.lidHop), { rotation: flipX ? cfg.lidTilt : -cfg.lidTilt })];
}

export const patrolPoses = (s: SimSnapshot, ctx: ArtCtx): ArtPose[] =>
  [...s.families.npc.flatMap(n => routePoses(n, ctx)), ...s.families.npc.flatMap(n => monsterPoses(n, s, ctx))];
