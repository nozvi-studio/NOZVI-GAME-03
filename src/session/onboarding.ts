// ONB-R14, R15 what the end of the first run brings, beside the marbles of its mangoes. Pure over the save.
import type { Balance } from '../core/index';
import { stepAfterFirstRun, type SaveDataV2 } from '../meta/index';

export function endFirstRun(d: SaveDataV2, b: Balance): SaveDataV2 {
  const { welcomeMarbles, welcomePity, welcomeEnergy } = b.economy;
  return {
    ...d, marbles: d.marbles + welcomeMarbles, pity: welcomePity, // ECO-R2
    carriedEnergy: welcomeEnergy, marbleUnlocked: true, onboarding: stepAfterFirstRun(d.onboarding),
  };
}
