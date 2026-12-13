// MM-R21 / MM-R22 pure replay: time -> marble position, layer and hit flashes. No DOM, no physics.
import type { LayoutPoint, LayoutRect } from './marbleLayout';
import type { Hit, ShotResult } from './marbleSim';

export type Point = { x: number; y: number };
export interface ReplayTiming { springMs: number; laneStartMs: number; laneRunMs: number; hitFlashMs: number; timestepMs: number; settleMs: number }
export interface ReplayGeometry { lane: readonly LayoutPoint[]; laneTailFrom: number; pocketTopY: number; pressDip: number;
  pockets: readonly LayoutRect[]; pocketRestMargin: number; marbleRadius: number }
export type ReplayPhase = 'press' | 'lane' | 'board' | 'landed';
export interface ReplayFrame {
  phase: ReplayPhase; marble: Point; aboveFrame: boolean; visible: boolean; springCompressed: boolean; litBumpers: number[]; litPegs: number[];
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

// MM-R21 / MM-R22 per-shot plan: bent lane, speed profile and totals, computed once per shot (never per frame).
export interface ReplayPlan {
  lane: readonly LayoutPoint[]; // painted points unchanged; the tail behind the star is bent to the launch direction
  laneMs: number; // lane run duration
  vStart: number; vEnd: number; // lane speeds, px per ms (vEnd = simulated launch speed)
  boardStartMs: number; // laneStartMs + laneMs
  durationMs: number; // includes the settle when the shot settles
  laneCum: readonly number[]; // distance from the lane start to each point
  laneLength: number; // total per-shot lane length
}

type Settling = { landedSlot?: number | null };
const settles = (shot: Settling, geo: Pick<ReplayGeometry, 'pockets'>): boolean =>
  shot.landedSlot != null && shot.landedSlot >= 0 && shot.landedSlot < geo.pockets.length;

// MM-R50 bend the second-to-last point so the last lane segment points along the launch angle (painted points untouched).
const bendLane = (lane: readonly LayoutPoint[], tailFrom: number, angle: number): readonly LayoutPoint[] => {
  const n = lane.length, i = n - 2;
  if (i < Math.max(1, tailFrom)) return lane;
  const [mx, my] = lane[n - 1];
  const len = Math.hypot(mx - lane[i][0], my - lane[i][1]);
  const bent = lane.slice();
  bent[i] = [mx - Math.cos(angle) * len, my - Math.sin(angle) * len];
  return bent;
};

// MM-R22 seamless hand-over: the lane ends at the simulated launch speed (constant deceleration, or constant speed).
export function planReplay(shot: Pick<ShotResult, 'frames' | 'hits'> & Settling, timing: ReplayTiming, geo: ReplayGeometry): ReplayPlan {
  const { frames } = shot;
  let vEnd = 0;
  let lane = geo.lane;
  if (frames.length >= 2) {
    const dx = frames[1].x - frames[0].x, dy = frames[1].y - frames[0].y;
    vEnd = Math.hypot(dx, dy) / timing.timestepMs;
    if (vEnd > 0) lane = bendLane(geo.lane, geo.laneTailFrom, Math.atan2(dy, dx));
  }
  const laneCum = segmentLengths(lane).reduce<number[]>((acc, l) => { acc.push((acc.length ? acc[acc.length - 1] : 0) + l); return acc; }, []);
  const laneLength = laneCum[laneCum.length - 1] ?? 0;
  let vStart = (2 * laneLength) / timing.laneRunMs - vEnd;
  let laneMs = timing.laneRunMs;
  if (vStart < vEnd) { vStart = vEnd; laneMs = laneLength / vEnd; } // it would have to speed up: run at constant speed
  const boardStartMs = timing.laneStartMs + laneMs;
  const settle = settles(shot, geo) ? timing.settleMs : 0;
  const durationMs = boardStartMs + Math.max(0, frames.length - 1) * timing.timestepMs + settle;
  return { lane, laneMs, vStart, vEnd, boardStartMs, durationMs, laneCum, laneLength };
}

// MM-R22 distance along the lane after t ms (linear speed change from vStart to vEnd).
const planDistance = (plan: ReplayPlan, t: number): number => {
  const c = Math.max(0, Math.min(plan.laneMs, t));
  return Math.min(plan.laneLength, plan.vStart * c + ((plan.vEnd - plan.vStart) * c * c) / (2 * plan.laneMs));
};

const pointAtDistance = (plan: ReplayPlan, d: number): Point => {
  const { lane, laneCum } = plan;
  for (let i = 1; i < lane.length; i++) {
    if (d <= laneCum[i] && laneCum[i] > laneCum[i - 1]) {
      const f = (d - laneCum[i - 1]) / (laneCum[i] - laneCum[i - 1]);
      return { x: lane[i - 1][0] + (lane[i][0] - lane[i - 1][0]) * f, y: lane[i - 1][1] + (lane[i][1] - lane[i - 1][1]) * f };
    }
  }
  const last = lane[lane.length - 1];
  return { x: last[0], y: last[1] };
};

// MM-R21 / MM-R22 the whole picture at elapsedMs since the press.
export function replayAt(plan: ReplayPlan, shot: Pick<ShotResult, 'frames' | 'hits'> & Settling, timing: ReplayTiming, geo: ReplayGeometry, elapsedMs: number): ReplayFrame {
  const none = { litBumpers: [] as number[], litPegs: [] as number[] };
  const [x0, y0] = plan.lane[0];
  if (elapsedMs < timing.laneStartMs) {
    const compressed = elapsedMs < timing.springMs;
    return { phase: 'press', marble: { x: x0, y: y0 + (compressed ? geo.pressDip : 0) }, aboveFrame: true, visible: true, springCompressed: compressed, ...none };
  }
  if (elapsedMs < plan.boardStartMs) {
    const travelled = planDistance(plan, elapsedMs - timing.laneStartMs);
    // MM-R50 the lane marble stays above the frame; the star layer (drawn above it) hides the tail behind the star.
    return { phase: 'lane', marble: pointAtDistance(plan, travelled), aboveFrame: true, visible: true, springCompressed: false, ...none };
  }
  const boardMs = elapsedMs - plan.boardStartMs;
  const f = frameAtTime(shot.frames, boardMs, timing.timestepMs);
  if (!f) {
    const [lx, ly] = plan.lane[plan.lane.length - 1];
    return { phase: 'landed', marble: { x: lx, y: ly }, aboveFrame: false, visible: true, springCompressed: false, ...none };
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
    visible: true,
    springCompressed: false,
    litBumpers: recentHits(shot.hits, 'bumper', boardMs, timing.timestepMs, timing.hitFlashMs).map(h => h.id),
    litPegs: recentHits(shot.hits, 'peg', boardMs, timing.timestepMs, timing.hitFlashMs).map(h => h.id),
  };
}

// MM-R27 / MM-R51 peg / rail / bumper hits whose replay time is in (fromMs, toMs]; drives sounds once per hit.
export function hitsBetween(plan: ReplayPlan, hits: readonly Hit[], fromMs: number, toMs: number, timing: ReplayTiming): Hit[] {
  const start = plan.boardStartMs;
  return hits.filter(h => h.kind !== 'wall' && start + h.frame * timing.timestepMs > fromMs && start + h.frame * timing.timestepMs <= toMs);
}

// MM-R42 / MM-R51 spark position: from the hit body's centre toward the marble at the hit frame, at the body radius;
// for a rail, the point of the arc nearest the marble (angle clamped to the arc) moved to the bar surface toward the marble.
export interface SparkRail { center: LayoutPoint; radius: number; startDeg: number; endDeg: number; thickness: number }
export function hitContactPoint(hit: Hit, frames: readonly Point[],
  bodies: { pegs: readonly LayoutPoint[]; pegRadius: number; bumpers: readonly { center: LayoutPoint; radius: number }[]; rails?: readonly SparkRail[]; railContactMarginPx?: number }): Point | null {
  const m = frames[hit.frame];
  if (!m || hit.kind === 'wall') return null;
  if (hit.kind === 'rail') {
    const rail = bodies.rails?.[hit.id];
    if (!rail) return null;
    const lo = Math.min(rail.startDeg, rail.endDeg), hi = Math.max(rail.startDeg, rail.endDeg);
    const deg = Math.max(lo, Math.min(hi, Math.atan2(m.y - rail.center[1], m.x - rail.center[0]) * 180 / Math.PI));
    const on = { x: rail.center[0] + rail.radius * Math.cos(deg * Math.PI / 180), y: rail.center[1] + rail.radius * Math.sin(deg * Math.PI / 180) };
    const rx = m.x - on.x, ry = m.y - on.y, rd = Math.hypot(rx, ry) || 1;
    // MM-R51 the physics bar's outer face is railContactMarginPx outside the drawn bar: put the spark on the DRAWN edge.
    const reach = rail.thickness / 2 - (bodies.railContactMarginPx ?? 0);
    return { x: on.x + (rx / rd) * reach, y: on.y + (ry / rd) * reach };
  }
  const peg = bodies.pegs[hit.id];
  const bumper = bodies.bumpers[hit.id];
  const body = hit.kind === 'peg' ? (peg ? { c: peg, r: bodies.pegRadius } : null) : (bumper ? { c: bumper.center, r: bumper.radius } : null);
  if (!body) return null;
  const dx = m.x - body.c[0], dy = m.y - body.c[1], d = Math.hypot(dx, dy) || 1;
  return { x: body.c[0] + (dx / d) * body.r, y: body.c[1] + (dy / d) * body.r };
}
