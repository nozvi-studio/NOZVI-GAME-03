// SKA-R1..R8 pure (Phaser-free) clip request rules, context gating and menu fidget cadence, shared by every rigged skin.
import type { SkinFidgets } from '../../core';
import {
  FIDGET_CLIPS, animDurationMs, createSnakeRigState, isFidgetClip, playSnakeRig, stepSnakeRig,
  type FidgetClip, type SnakeRigClip, type SnakeRigConfig, type SnakeRigState,
} from './snakeRigModel';

/** SKA-R2 where a rig instance is used; set by the code that owns the instance (MetaBgScene hero menu, GameScene head run, HudScene death rig menu, Marble reveal reveal). */
export const SNAKE_RIG_CONTEXTS = ['menu', 'run', 'reveal'] as const;
export type SnakeRigContext = (typeof SNAKE_RIG_CONTEXTS)[number];
export const DEFAULT_RIG_CONTEXT: SnakeRigContext = 'menu';

/** SKA-R3 priority, high to low: dead > celebrate > eat > poke / denied > fidget > idle (spec rule ranks, not tuning). */
export const CLIP_PRIORITY: Readonly<Record<SnakeRigClip, number>> = {
  dead: 5, celebrate: 4, eat: 3, poke: 2, denied: 2, fidget_1: 1, fidget_2: 1, fidget_3: 1, idle: 0,
};

/** SKA-R2..R5 start `anim` at t = 0 (mix 0) or drop the request; a dropped request returns the same state object. */
export function requestSnakeRig(
  state: SnakeRigState,
  anim: SnakeRigClip,
  context: SnakeRigContext,
  opts?: { loop?: boolean },
): SnakeRigState {
  if (context === 'reveal' && (anim === 'poke' || anim === 'denied')) return state; // SKA-R2
  if (context !== 'menu' && isFidgetClip(anim)) return state;                     // SKA-R2 / SKA-R7 fidgets only in menu
  if (state.anim === 'dead' && anim !== 'dead') return state;                     // SKA-R4 sticky until reset()
  if (CLIP_PRIORITY[anim] < CLIP_PRIORITY[state.anim]) return state;             // SKA-R3 dropped, never queued
  return playSnakeRig(anim, opts);                                                // SKA-R3 interrupt, SKA-R5 restart
}

/** SKA-R7 balance.skinAnim.fidget. */
export interface FidgetCadence { readonly minIdleLoops: number; readonly maxIdleLoops: number }
/** SKA-R7 idle loops counted since the last started clip, the count that triggers the next fidget, and the last fidget played. */
export interface FidgetState { readonly loops: number; readonly target: number; readonly last: FidgetClip | null }

/** SKA-R7 a random whole number of idle loops in [minIdleLoops, maxIdleLoops]. */
export function rollFidgetTarget(c: FidgetCadence, rand: () => number): number {
  const span = c.maxIdleLoops - c.minIdleLoops + 1;
  return c.minIdleLoops + Math.min(span - 1, Math.floor(rand() * span));
}

export function createFidgetState(c: FidgetCadence, rand: () => number, last: FidgetClip | null = null): FidgetState {
  return { loops: 0, target: rollFidgetTarget(c, rand), last };
}

/** SKA-R7 with 2 fidgets never the same one twice in a row; with 1 always that one; with 0 none. */
export function pickFidget(available: readonly FidgetClip[], last: FidgetClip | null, rand: () => number): FidgetClip | null {
  const pool = available.length > 1 ? available.filter(c => c !== last) : available;
  if (pool.length === 0) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
}

/** SKA-R1 / SKA-R16 fidgets a rig can play: allowed by the profile count, present in the skeleton, with a configured duration (else inert). */
export function availableFidgets(count: SkinFidgets, clipNames: readonly string[], cfg: SnakeRigConfig): readonly FidgetClip[] {
  return FIDGET_CLIPS.slice(0, count).filter(c => clipNames.includes(c) && animDurationMs(c, cfg) > 0);
}

/** SKA-R1 the one state machine every rigged skin runs: the playing clip and the menu fidget cadence (null when the instance has no fidgets). */
export interface SnakeRigMachine { readonly clip: SnakeRigState; readonly fidget: FidgetState | null }
/** SKA-R2 / SKA-R7 per-instance inputs: context, the fidgets this instance may play (only the MetaBgScene hero has any), cadence, cosmetic RNG. */
export interface SnakeRigMachineEnv {
  readonly context: SnakeRigContext;
  readonly fidgets: readonly FidgetClip[];
  readonly cadence: FidgetCadence | null;
  readonly rand: () => number;
}
/** RNG placeholder for instances without fidgets (never called). */
export const NO_RAND = (): number => 0;

export function createSnakeRigMachine(env: SnakeRigMachineEnv): SnakeRigMachine {
  const fidget = env.cadence && env.fidgets.length > 0 ? createFidgetState(env.cadence, env.rand) : null;
  return { clip: createSnakeRigState(), fidget };
}

/** SKA-R2..R5 / SKA-R7 request a clip; a started non-idle clip restarts the fidget count (decision D1). */
export function requestRigClip(
  m: SnakeRigMachine, anim: SnakeRigClip, env: SnakeRigMachineEnv, opts?: { loop?: boolean },
): { machine: SnakeRigMachine; started: boolean } {
  if (isFidgetClip(anim) && !env.fidgets.includes(anim)) return { machine: m, started: false }; // SKA-R16 a fidget this rig lacks
  const clip = requestSnakeRig(m.clip, anim, env.context, opts);
  if (clip === m.clip) return { machine: m, started: false };
  const fidget = anim === 'idle' || !m.fidget || !env.cadence ? m.fidget : createFidgetState(env.cadence, env.rand, m.fidget.last);
  return { machine: { clip, fidget }, started: true };
}

/** SKA-R6 / SKA-R7 advance the clock; one-shots return to idle; in context menu, after the target count of full idle loops, start one fidget. */
export function stepRigMachine(
  m: SnakeRigMachine, dtMs: number, cfg: SnakeRigConfig, env: SnakeRigMachineEnv,
): { machine: SnakeRigMachine; switched: boolean } {
  const r = stepSnakeRig(m.clip, dtMs, cfg);
  const idleOnly = { clip: r.state, fidget: m.fidget };
  if (!m.fidget || !env.cadence || env.context !== 'menu' || r.state.anim !== 'idle' || r.idleLoops === 0) {
    return { machine: idleOnly, switched: r.switched };
  }
  const loops = m.fidget.loops + r.idleLoops;
  if (loops < m.fidget.target) return { machine: { clip: r.state, fidget: { ...m.fidget, loops } }, switched: r.switched };
  const play = pickFidget(env.fidgets, m.fidget.last, env.rand);
  if (!play) return { machine: idleOnly, switched: r.switched };
  return { machine: { clip: playSnakeRig(play), fidget: createFidgetState(env.cadence, env.rand, play) }, switched: true };
}

/** SKA-R4 reset(): the only way out of dead (new run, skin swap, scene exit, death card closed); idle at t = 0, fresh count, last fidget kept. */
export function resetRigMachine(m: SnakeRigMachine, env: SnakeRigMachineEnv): SnakeRigMachine {
  const fidget = m.fidget && env.cadence ? createFidgetState(env.cadence, env.rand, m.fidget.last) : m.fidget;
  return { clip: createSnakeRigState(), fidget };
}
