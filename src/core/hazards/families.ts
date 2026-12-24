// MEC-004-R1 the ordered family list in use. registry.ts fills it; queries read it. It imports no family, so families may use the queries freely.
import type { HazardFamily } from '../types';

export let FAMILIES: readonly HazardFamily[] = [];
export function useFamilies(list: readonly HazardFamily[]): void { FAMILIES = list; }

/** Fails loudly when a module was loaded without the registry: an empty list would silently mean "no hazards anywhere". */
export function families(): readonly HazardFamily[] {
  if (FAMILIES.length === 0) throw new Error('No hazard families: import src/core/hazards/registry (or src/core) first');
  return FAMILIES;
}
