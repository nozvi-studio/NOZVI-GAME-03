// BOARD-ART-R4 R13 R14 rolling coconuts and their lanes.
import type { CoconutView, SimSnapshot } from '../../../core';
import { pathDirs } from '../../render/movers';
import { newPulse, telegraphPulse } from '../../render/telegraph';
import { artPose, type ArtCtx, type ArtPose } from './pose';

const SCRATCH = newPulse(), TURN = 2 * Math.PI;
const WAVE_MIN = 0.75; // the light that runs along a warning lane never dims a chevron below this share
const at = (c: { x: number; y: number }): string => `${c.x},${c.y}`;

function lanePoses(c: CoconutView, lit: ReadonlySet<string>, ctx: ArtCtx): ArtPose[] {
  const { cfg, reduced, tel } = ctx, warn = c.state === 'warn', dirs = pathDirs(c.path);
  const p = warn ? telegraphPulse(c.warnMs - c.t, c.warnMs, tel.cfg, reduced, SCRATCH) : null, size = cfg.laneSize * (p?.scale ?? 1);
  const from = c.cell ? c.path.findIndex(q => q.x === c.cell!.x && q.y === c.cell!.y) : 0;
  return c.path.flatMap((q, i) => {
    if (i < from || (!warn && lit.has(at(q)))) return []; // the coconut has passed, or a warning lane crosses here
    const wave = reduced ? 1 : WAVE_MIN + (1 - WAVE_MIN) * (0.5 + 0.5 * Math.cos((i / cfg.laneWaveCells - c.t / cfg.laneWaveMs) * TURN));
    const alpha = p ? (p.urgent ? 1 : p.alpha) * wave : cfg.laneRestAlpha;
    const rotation = Math.atan2(dirs[i]!.y, dirs[i]!.x);
    return [artPose(warn ? 'lane_warn' : 'lane_rest', q.x, q.y, size, { rotation, alpha, layer: 'ground' })];
  });
}

function coconutPoses(c: CoconutView, timeMs: number, ctx: ArtCtx): ArtPose[] {
  if (!c.cell || c.state === 'warn') return [];
  const { cfg, reduced } = ctx, { x, y } = c.cell;
  const i = Math.max(0, c.path.findIndex(q => q.x === x && q.y === y)), d = pathDirs(c.path)[i]!;
  const shell = artPose('coconut_shell', x, y, cfg.coconutSize), face = cfg.coconutSize * cfg.faceSize;
  if (reduced) return [shell, artPose('coconut_face', x, y, face)];
  return [
    artPose('coconut_trail', x - d.x * cfg.trailBack, y - d.y * cfg.trailBack, cfg.trailSize,
      { rotation: Math.atan2(d.y, d.x), alpha: cfg.trailAlpha }),
    { ...shell, rotation: (timeMs / cfg.turnMs) % 1 * TURN * (d.x || d.y) },
    artPose(timeMs % cfg.blinkEveryMs < cfg.blinkMs ? 'coconut_blink' : 'coconut_face', x, y, face),
  ];
}

export function moverPoses(s: SimSnapshot, ctx: ArtCtx): ArtPose[] {
  const { coconut } = s.families;
  if (coconut.length === 0) return [];
  const lit = new Set(coconut.filter(c => c.state === 'warn').flatMap(c => c.path.map(at)));
  return [...coconut.flatMap(c => lanePoses(c, lit, ctx)), ...coconut.flatMap(c => coconutPoses(c, s.timeMs, ctx))];
}
