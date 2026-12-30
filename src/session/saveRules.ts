// MEC-008-R12 what loading needs to know of the balance. Everybody who loads the save before the session uses these rules too.
import type { Balance } from '../core/index';
import type { SaveRules } from '../meta/index';

export const saveRulesOf = (b: Balance): SaveRules => ({
  skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins, economy: b.economy,
  welcome: { marbles: b.economy.welcomeMarbles, pity: b.economy.welcomePity }, // ECO-R2
});
