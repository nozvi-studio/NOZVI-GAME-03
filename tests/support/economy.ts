// ECO shared fixtures: a frozen economy state, so a rule that changes its input in place throws.
import { defaultEconomy, defaultSkinState, type EconomyState } from '../../src/meta';

export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}
export const frozenState = (patch: Partial<EconomyState> = {}): EconomyState =>
  deepFreeze({ ...defaultSkinState(), marbles: 0, pity: 0, ...defaultEconomy(), ...structuredClone(patch) });
