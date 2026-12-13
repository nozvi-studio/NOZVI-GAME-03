// SKA-R1..R8 pure (Phaser-free) clip request rules, context gating and menu fidget cadence, shared by every rigged skin.
import { isFidgetClip, playSnakeRig, type SnakeRigClip, type SnakeRigState } from './snakeRigModel';

/** SKA-R2 where a rig instance is used; set by the code that owns the instance (MetaBgScene hero menu, GameScene head run, HudScene death rig menu, Marble reveal reveal). */
export const SNAKE_RIG_CONTEXTS = ['menu', 'run', 'reveal'] as const;
export type SnakeRigContext = (typeof SNAKE_RIG_CONTEXTS)[number];
export const DEFAULT_RIG_CONTEXT: SnakeRigContext = 'menu';

/** SKA-R3 priority, high to low: dead > celebrate > eat > poke / denied > fidget > idle (spec rule ranks, not tuning). */
export const CLIP_PRIORITY: Readonly<Record<SnakeRigClip, number>> = {
  dead: 5, celebrate: 4, eat: 3, poke: 2, denied: 2, fidget_1: 1, fidget_2: 1, idle: 0,
};

/** SKA-R2..R5 start `anim` at t = 0 (mix 0) or drop the request; a dropped request returns the same state object. */
export function requestSnakeRig(
  state: SnakeRigState,
  anim: SnakeRigClip,
  context: SnakeRigContext,
  opts?: { loop?: boolean },
): SnakeRigState {
  if (context === 'reveal' && (anim === 'poke' || anim === 'denied')) return state; // SKA-R2
  if (context === 'run' && isFidgetClip(anim)) return state;                       // SKA-R2
  if (state.anim === 'dead' && anim !== 'dead') return state;                     // SKA-R4 sticky until reset()
  if (CLIP_PRIORITY[anim] < CLIP_PRIORITY[state.anim]) return state;             // SKA-R3 dropped, never queued
  return playSnakeRig(anim, opts);                                                // SKA-R3 interrupt, SKA-R5 restart
}
