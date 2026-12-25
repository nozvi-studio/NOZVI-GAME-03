// MM-R20..R27 / MM-R70..R72 the marbles in the air: one record per shot, one frame loop for all of them.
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

interface Flight { sim: ShotResult; plan: ReplayPlan; shot: OkShot; ball: MarbleBall; start: number; prev: number }

export interface ShotPlayerOpts {
  clock: MotionClock;
  cfg: MarbleCfg;
  synth: Synth;
  /** At least `cfg.maxInFlight` of them. */
  balls: readonly MarbleBall[];
  cabinet: CabinetView;
  effects: LandingEffects;
  onLanded(shot: OkShot): void;
}

export interface ShotPlayer {
  readonly running: boolean;
  /** MM-R73 marbles fired and not landed. */
  readonly count: number;
  /** MM-R71 no further shot may start. */
  readonly full: boolean;
  /** Starts the replay of a shot; false when there is no trajectory, so the caller lands it at once. */
  launch(shot: OkShot): boolean;
  /** Takes the marbles that rest on the board off it. */
  hideResting(): void;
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

type Cue = 'marbleLaunch' | 'marblePeg' | 'marbleBumper';

// MM-R74 one limit per cue for all marbles together, so ten marbles do not tick ten times as often.
function sharedCues({ synth, cfg }: ShotPlayerOpts): (name: Cue, now: number) => void {
  const last: Record<Cue, number> = { marbleLaunch: -Infinity, marblePeg: -Infinity, marbleBumper: -Infinity };
  return (name, now) => {
    if (now - last[name] < cfg.pegTickGapMs) return;
    last[name] = now;
    synth.play(name);
  };
}

// MM-R21 / MM-R27 launch cue, hit cues and sparks of one marble since the last frame.
function playCues(f: Flight, now: number, timing: ReplayTiming, effects: LandingEffects, cue: (name: Cue, now: number) => void): void {
  const elapsed = now - f.start;
  if (f.prev < timing.springMs && timing.springMs <= elapsed) cue('marbleLaunch', now);
  for (const hit of hitsBetween(f.plan, f.sim.hits, f.prev, elapsed, timing)) {
    const p = hitContactPoint(hit, f.sim.frames, SPARK_BODIES); // MM-R42
    if (p) effects.spawnSpark(p, f.start + f.plan.boardStartMs + hit.frame * timing.timestepMs);
    cue(hit.kind === 'bumper' ? 'marbleBumper' : 'marblePeg', now); // MM-R51 rails tick like pegs
  }
  f.prev = elapsed;
}

export function createShotPlayer(o: ShotPlayerOpts): ShotPlayer {
  const { clock, cfg, balls, cabinet, effects, onLanded } = o;
  const timing: ReplayTiming = {
    springMs: cfg.springMs, laneStartMs: cfg.laneStartMs, laneRunMs: cfg.laneRunMs,
    hitFlashMs: cfg.hitFlashMs, timestepMs: MARBLE_LAYOUT.simulation.timestepMs, settleMs: cfg.settleMs,
  };
  const cue = sharedCues(o);
  const flights: Flight[] = [];
  /** MM-R79 shots that wait for a frame of their own to have their path calculated. */
  const waiting: OkShot[] = [];
  let solved = false; // a path was calculated since the last frame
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
  const start = (shot: OkShot): boolean => {
    solved = true;
    const sim = solveShot(shot);
    const free = balls.filter(b => !flights.some(f => f.ball === b));
    const ball = free.find(b => b.el.hidden) ?? free[0]; // MM-R87 a sinking marble is used again only when no other is left
    if (!sim?.ok || !ball) return false;
    const plan = planReplay(sim, timing, GEOMETRY); // MM-R22 once per shot: bent lane, speed profile and totals
    const flight: Flight = { sim, plan, shot, ball, start: clock.now(), prev: -1 };
    // Marbles already in the air keep what they light: this frame only adds to it.
    if (flights.length === 0) cabinet.beginFrame();
    flights.push(flight);
    draw(flight, 0);
    cabinet.showFrame();
    return true;
  };
  const tick = (): void => {
    raf = null;
    solved = false;
    const now = clock.now();
    cabinet.beginFrame();
    for (let i = 0; i < flights.length; i++) {
      const f = flights[i]!;
      playCues(f, now, timing, effects, cue);
      draw(f, now - f.start);
    }
    cabinet.showFrame();
    effects.drawSparks(now);
    for (let i = 0; i < flights.length;) {
      const f = flights[i]!;
      if (now - f.start < f.plan.durationMs) i++;
      else {
        flights.splice(i, 1);
        f.ball.sink();
        onLanded(f.shot);
      }
    }
    const next = waiting.shift();
    if (next && !start(next)) onLanded(next);
    if ((flights.length > 0 || waiting.length > 0) && raf === null) raf = clock.raf(tick);
  };
  return {
    get running() { return flights.length + waiting.length > 0; },
    get count() { return flights.length + waiting.length; },
    get full() { return flights.length + waiting.length >= cfg.maxInFlight; }, // MM-R71 the only place the limit is applied
    launch: shot => {
      if (solved && raf !== null) waiting.push(shot);
      else if (!start(shot)) return false;
      if (raf === null) raf = clock.raf(tick);
      return true;
    },
    hideResting: () => {
      for (const ball of balls) if (!flights.some(f => f.ball === ball)) ball.hide();
    },
    pause: stopLoop,
    // MM-R26 / MM-R77 the finish snaps to the final frame on purpose, without hit sounds.
    finishAll: () => {
      stopLoop();
      for (let f = flights.shift(); f; f = flights.shift()) {
        cabinet.beginFrame();
        draw(f, f.plan.durationMs);
        cabinet.showFrame();
        f.ball.sink();
        onLanded(f.shot);
      }
      // a marble that never got its path has nothing to draw
      for (let shot = waiting.shift(); shot; shot = waiting.shift()) onLanded(shot);
    },
    dispose: () => {
      stopLoop();
      flights.length = 0;
      waiting.length = 0;
      for (const ball of balls) ball.hide();
    },
  };
}
