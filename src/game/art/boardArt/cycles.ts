// BOARD-ART-R3 R5 R13 gates and spikes: resting, warning and deadly pictures.
import type { SimSnapshot } from '../../../core';
import { cellKey, newPulse, telegraphPulse } from '../../render/telegraph';
import type { BoardArtFrame } from './frames';
import { artPose, type ArtCtx, type ArtPose } from './pose';

const SCRATCH = newPulse();
const SQUASH = 0.7; // height lost per share of width won on the hit beat; keeps both above 0.90 (R3)

interface CycleCell { x: number; y: number; vis: 'down' | 'warn' | 'up'; warnLeftMs: number }
/** What a gate and a spike do not share. */
interface CycleKind { rest: BoardArtFrame; warn: BoardArtFrame; up: BoardArtFrame; upSize: number; warnMs: number; prefix: 'g' | 's' }

function cyclePose(c: CycleCell, k: CycleKind, id: number, alpha: number, timeMs: number, ctx: ArtCtx): ArtPose {
  const { cfg, reduced, tel } = ctx;
  if (c.vis === 'down') return artPose(k.rest, c.x, c.y, cfg.restSize, { alpha });
  if (c.vis === 'warn') {
    const p = telegraphPulse(c.warnLeftMs, k.warnMs, tel.cfg, reduced, SCRATCH);
    const shake = p.urgent && !reduced ? Math.sin(timeMs / cfg.urgentShakeMs) * cfg.urgentShake : 0;
    return artPose(k.warn, c.x + shake, c.y, cfg.warnSize * p.scale, { alpha });
  }
  const beat = reduced ? 1 : tel.beat(cellKey(k.prefix, id, c.x, c.y)), height = k.upSize * (1 - (beat - 1) * SQUASH);
  // It stands on the lower edge of its cell and grows upwards.
  return artPose(k.up, c.x, c.y + (1 - height) / 2, k.upSize, { scaleX: k.upSize * beat, scaleY: height, alpha });
}

export function cyclePoses(s: SimSnapshot, ctx: ArtCtx): ArtPose[] {
  const { cfg, tel } = ctx;
  const gate: CycleKind = { rest: 'gate_open', warn: 'gate_warn', up: 'gate_closed', upSize: cfg.gateSize, warnMs: tel.warnMs.gate, prefix: 'g' };
  const spike: CycleKind = { rest: 'spike_flat', warn: 'spike_warn', up: 'spike_up', upSize: cfg.spikeSize, warnMs: tel.warnMs.spike, prefix: 's' };
  return [
    ...s.families.gate.flatMap(g => g.gate.map(c => cyclePose(c, gate, g.id, g.state === 'crumble' ? cfg.fadeAlpha : 1, s.timeMs, ctx))),
    ...s.families.spike.flatMap(g => g.cells.map(c => cyclePose(c, spike, g.id, g.ending ? cfg.fadeAlpha : 1, s.timeMs, ctx))),
  ];
}
