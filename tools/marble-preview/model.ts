import type { LayoutPoint } from '../../src/game/marble/marbleLayout';
import type { Hit } from '../../src/game/marble/marbleSim';

type Point = { x: number; y: number };
export const LANE_RUN_MS = 600;
export const BUMPER_FLASH_MS = 120;

// MEC-010: distance-based lane replay with quadratic ease-out, independent of DOM/physics.
export function laneRunPosition(path: readonly LayoutPoint[], elapsedMs: number, durationMs = LANE_RUN_MS): Point | null {
  if (!path.length) return null;
  if (elapsedMs >= durationMs) {
    const [x, y] = path[path.length - 1];
    return { x, y };
  }
  const lengths = path.map((point, i) => i ? Math.hypot(point[0] - path[i - 1][0], point[1] - path[i - 1][1]) : 0);
  const total = lengths.reduce((sum, length) => sum + length, 0);
  const t = Math.max(0, Math.min(1, elapsedMs / durationMs));
  let remaining = total * (1 - (1 - t) ** 2);
  for (let i = 1; i < path.length; i++) {
    if (lengths[i] > 0 && remaining <= lengths[i]) {
      const fraction = remaining / lengths[i];
      return { x: path[i - 1][0] + (path[i][0] - path[i - 1][0]) * fraction,
        y: path[i - 1][1] + (path[i][1] - path[i - 1][1]) * fraction };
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

// MEC-010: event time, rather than render cadence, controls bumper flashes and sparks.
export function recentBumperHits(hits: readonly Hit[], elapsedMs: number, timestepMs: number, durationMs = BUMPER_FLASH_MS): Hit[] {
  return hits.filter(hit => hit.kind === 'bumper' && elapsedMs >= hit.frame * timestepMs
    && elapsedMs - hit.frame * timestepMs < durationMs);
}

// MEC-010: reveal pocket replays over the frame as soon as their center reaches its top line.
export function marbleAboveFrame(marbleY: number, pocketTopY: number): boolean {
  return marbleY >= pocketTopY;
}
