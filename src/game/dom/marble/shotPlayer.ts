// MM-R20..R27 the marbles in the air: one record per shot, one frame loop for all of them.
import type { SessionShot } from '../../../session';
import { launchSeed } from '../../marble/launchTable';
import {
  BUMPERS, LANE_CENTRELINE, LANE_TAIL_FROM, MARBLE_LAYOUT, MARBLE_RADIUS, PEG_POSITIONS, PLUNGER, POCKET_RECTS, POCKET_REST_MARGIN,
  POCKET_TOP_Y, RAIL_CONTACT_MARGIN_PX, RAILS,
} from '../../marble/marbleLayout';
import { simulateShot, type PrizeSlot, type ShotResult } from '../../marble/marbleSim';
import {
  hitContactPoint, hitsBetween, planReplay, replayAt, type ReplayGeometry, type ReplayPlan, type ReplayTiming,
} from '../../marble/replayModel';
import type { Synth } from '../../audio/synth';
import type { MotionClock } from '../clock';
import type { CabinetView } from './cabinetView';
import type { LandingEffects } from './landingEffects';
import type { MarbleBall } from './marbleBalls';
import type { MarbleCfg } from './marbleDom';

export type OkShot = Extract<SessionShot, { ok: true }>;

/** MM-R25 how many marbles may run at once. */
export const MAX_IN_FLIGHT = 1;

interface Flight { sim: ShotResult; plan: ReplayPlan; shot: OkShot; ball: MarbleBall; start: number; prev: number; lastPeg: number }

export interface ShotPlayerOpts {
  clock: MotionClock;
  cfg: MarbleCfg;
  synth: Synth;
  /** At least MAX_IN_FLIGHT of them. */
  balls: readonly MarbleBall[];
  cabinet: CabinetView;
  effects: LandingEffects;
  onLanded(shot: OkShot): void;
}

export interface ShotPlayer {
  readonly running: boolean;
  /** No further shot may start. */
  readonly full: boolean;
  /** Starts the replay of a shot; false when there is no trajectory, so the caller lands it at once. */
  launch(shot: OkShot): boolean;
  pause(): void;
  /** Every marble in the air jumps to its last frame and lands. */
  finishAll(): void;
  dispose(): void;
}

const SPARK_BODIES = {
  pegs: PEG_POSITIONS, pegRadius: MARBLE_LAYOUT.pegs.radius, bumpers: BUMPERS, rails: RAILS, railContactMarginPx: RAIL_CONTACT_MARGIN_PX,
};
const GEOMETRY: ReplayGeometry = {
  lane: LANE_CENTRELINE, laneTailFrom: LANE_TAIL_FROM, pocketTopY: POCKET_TOP_Y, pressDip: PLUNGER.pressDip,
  pockets: POCKET_RECTS, pocketRestMargin: POCKET_REST_MARGIN, marbleRadius: MARBLE_RADIUS,
};

// MM-R47 the one place the screen asks for a trajectory (synchronous until the Redmi 12 gate says otherwise).
function solveShot(shot: OkShot): ShotResult | null {
  try {
    if (shot.slot < 0 || shot.slot >= MARBLE_LAYOUT.slots.count) return null;
    return simulateShot(shot.slot as PrizeSlot, launchSeed(shot.slot, shot.seed));
  } catch {
    return null;
  }
}

// MM-R21 / MM-R27 launch cue, hit cues and sparks of one marble since the last frame.
function playCues(f: Flight, now: number, timing: ReplayTiming, { synth, effects, cfg }: ShotPlayerOpts): void {
  const elapsed = now - f.start;
  if (f.prev < timing.springMs && timing.springMs <= elapsed) synth.play('marbleLaunch');
  for (const hit of hitsBetween(f.plan, f.sim.hits, f.prev, elapsed, timing)) {
    const p = hitContactPoint(hit, f.sim.frames, SPARK_BODIES); // MM-R42
    if (p) effects.spawnSpark(p, f.start + f.plan.boardStartMs + hit.frame * timing.timestepMs);
    if (hit.kind === 'bumper') synth.play('marbleBumper'); // MM-R51 rails tick like pegs
    else if (now - f.lastPeg >= cfg.pegTickGapMs) {
      synth.play('marblePeg');
      f.lastPeg = now;
    }
  }
  f.prev = elapsed;
}

export function createShotPlayer(o: ShotPlayerOpts): ShotPlayer {
  const { clock, cfg, balls, cabinet, effects, onLanded } = o;
  const timing: ReplayTiming = {
    springMs: cfg.springMs, laneStartMs: cfg.laneStartMs, laneRunMs: cfg.laneRunMs,
    hitFlashMs: cfg.hitFlashMs, timestepMs: MARBLE_LAYOUT.simulation.timestepMs, settleMs: cfg.settleMs,
  };
  const flights: Flight[] = [];
  let raf: number | null = null;
  const stopLoop = (): void => {
    if (raf !== null) clock.cancelRaf(raf);
    raf = null;
  };
  const draw = (f: Flight, elapsed: number): void => {
    const frame = replayAt(f.plan, f.sim, timing, GEOMETRY, elapsed);
    f.ball.draw(frame);
    cabinet.addFrame(frame);
  };
  const tick = (): void => {
    raf = null;
    const now = clock.now();
    cabinet.beginFrame();
    for (let i = 0; i < flights.length; i++) {
      const f = flights[i]!;
      playCues(f, now, timing, o);
      draw(f, now - f.start);
    }
    cabinet.showFrame();
    effects.drawSparks(now);
    for (let i = 0; i < flights.length;) {
      const f = flights[i]!;
      if (now - f.start < f.plan.durationMs) i++;
      else {
        flights.splice(i, 1);
        onLanded(f.shot);
      }
    }
    if (flights.length > 0 && raf === null) raf = clock.raf(tick);
  };
  return {
    get running() { return flights.length > 0; },
    get full() { return flights.length >= MAX_IN_FLIGHT; }, // MM-R25 the only place the limit is applied
    launch: shot => {
      const sim = solveShot(shot);
      const ball = balls.find(b => !flights.some(f => f.ball === b));
      if (!sim?.ok || !ball) return false;
      const plan = planReplay(sim, timing, GEOMETRY); // MM-R22 once per shot: bent lane, speed profile and totals
      const flight: Flight = { sim, plan, shot, ball, start: clock.now(), prev: -1, lastPeg: -Infinity };
      flights.push(flight);
      cabinet.beginFrame();
      draw(flight, 0);
      cabinet.showFrame();
      if (raf === null) raf = clock.raf(tick);
      return true;
    },
    pause: stopLoop,
    // MM-R26 the finish snaps to the final frame on purpose, without hit sounds.
    finishAll: () => {
      stopLoop();
      for (let f = flights.shift(); f; f = flights.shift()) {
        cabinet.beginFrame();
        draw(f, f.plan.durationMs);
        cabinet.showFrame();
        onLanded(f.shot);
      }
    },
    dispose: () => {
      stopLoop();
      flights.length = 0;
    },
  };
}
