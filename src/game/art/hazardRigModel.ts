// ANIM-HAZ-RIG-R1..R7 pure (Phaser-free) pose model for the Rigby2D rock and fence board hazards (ART-005 §11).
import type { Dir, FixedTerrainCell, HazardView } from '../../core';
import type { GameBalance } from '../config/gameBalance';

export type HazardRigKind = 'rock' | 'fence';
export type BreakSide = 'left' | 'right' | 'up' | 'down';
/** `none` = Q3 slot without an angry face; poses resolve it to a calm face (`look_l`/`look_r`/`sigh`), never a blank cube. */
export type FenceFace = 'angry' | 'puff' | 'none' | CalmFenceFace;
export type CalmFenceFace = 'look_l' | 'look_r' | 'sigh';
export type HazardRigAnim = 'warn' | 'land' | 'rise' | 'idle' | 'crumble' | `break_${BreakSide}`;

export interface HazardRigEntry { readonly kind: HazardRigKind; readonly key: string; readonly skeleton: string; readonly atlas: string }

/** ANIM-HAZ-RIG-R1 Rigby2D cache keys and asset URLs. */
export const HAZARD_RIG_REGISTRY: Record<HazardRigKind, HazardRigEntry> = {
  rock: { kind: 'rock', key: 'rig/rock', skeleton: 'rigs/rock/rock.json', atlas: 'rigs/rock/rock.atlas' },
  fence: { kind: 'fence', key: 'rig/fence', skeleton: 'rigs/fence/fence.json', atlas: 'rigs/fence/fence.atlas' },
};

/** One rig instance to show this frame. `priority` 0 = break, 1 = one-shot / warn, 2 = idle. */
export interface HazardRigPose {
  readonly key: string;
  readonly kind: HazardRigKind;
  readonly x: number;
  readonly y: number;
  readonly anim: HazardRigAnim;
  readonly timeSec: number;
  readonly alpha: number;
  readonly priority: 0 | 1 | 2;
  readonly face: FenceFace | null;
  readonly animated: boolean;
}

/** A one-shot break overlay. Shield breaks run on sim time; ANIM-HAZ-RIG-R8 death hits run on the real clock (the sim stops at death) at full alpha. */
export interface ActiveBreak {
  readonly kind: HazardRigKind; readonly x: number; readonly y: number; readonly side: BreakSide; readonly startMs: number;
  readonly clock?: 'sim' | 'real'; readonly alpha?: number;
}

/** ANIM-HAZ-RIG-R2 deterministic per-cell idle phase so neighbours never move in lockstep. */
export function cellPhaseMs(x: number, y: number, idleMs: number): number {
  const h = Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663);
  return ((h >>> 0) % 997) / 997 * idleMs;
}

const idleTimeSec = (x: number, y: number, ms: number, idleMs: number): number => ((ms + cellPhaseMs(x, y, idleMs)) % idleMs) / 1000;

/** ANIM-HAZ-RIG-R6 Q3 face rule for a fence shape of `n` cells: endpoints + every 3rd cell, max 3 faces, max 1 puffed. */
export function fenceFaces(n: number): FenceFace[] {
  const out: FenceFace[] = Array.from({ length: n }, () => 'none');
  if (n <= 0) return out;
  const picks = [0];
  if (n > 1) picks.push(n - 1);
  for (let i = 3; i < n - 1 && picks.length < 3; i += 3) picks.push(i);
  for (const i of picks) out[i] = 'angry';
  if (picks.length > 1) out[picks[picks.length === 3 ? 2 : 1]!] = 'puff';
  return out;
}

const CALM_FACES: readonly CalmFenceFace[] = ['look_l', 'look_r', 'sigh'];
/** ANIM-HAZ-RIG-R6 owner 2026-12-01: a faceless cube reads as its back, so every non-angry fence cube gets a calm face picked per cell. */
export function calmFenceFace(x: number, y: number): CalmFenceFace {
  const h = (Math.imul(x + 3, 83492791) ^ Math.imul(y + 7, 2654435761)) >>> 0;
  return CALM_FACES[h % CALM_FACES.length]!;
}

/** ANIM-HAZ-RIG-R4 the side the head came from: moving +x hits the cell's left side. */
export function breakSide(dir: Dir): BreakSide {
  if (dir.x > 0) return 'left';
  if (dir.x < 0) return 'right';
  return dir.y > 0 ? 'up' : 'down';
}

function crumblePose(key: string, kind: HazardRigKind, x: number, y: number, elapsedMs: number, b: GameBalance, face: FenceFace | null): HazardRigPose {
  const cfg = b.ui.hazardRig, k = Math.min(1, Math.max(0, elapsedMs / b.hazard.crumbleMs));
  return { key, kind, x, y, anim: 'crumble', timeSec: (k * cfg[kind].crumbleMs) / 1000, alpha: cfg.fairAlphaMax * (1 - k), priority: 1, face, animated: true };
}

/** ANIM-HAZ-RIG-R2/R3 poses for MEC-004 timed rock and fence hazards (maze hedges stay procedural). */
export function timedHazardPoses(hazards: readonly HazardView[], b: GameBalance): HazardRigPose[] {
  const cfg = b.ui.hazardRig, out: HazardRigPose[] = [];
  hazards.forEach((h, hi) => {
    if (h.type !== 'rock' && h.type !== 'fence') return;
    const kind: HazardRigKind = h.type, kc = cfg[kind];
    const faces = kind === 'fence' ? fenceFaces(h.cells.length) : null;
    const flicker = h.state === 'solid' && h.lifeMs - h.t < b.ui.hazardFlickerMs ? 0.55 + 0.45 * Math.abs(Math.sin(h.t / 90)) : 1;
    h.cells.forEach((c, ci) => {
      const key = `t${hi}:${c.x},${c.y}`, q3 = faces ? faces[ci]! : null, face = q3 === 'none' ? calmFenceFace(c.x, c.y) : q3;
      if (h.state === 'crumble') { out.push(crumblePose(key, kind, c.x, c.y, h.t, b, face)); return; }
      if (h.state === 'warn' || !c.on) {
        const ms = h.state === 'warn' ? h.t : h.warnMs;
        out.push({ key, kind, x: c.x, y: c.y, anim: 'warn', timeSec: (ms % kc.warnMs) / 1000, alpha: cfg.warnAlpha, priority: 1, face, animated: true });
        return;
      }
      const landLeft = kc.landMs - kc.landStartMs;
      if (c.ageMs < landLeft) {
        out.push({ key, kind, x: c.x, y: c.y, anim: kind === 'rock' ? 'land' : 'rise', timeSec: (kc.landStartMs + c.ageMs) / 1000, alpha: flicker, priority: 1, face, animated: true });
        return;
      }
      out.push({ key, kind, x: c.x, y: c.y, anim: 'idle', timeSec: idleTimeSec(c.x, c.y, c.ageMs - landLeft, kc.idleMs), alpha: flicker, priority: 2, face, animated: true });
    });
  });
  return out;
}

/** ANIM-HAZ-RIG-R6 MEC-019 fixed terrain: rig warn clip, idle looped from sim time `nowMs` with a per-cell phase (owner 2026-11-30), crumble. */
// BP-R7 only R/F cells produce rig poses; I/M use the tiles renderer.
export function fixedTerrainPoses(cells: readonly FixedTerrainCell[], b: GameBalance, nowMs: number): HazardRigPose[] {
  const out: HazardRigPose[] = [];
  for (const c of cells) {
    if (c.kind !== 'R' && c.kind !== 'F') continue;
    const kind: HazardRigKind = c.kind === 'R' ? 'rock' : 'fence', key = `f:${c.x},${c.y}`, face: FenceFace | null = kind === 'fence' ? calmFenceFace(c.x, c.y) : null;
    if (c.state === 'warn') {
      const ms = Math.max(0, b.fixedTerrain.warnMs - c.leftMs);
      out.push({ key, kind, x: c.x, y: c.y, anim: 'warn', timeSec: (ms % b.ui.hazardRig[kind].warnMs) / 1000, alpha: b.ui.hazardRig.warnAlpha, priority: 1, face, animated: true });
      continue;
    }
    if (c.state === 'crumble') { out.push(crumblePose(key, kind, c.x, c.y, b.hazard.crumbleMs - c.leftMs, b, face)); continue; }
    const idleMs = b.ui.hazardRig[kind].idleMs;
    out.push({ key, kind, x: c.x, y: c.y, anim: 'idle', timeSec: idleTimeSec(c.x, c.y, nowMs, idleMs), alpha: 1, priority: 2, face, animated: true });
  }
  return out;
}

/** ANIM-HAZ-RIG-R4/R3 one-shot Shield break overlays; expired ones are dropped. */
export function breakPoses(breaks: readonly ActiveBreak[], nowMs: number, b: GameBalance, realNowMs = nowMs): HazardRigPose[] {
  const cfg = b.ui.hazardRig, out: HazardRigPose[] = [];
  for (const k of breaks) {
    const t = (k.clock === 'real' ? realNowMs : nowMs) - k.startMs, dur = cfg[k.kind].breakMs;
    if (t < 0 || t >= dur) continue;
    out.push({ key: `b:${k.x},${k.y}:${k.startMs}`, kind: k.kind, x: k.x, y: k.y, anim: `break_${k.side}`, timeSec: t / 1000, alpha: k.alpha ?? cfg.fairAlphaMax, priority: 0, face: k.kind === 'fence' ? 'angry' : null, animated: true });
  }
  return out;
}

/** ANIM-HAZ-RIG-R5 keep the `maxLive` most important animated poses; the rest freeze on their idle phase frame. */
export function allocateLive(poses: readonly HazardRigPose[], maxLive: number, b?: GameBalance): HazardRigPose[] {
  const order = poses.map((p, i) => ({ p, i })).filter(e => e.p.animated).sort((a, c) => a.p.priority - c.p.priority || a.i - c.i);
  const live = new Set(order.slice(0, Math.max(0, maxLive)).map(e => e.i));
  return poses.map((p, i) => {
    if (!p.animated || live.has(i)) return p;
    if (p.priority === 0 || p.anim === 'crumble' || p.anim === 'warn') return { ...p, animated: false }; // freeze the current frame (alpha rule kept)
    const idleMs = b ? b.ui.hazardRig[p.kind].idleMs : 1000;
    return { ...p, anim: 'idle', timeSec: cellPhaseMs(p.x, p.y, idleMs) / 1000, animated: false };
  });
}
