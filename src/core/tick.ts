import type { Balance } from './balance';
import { scaleTick } from './hazards/blocks/groundTiles';
import { tileAt } from './hazards/queries';
import { baseTickMs } from './ramp';
import { levelUpSlowFactor } from './slowdown';
import type { SimState } from './types';

// MEC-006-R17 / MEC-003-R22 / MEC-004-R7 max(Slow-mo, level-up slowdown) multiplies the tile factor.
export function effectiveTick(s: SimState, b: Balance): number {
  const base = baseTickMs(s, b);
  const f = Math.max(s.slowmo ? b.skills.slowmo.tickFactor : 1, levelUpSlowFactor(s));
  const head = s.snake[0]!;
  const tileFactor = tileAt(s, head.x, head.y) === 'mud' ? b.mud.tickFactor : 1; // MEC-012-R6
  return scaleTick(base, f, tileFactor);
}
