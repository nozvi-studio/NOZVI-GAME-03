// BOARD-ART-R3..R7 R13 R14 the garden of levels 26-30: hedges, the storm ring and the bombs with their blast.
import type { BombView, Cell, HazardView, ShrinkView, SimSnapshot } from '../../../core';
import { bombDigit } from '../../render/blasts';
import { hazardKey, newPulse, telegraphPulse, type Pulse } from '../../render/telegraph';
import type { BoardArtFrame } from './frames';
import { artPose, type ArtCtx, type ArtPose } from './pose';

const SCRATCH = newPulse(), QUARTER = Math.PI / 2;
const FACE_EVERY = 3; // BOARD-ART-R9 a calm wall: the middle one of three cubes has a face
const DIGITS = ['digit_1', 'digit_2', 'digit_3'] as const;

const pulseOf = (leftMs: number, warnMs: number, { tel, reduced }: ArtCtx): Pulse => telegraphPulse(leftMs, warnMs, tel.cfg, reduced, SCRATCH);
const warnPose = (frame: BoardArtFrame, c: Cell, p: Pulse, ctx: ArtCtx, o: Partial<ArtPose> = {}): ArtPose =>
  artPose(frame, c.x, c.y, ctx.cfg.warnSize * p.scale, { alpha: p.urgent ? 1 : p.alpha, ...o });
/** BOARD-ART-R3 it cannot kill any more: smaller and pale at once, then gone. */
const fadePose = (frame: BoardArtFrame, c: Cell, left: number, { cfg, reduced }: ArtCtx): ArtPose => {
  const k = reduced ? 1 : Math.min(1, Math.max(0, left));
  return artPose(frame, c.x, c.y, cfg.storm.blockSize * cfg.snipCrumbleSize * k, { alpha: cfg.fadeAlpha * k });
};

function hedgePoses(h: HazardView, ctx: ArtCtx): ArtPose[] {
  const { cfg, crumbleMs, tel } = ctx, p = pulseOf(h.state === 'warn' ? h.warnMs - h.t : 0, h.warnMs, ctx);
  const beat = ctx.reduced ? 1 : tel.beat(hazardKey(h));
  return h.cells.map((c, i) => {
    const frame = i % FACE_EVERY === 1 ? 'hedge_face' : 'hedge_block';
    if (h.state === 'crumble') return fadePose(frame, c, 1 - h.t / crumbleMs, ctx);
    return c.on ? artPose(frame, c.x, c.y, cfg.storm.blockSize * beat) : warnPose('hedge_warn', c, p, ctx);
  });
}

/** The arrow of `ring_warn` points down; every side of the ring turns it into the board. */
function inward(c: Cell, last: number): number {
  if (c.y === 0) return 0;
  if (c.y === last) return 2 * QUARTER;
  return c.x === 0 ? -QUARTER : QUARTER;
}
function ringPoses(r: ShrinkView, ctx: ArtCtx): ArtPose[] {
  const { cfg, crumbleMs, tel } = ctx, last = Math.max(...r.cells.map(c => c.y));
  const p = pulseOf(r.state === 'warn' ? r.leftMs : 0, tel.warnMs.shrink, ctx), beat = ctx.reduced ? 1 : tel.beat('r');
  return r.cells.map(c => {
    if (r.state === 'fade') return fadePose('ring_block', c, r.leftMs / crumbleMs, ctx);
    if (c.on) return artPose('ring_block', c.x, c.y, cfg.storm.blockSize * beat);
    return warnPose((c.x + c.y) % 2 ? 'ring_edge' : 'ring_warn', c, p, ctx, { rotation: inward(c, last) }); // every second cell has the arrow
  });
}

function bombPoses(b: BombView, s: SimSnapshot, ctx: ArtCtx): ArtPose[] {
  const { tel, reduced } = ctx, cfg = ctx.cfg.storm, { x, y } = b;
  if (b.state === 'warn') return [warnPose('bomb_warn', b, pulseOf(b.leftMs, tel.warnMs.bomb, ctx), ctx)];
  const arms = b.area.filter(c => c.x !== x || c.y !== y);
  const flame = (c: Cell, rotation: number): ArtPose => artPose('blast_arm', c.x, c.y, cfg.armSize, { rotation, layer: 'top' });
  if (b.state === 'active') return [ // BOARD-ART-R3 every cell of the cross is full from the first moment
    ...arms.map(c => flame(c, c.y === y ? 0 : QUARTER)), flame(b, 0), flame(b, QUARTER), // the arms meet under the star
    artPose('blast_core', x, y, cfg.coreSize, { layer: 'top' }),
  ];
  const p = pulseOf(b.leftMs, tel.warnMs.bombCount, ctx), areaAlpha = p.urgent ? 1 : p.alpha, panic = b.leftMs <= cfg.panicMs;
  const swell = panic && !reduced ? 1 + cfg.swell * (1 + Math.sin(s.timeMs / cfg.swellMs)) / 2 : 1;
  const size = cfg.bombSize * swell * (reduced ? 1 : tel.beat(`b:${b.id}`));
  const part = (frame: BoardArtFrame, k = 1, o: Partial<ArtPose> = {}): ArtPose => artPose(frame, x, y, size * k, o);
  const digit = Math.min(DIGITS.length, Math.max(1, bombDigit(b.leftMs)));
  const flicker = reduced ? 1 : 1 + cfg.sparkFlicker * Math.sin(s.timeMs / cfg.sparkMs);
  return [
    ...arms.map(c => artPose(panic ? 'bomb_area_hot' : 'bomb_area', c.x, c.y, cfg.areaSize, { alpha: areaAlpha, layer: 'ground' })),
    part(panic ? 'bomb_hot' : 'bomb_body'), part(panic ? 'bomb_panic' : 'bomb_calm'),
    part('bomb_spark', cfg.sparkSize * flicker, { x: x + cfg.sparkX * size, dy: -cfg.sparkY * size }),
    artPose(DIGITS[digit - 1]!, x + cfg.digitX, y, cfg.digitSize * (reduced ? 1 : tel.beat(`bd:${b.id}`)), { dy: cfg.digitY }),
  ];
}

export const stormPoses = (s: SimSnapshot, ctx: ArtCtx): ArtPose[] => [
  ...s.hazards.filter(h => h.type === 'maze').flatMap(h => hedgePoses(h, ctx)),
  ...(s.families.shrink ? ringPoses(s.families.shrink, ctx) : []),
  ...s.families.bomb.flatMap(b => bombPoses(b, s, ctx)),
];
