// MEC-003-R21 where a debug run starts: the query level from Home; Loadout keeps its level. Neither counts for progress.
import type { RunPlanner } from '../game/dom/uiBridge';
import { debugStartLevel } from './flags';

export function runPlanner(search: string, maxLevel: number): RunPlanner {
  const start = debugStartLevel(search, maxLevel);
  return ({ level, from }) => {
    if (from === 'home' && start !== null) return { level: start, unranked: true };
    return { level, unranked: from === 'loadout' };
  };
}
