// MM-R21 / MM-R22 pure replay: time -> marble position, layer and hit flashes. No DOM, no physics.
import type { LayoutPoint, LayoutRect } from './marbleLayout';
import type { Hit, ShotResult } from './marbleSim';

export type Point = { x: number; y: number };
export interface ReplayTiming { springMs: number; laneStartMs: number; laneRunMs: number; hitFlashMs: number; timestepMs: number; settleMs: number }
export interface ReplayGeometry { lane: readonly LayoutPoint[]; laneHiddenFrom: number; pocketTopY: number; pressDip: number;
  pockets: readonly LayoutRect[]; pocketRestMargin: number; marbleRadius: number }
export type ReplayPhase = 'press' | 'lane' | 'board' | 'landed';
export interface ReplayFrame {
  phase: ReplayPhase; marble: Point; aboveFrame: boolean; springCompressed: boolean; litBumpers: number[]; litPegs: number[];
}

const segmentLengths = (path: readonly LayoutPoint[]): number[] =>
  path.map((p, i) => (i ? Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0));
// MEC-010 quadratic ease-out distance along the lane.
const laneDistance = (total: number, elapsedMs: number, durationMs: number): number => {
  const t = Math.max(0, Math.min(1, elapsedMs / durationMs));
  return total * (1 - (1 - t) ** 2);
};

// MEC-010: distance-based lane replay with quadratic ease-out, independent of DOM/physics.
export function laneRunPosition(path: readonly LayoutPoint[], elapsedMs: number, durationMs: number): Point | null {
  if (!path.length) return null;
  if (elapsedMs >= durationMs) {
    const [x, y] = path[path.length - 1];
    return { x, y };
  }
  const lengths = segmentLengths(path);
  let remaining = laneDistance(lengths.reduce((s, l) => s + l, 0), elapsedMs, durationMs);
  for (let i = 1; i < path.length; i++) {
    if (lengths[i] > 0 && remaining <= lengths[i]) {
      const f = remaining / lengths[i];
      return { x: path[i - 1][0] + (path[i][0] - path[i - 1][0]) * f, y: path[i - 1][1] + (path[i][1] - path[i - 1][1]) * f };
    }
    remaining -= lengths[i];
  }
  const last = path[path.length - 1];
  return { x: last[0], y: last[1] };
}

// MEC-010: clamp replay lookup and interpolate without inventing extra physics frames.
export function frameAtTime(frames: readonly Point[], elapsedMs: number, timestepMs: number) {
  if (!frames.length) return null;
  const frame = Math.max(0, Math.min(frames.length - 1, elapsedMs / timestepMs));
  const index = Math.floor(frame), next = Math.min(index + 1, frames.length - 1), fraction = frame - index;
  return { index, position: { x: frames[index].x + (frames[next].x - frames[index].x) * fraction,
    y: frames[index].y + (frames[next].y - frames[index].y) * fraction }, done: frame === frames.length - 1 };
}

// MM-R21: hits of one kind still flashing at elapsedMs (board time).
export function recentHits(hits: readonly Hit[], kind: Hit['kind'], elapsedMs: number, timestepMs: number, durationMs: number): Hit[] {
  return hits.filter(h => h.kind === kind && elapsedMs >= h.frame * timestepMs && elapsedMs - h.frame * timestepMs < durationMs);
}

// MEC-010: event time, rather than render cadence, controls bumper flashes and sparks.
export function recentBumperHits(hits: readonly Hit[], elapsedMs: number, timestepMs: number, durationMs: number): Hit[] {
  return recentHits(hits, 'bumper', elapsedMs, timestepMs, durationMs);
}

// MEC-010: reveal pocket replays over the frame as soon as their center reaches its top line.
export function marbleAboveFrame(marbleY: number, pocketTopY: number): boolean {
  return marbleY >= pocketTopY;
}

const boardStart = (t: ReplayTiming): number => t.laneStartMs + t.laneRunMs;

// MM-R21 total replay length in ms.
type Settling = { landedSlot?: number | null };
const settles = (shot: Settling, geo: Pick<ReplayGeometry, 'pockets'>): boolean =>
  shot.landedSlot != null && shot.landedSlot >= 0 && shot.landedSlot < geo.pockets.length;

// MM-R21 total replay length in ms; a landed shot adds the settle into its pocket.
export function replayDuration(shot: Pick<ShotResult, 'frames'> & Settling, timing: ReplayTiming, geo: Pick<ReplayGeometry, 'pockets'>): number {
  const settle = settles(shot, geo) ? timing.settleMs : 0;
  return boardStart(timing) + Math.max(0, shot.frames.length - 1) * timing.timestepMs + settle;
}

// MM-R21 / MM-R22 the whole picture at elapsedMs since the press.
export function replayAt(shot: Pick<ShotResult, 'frames' | 'hits'> & Settling, timing: ReplayTiming, geo: ReplayGeometry, elapsedMs: number): ReplayFrame {
  const none = { litBumpers: [] as number[], litPegs: [] as number[] };
  const [x0, y0] = geo.lane[0];
  if (elapsedMs < timing.laneStartMs) {
    const compressed = elapsedMs < timing.springMs;
    return { phase: 'press', marble: { x: x0, y: y0 + (compressed ? geo.pressDip : 0) }, aboveFrame: true, springCompressed: compressed, ...none };
  }
  const start = boardStart(timing);
  if (elapsedMs < start) {
    const laneMs = elapsedMs - timing.laneStartMs;
    const lengths = segmentLengths(geo.lane);
    const visible = lengths.slice(0, geo.laneHiddenFrom + 1).reduce((s, l) => s + l, 0);
    const travelled = laneDistance(lengths.reduce((s, l) => s + l, 0), laneMs, timing.laneRunMs);
    const marble = laneRunPosition(geo.lane, laneMs, timing.laneRunMs) ?? { x: x0, y: y0 };
    return { phase: 'lane', marble, aboveFrame: travelled < visible, springCompressed: false, ...none };
  }
  const boardMs = elapsedMs - start;
  const f = frameAtTime(shot.frames, boardMs, timing.timestepMs);
  if (!f) {
    const [lx, ly] = geo.lane[geo.lane.length - 1];
    return { phase: 'landed', marble: { x: lx, y: ly }, aboveFrame: false, springCompressed: false, ...none };
  }
  let marble = f.position;
  let phase: ReplayPhase = f.done ? 'landed' : 'board';
  let aboveFrame = marbleAboveFrame(f.position.y, geo.pocketTopY);
  if (f.done && settles(shot, geo) && timing.settleMs > 0) {
    // MM-R21 quadratic ease-out from the last sim frame to the pocket floor; the reward waits for the end.
    const pocket = geo.pockets[shot.landedSlot as number];
    const t = Math.min(1, (boardMs - (shot.frames.length - 1) * timing.timestepMs) / timing.settleMs);
    const ease = 1 - (1 - t) ** 2;
    const rest = { x: pocket.x + pocket.w / 2, y: pocket.y + pocket.h - geo.marbleRadius - geo.pocketRestMargin };
    marble = { x: f.position.x + (rest.x - f.position.x) * ease, y: f.position.y + (rest.y - f.position.y) * ease };
    phase = t >= 1 ? 'landed' : 'board';
    aboveFrame = true;
  }
  return {
    phase,
    marble,
    aboveFrame,
    springCompressed: false,
    litBumpers: recentHits(shot.hits, 'bumper', boardMs, timing.timestepMs, timing.hitFlashMs).map(h => h.id),
    litPegs: recentHits(shot.hits, 'peg', boardMs, timing.timestepMs, timing.hitFlashMs).map(h => h.id),
  };
}

// MM-R27 peg / bumper hits whose replay time is in (fromMs, toMs]; drives sounds once per hit.
export function hitsBetween(hits: readonly Hit[], fromMs: number, toMs: number, timing: ReplayTiming): Hit[] {
  const start = boardStart(timing);
  return hits.filter(h => h.kind !== 'wall' && start + h.frame * timing.timestepMs > fromMs && start + h.frame * timing.timestepMs <= toMs);
}
