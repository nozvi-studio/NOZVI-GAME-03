// MEC-003-R21 where a debug run starts: from Home at the level of the panel (or the query); Loadout keeps its level.
// Neither counts for progress.
import type { RunPlanner } from '../game/dom/uiBridge';

export function runPlanner(settings: { readonly startLevel: number | null }): RunPlanner {
  return ({ level, from }) => {
    const start = settings.startLevel;
    if (from === 'home' && start !== null) return { level: start, unranked: true };
    return { level, unranked: from === 'loadout' };
  };
}
