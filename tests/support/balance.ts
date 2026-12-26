// Shared balance fixture; patches always pass through real validation.
import json from '../../config/balance.json';
import type { Balance } from '../../src/core/balance';
import { parseGameBalance, type GameBalance } from '../../src/game/config/gameBalance';
import type { FamilyKey } from '../../src/core/types';
import terrainJson from '../fixtures/terrain.fixture.json';
import { withTerrain } from '../../src/core/fixedTerrain';
export const loadBalance = (patch?: (json: any) => void): GameBalance => {
  const copy = structuredClone(json);
  delete (copy.board as { sizeByBiome?: unknown }).sizeByBiome;   // GRID-R1 legacy tests assume a fixed 17 x 17 grid; a patch may set it back
  copy.director.enabled = true;   // BP-R8 legacy suites run with the random director; a patch may switch it off
  patch?.(copy);
  return parseGameBalance(copy);
};
/** BP-R2 shipped balance (grid per biome kept: blueprints are sized per biome) plus the shipped blueprints; the director is on unless a patch switches it off. */
export const loadGameBalance = (patch?: (json: any) => void): GameBalance => {
  const copy = structuredClone(json);
  copy.director.enabled = true;   // BP-R8 legacy suites run with the random director; a patch may switch it off
  patch?.(copy);
  return withTerrain(parseGameBalance(copy), structuredClone(terrainJson));
};

// MEC-004-R17 / MEC-003-R15 isolate one family without changing its shipped weight.
export function soloTable<T extends Balance>(b: T, family: FamilyKey): T {
  const copy = structuredClone(b);
  const row = (from: number, to: number, weights: Record<string, number>) => ({ from, to, weights,
    rockShapes: ['single', 'lineH', 'lineV', 'corner', 'block'], fenceShapes: ['line', 'L', 'T', 'Z', 'F', 'U', 'plus'], rottenRocks: false });
  // MEC-018-R11 parseBalance only allows shrink weights from L27, so its solo table starts there.
  copy.level.table = family === 'shrink' ? [row(1, 26, {}), row(27, 30, { shrink: 2 })]
    : [row(1, 30, { [family]: family === 'rock' ? 3 : 2 })];
  return parseGameBalance(copy) as Balance as T;
}
