import type { JellyBodyBalance } from '../config/gameBalance';
import { skinBody, type SkinId } from '../art/skins';

// Pure, Phaser-free D3 bouncy gummy body geometry & motion math (zero per-frame allocations).
export interface Vec2 { x: number; y: number }
export interface GulpWave { startMs: number; golden: boolean }
export interface GulpSample { boost: number; goldenGlow: number; tipPop: number }

export interface JellyBead {
  b: number;
  t: number;
  x: number;
  y: number;
  ang: number;
  r: number;
  stretchX: number;
  stretchY: number;
  goldenGlow: number;
  tipPop: number;
  manaGlow: number;
  isTip: boolean;
}

export interface JellyBodyState {
  gulps: GulpWave[];
  spine: Vec2[];
  cumDist: number[];
  beads: JellyBead[];
  count: number;
}

// Reusable scratch points for smooth spine sampling (pure synchronous use only).
const S0: Vec2 = { x: 0, y: 0 };
const S1: Vec2 = { x: 0, y: 0 };
const S2: Vec2 = { x: 0, y: 0 };
const P_CUR: Vec2 = { x: 0, y: 0 };
const P_TAN: Vec2 = { x: 0, y: 0 };
const GULP_OUT: GulpSample = { boost: 0, goldenGlow: 0, tipPop: 0 };

// BODY-JELLY-R3 creates reusable state buffers for zero-allocation per-frame bead computation.
export function createJellyBodyState(): JellyBodyState {
  return { gulps: [], spine: [], cumDist: [], beads: [], count: 0 };
}

// BODY-JELLY-R6 clears active gulp waves on run reset.
export function resetJellyBodyState(state: JellyBodyState): void {
  state.gulps.length = 0;
  state.count = 0;
}

// BODY-JELLY-R6 triggers a head->tail gulp wave when the snake eats a normal or golden mango.
export function triggerGulp(state: JellyBodyState, nowMs: number, golden: boolean, cfg: JellyBodyBalance): void {
  const g = state.gulps;
  if (g.length >= cfg.gulpMaxActive) {
    const oldest = g.shift()!;
    oldest.startMs = nowMs;
    oldest.golden = golden;
    g.push(oldest);
    return;
  }
  g.push({ startMs: nowMs, golden });
}

// BODY-JELLY-R6 drops expired gulp waves in place.
export function pruneGulps(state: JellyBodyState, nowMs: number, cfg: JellyBodyBalance): void {
  const expireMs = cfg.gulpExpireSec * 1000;
  const g = state.gulps;
  let w = 0;
  for (let i = 0; i < g.length; i++) {
    const item = g[i]!;
    if (nowMs - item.startMs <= expireMs) g[w++] = item;
  }
  g.length = w;
}

// BODY-JELLY-R6 / BODY-JELLY-R8 evaluates gulp swell boost, golden glow, and tail tip-pop at spine parameter t in [0, 1].
export function evalGulpWave(
  gulps: readonly GulpWave[],
  t: number,
  nowMs: number,
  bodyLenCells: number,
  cell: number,
  cfg: JellyBodyBalance,
  reduced: boolean,
  out: GulpSample,
): void {
  out.boost = 0;
  out.goldenGlow = 0;
  out.tipPop = 0;
  if (reduced || gulps.length === 0) return;

  const durSec = Math.min(cfg.gulpMaxDurSec, cfg.gulpBaseDurSec + bodyLenCells * cfg.gulpPerCellSec);
  const boostMax = cfg.gulpBoostFrac * cell;
  const halfW = cfg.gulpHalfWidth;
  const popDur = cfg.tipPopDurSec;

  for (let i = 0; i < gulps.length; i++) {
    const g = gulps[i]!;
    const ageSec = (nowMs - g.startMs) / 1000;
    if (ageSec >= 0 && ageSec <= durSec) {
      const wavePos = durSec > 0 ? ageSec / durSec : 1;
      const dist = Math.abs(t - wavePos);
      if (dist < halfW) {
        const k = Math.cos((dist / halfW) * Math.PI * 0.5);
        const k2 = k * k;
        const b = k2 * boostMax;
        if (b > out.boost) out.boost = b;
        if (g.golden && k2 > out.goldenGlow) out.goldenGlow = k2;
      }
    }
    const popAge = ageSec - durSec;
    if (popAge >= 0 && popAge <= popDur) {
      const p = 1 - popAge / popDur;
      if (p > out.tipPop) out.tipPop = p;
    }
  }
}

// BODY-JELLY-R7 / BODY-JELLY-R8 evaluates mana-ready cyan sheen alpha at spine parameter t in [0, 1].
export function evalManaSheen(
  t: number,
  timeSec: number,
  manaReady: boolean,
  reduced: boolean,
  cfg: JellyBodyBalance,
): number {
  if (!manaReady || reduced) return 0;
  const manaWave = (timeSec * cfg.manaSpeed) % cfg.manaPeriod;
  const dist = Math.abs(t - manaWave);
  if (dist >= cfg.manaHalfWidth) return 0;
  return (1 - dist / cfg.manaHalfWidth) * cfg.manaAlpha;
}

// BODY-JELLY-R3 samples a polyline by arc-length distance (clamped to [0, totalLen]).
export function sampleSpineAt(
  spine: readonly Vec2[],
  cumDist: readonly number[],
  spineCount: number,
  dist: number,
  out: Vec2,
): void {
  if (spineCount <= 0) { out.x = 0; out.y = 0; return; }
  if (spineCount === 1 || dist <= 0) {
    out.x = spine[0]!.x; out.y = spine[0]!.y;
    return;
  }
  const total = cumDist[spineCount - 1]!;
  if (dist >= total || total <= 0) {
    const last = spine[spineCount - 1]!;
    out.x = last.x; out.y = last.y;
    return;
  }
  let seg = 0;
  while (seg < spineCount - 2 && cumDist[seg + 1]! < dist) seg++;
  const d0 = cumDist[seg]!;
  const d1 = cumDist[seg + 1]!;
  const span = d1 - d0;
  const f = span > 0 ? (dist - d0) / span : 0;
  const a = spine[seg]!;
  const b = spine[seg + 1]!;
  out.x = a.x + (b.x - a.x) * f;
  out.y = a.y + (b.y - a.y) * f;
}

// BODY-JELLY-R3 3-point weighted smooth spine sampler (rounds 90-degree grid turns like the D3 mockup).
export function sampleSpineSmooth(
  spine: readonly Vec2[],
  cumDist: readonly number[],
  spineCount: number,
  dist: number,
  smoothPx: number,
  out: Vec2,
): void {
  sampleSpineAt(spine, cumDist, spineCount, dist - smoothPx, S0);
  sampleSpineAt(spine, cumDist, spineCount, dist, S1);
  sampleSpineAt(spine, cumDist, spineCount, dist + smoothPx, S2);
  out.x = S0.x * 0.25 + S1.x * 0.5 + S2.x * 0.25;
  out.y = S0.y * 0.25 + S1.y * 0.5 + S2.y * 0.25;
}

// BODY-JELLY-R3 / BODY-JELLY-R4 / BODY-JELLY-R5 / BODY-JELLY-R8 computes all capsule beads into state.beads in place.
export function computeJellyBeads(
  state: JellyBodyState,
  spinePoints: readonly Vec2[],
  spineCount: number,
  cell: number,
  timeMs: number,
  skin: SkinId,
  cfg: JellyBodyBalance,
  reduced: boolean,
  manaReady: boolean,
): number {
  if (spineCount <= 0) { state.count = 0; return 0; }

  pruneGulps(state, timeMs, cfg);

  // Build cumulative arc lengths without allocation
  const cum = state.cumDist;
  cum[0] = 0;
  for (let i = 1; i < spineCount; i++) {
    const a = spinePoints[i - 1]!;
    const b = spinePoints[i]!;
    cum[i] = cum[i - 1]! + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const totalLen = cum[spineCount - 1]!;
  const bodyLenCells = cell > 0 ? totalLen / cell : 0;
  const beadCount = Math.max(cfg.minBeads, Math.round(bodyLenCells * cfg.beadsPerCell));

  const timeSec = timeMs / 1000;
  const baseR = cell * cfg.baseRadiusFrac;
  const smoothPx = cell * cfg.smoothCells;
  const tanStepPx = cell * cfg.tangentStepCells;
  const skinSpec = skinBody(skin);
  const wagAmpPx = skinSpec.wagAmpFrac * cell;
  const wagFreq = skinSpec.wagFreq;
  const taperSpan = Math.max(1e-6, 1 - cfg.taperStartT);
  const wagSpan = Math.max(1e-6, 1 - cfg.wagStartT);

  const beads = state.beads;
  for (let b = 0; b < beadCount; b++) {
    let bd = beads[b];
    if (!bd) {
      bd = { b: 0, t: 0, x: 0, y: 0, ang: 0, r: 0, stretchX: 1, stretchY: 1, goldenGlow: 0, tipPop: 0, manaGlow: 0, isTip: false };
      beads[b] = bd;
    }
    const t = beadCount > 1 ? b / (beadCount - 1) : 0;
    const d = t * totalLen;
    sampleSpineSmooth(spinePoints, cum, spineCount, d, smoothPx, P_CUR);

    // Head-facing tangent (d decreases toward head)
    let dx = 0;
    let dy = 0;
    if (d > 0) {
      sampleSpineSmooth(spinePoints, cum, spineCount, Math.max(0, d - tanStepPx), smoothPx, P_TAN);
      dx = P_TAN.x - P_CUR.x;
      dy = P_TAN.y - P_CUR.y;
    }
    if (dx === 0 && dy === 0) {
      sampleSpineSmooth(spinePoints, cum, spineCount, Math.min(totalLen, d + tanStepPx), smoothPx, P_TAN);
      dx = P_CUR.x - P_TAN.x;
      dy = P_CUR.y - P_TAN.y;
    }
    const len = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);

    let x = P_CUR.x;
    let y = P_CUR.y;

    // BODY-JELLY-R5 per-skin tail wag (disabled in Reduce Motion)
    if (!reduced && t > cfg.wagStartT) {
      const k = (t - cfg.wagStartT) / wagSpan;
      const nx = -dy / len;
      const ny = dx / len;
      const wag = Math.sin(timeSec * wagFreq - k * cfg.wagPhase) * k * k * wagAmpPx;
      x += nx * wag;
      y += ny * wag;
    }

    // BODY-JELLY-R3 quadratic tail taper
    let r = baseR;
    if (t > cfg.taperStartT) {
      const k = (t - cfg.taperStartT) / taperSpan;
      r = baseR * (1 - cfg.taperAmount * k * k);
    }

    // BODY-JELLY-R4 bouncy gummy squash & stretch (disabled in Reduce Motion)
    let stretchX = cfg.baseStretchX;
    let stretchY = cfg.baseStretchY;
    if (!reduced) {
      const wave = Math.sin(timeSec * cfg.bounceFreq - b * cfg.bouncePhase);
      stretchX += wave * cfg.bounceAmpX;
      stretchY -= wave * cfg.bounceAmpY;
    }

    // BODY-JELLY-R6 full head->tail gulp wave
    evalGulpWave(state.gulps, t, timeMs, bodyLenCells, cell, cfg, reduced, GULP_OUT);
    if (GULP_OUT.boost > 0) r += GULP_OUT.boost;

    bd.b = b;
    bd.t = t;
    bd.x = x;
    bd.y = y;
    bd.ang = ang;
    bd.r = r;
    bd.stretchX = stretchX;
    bd.stretchY = stretchY;
    bd.goldenGlow = GULP_OUT.goldenGlow;
    bd.tipPop = GULP_OUT.tipPop;
    bd.manaGlow = evalManaSheen(t, timeSec, manaReady, reduced, cfg);
    bd.isTip = t > cfg.tipStartT;
  }

  state.count = beadCount;
  return beadCount;
}
