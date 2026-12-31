import type { SimSnapshot } from '../../core';

/** ONB-R4/R9 the run itself tells that it is the first one; the saved step already moves on when the run ends. */
export function isFirstRun(s: Readonly<SimSnapshot> | null): boolean {
  return s?.skillsOff === true;
}
