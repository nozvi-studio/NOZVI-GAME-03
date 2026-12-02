// BPE-R3 stamp palette for the blueprint editor: preset pieces as cell offsets of one kind. Pure.
import type { BlueprintKind } from '../../src/core';

export type Offsets = readonly (readonly [number, number])[];
export interface Stamp { id: string; label: string; kind: BlueprintKind; cells: Offsets }

export const STAMPS: readonly Stamp[] = [
  { id: 'R1', label: 'Rock', kind: 'R', cells: [[0, 0]] },
  { id: 'R2', label: 'Rock 2x1', kind: 'R', cells: [[0, 0], [1, 0]] },
  { id: 'R4', label: 'Rock 2x2', kind: 'R', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: 'RL', label: 'Rock L', kind: 'R', cells: [[0, 0], [0, 1], [1, 1]] },
  { id: 'F2', label: 'Fence 2', kind: 'F', cells: [[0, 0], [1, 0]] },
  { id: 'F3', label: 'Fence 3', kind: 'F', cells: [[0, 0], [1, 0], [2, 0]] },
  { id: 'F4', label: 'Fence 4', kind: 'F', cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },
  { id: 'FL', label: 'Fence L', kind: 'F', cells: [[0, 0], [0, 1], [1, 1]] },
  { id: 'I4', label: 'Ice 2x2', kind: 'I', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: 'I6', label: 'Ice 2x3', kind: 'I', cells: [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]] },
  { id: 'M4', label: 'Mud 2x2', kind: 'M', cells: [[0, 0], [1, 0], [0, 1], [1, 1]] },
  { id: 'M6', label: 'Mud 3x2', kind: 'M', cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
];

/** BPE-R3 rotate 90 degrees clockwise ((x, y) -> (-y, x)), then shift so every cell has x, y >= 0. */
export function rotate(cells: Offsets): [number, number][] {
  const turned = cells.map(([x, y]) => [-y, x] as const);
  const mx = Math.min(...turned.map(c => c[0])), my = Math.min(...turned.map(c => c[1]));
  return turned.map(([x, y]) => [x - mx, y - my]);
}
