// src/core/fixedTerrain.ts - MEC-019 pure layout rules kept by S2: diff, breach area, attaching the biome blueprints (BP-R2).
import type { Balance } from './balance';
import { parseBlueprints } from './blueprint';
import type { Cell, Dir, TerrainKind } from './types';

export type { TerrainKind } from './types';
export interface TerrainTile { x: number; y: number; kind: TerrainKind }

// MEC-019-R4 shared cells stay, old-only cells crumble, new-only cells warn.
export function diffLayout<T extends Cell, N extends Cell>(current: readonly T[], next: readonly N[]): { keep: T[]; crumble: T[]; warn: N[] } {
  const at = (list: readonly Cell[], c: Cell) => list.some(o => o.x === c.x && o.y === c.y);
  return { keep: current.filter(c => at(next, c)), crumble: current.filter(c => !at(next, c)), warn: next.filter(c => !at(current, c)) };
}

// MEC-019-R6 `len` rows ahead of the head, `w` wide, centred on the head column (w is odd).
export function breachCells(head: Cell, dir: Dir, w: number, len: number): Cell[] {
  const out: Cell[] = [], half = (w - 1) / 2;
  for (let i = 1; i <= len; i++) for (let j = -half; j <= half; j++)
    out.push({ x: head.x + dir.x * i + dir.y * j, y: head.y + dir.y * i + dir.x * j });
  return out;
}

// BP-R2 validate config/terrain.json (biome blueprints) and attach it as balance.terrainSet.
export const withTerrain = (b: Balance, json: unknown): Balance => ({ ...b, terrainSet: parseBlueprints(json, b) });
