import type { Cell, SimState } from './types';

// MEC-001-R4 keep the head and followers in order; a reset never grows the snake.
export function resetLength(s: SimState, keep: number): Cell[] {
  return s.snake.splice(keep);
}

// MEC-001-R7 drop tail-end first without crossing the minimum length.
export function cutTail(s: SimState, keep: number, minLength: number): Cell[] {
  return s.snake.splice(Math.max(minLength, keep)).reverse();
}
