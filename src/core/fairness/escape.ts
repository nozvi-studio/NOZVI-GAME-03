import type { Balance } from '../balance';
import { inBounds, key } from '../grid';
import { effectiveTick } from '../skills';
import type { Cell, Dir, SimState } from '../types';
import { buildTimeline, type Timeline } from './timeline';

// MEC-004-R20 (GRID-R2) the search board is the level grid: the timeline's cols x rows must be positive integers and equal the state's grid.
function assertBoardSize(tl: Timeline, state: SimState): void {
  const { cols, rows } = tl, ok = (n: number) => Number.isInteger(n) && n > 0;
  if (!ok(cols) || !ok(rows)) throw new RangeError(`MEC-004-R20 escape search needs a positive integer grid, got ${cols} x ${rows}`);
  if (cols !== state.board.cols || rows !== state.board.rows)
    throw new RangeError(`MEC-004-R20 timeline grid ${cols} x ${rows} differs from the level grid ${state.board.cols} x ${state.board.rows}`);
}
const DIRS: readonly Dir[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];
type Node = [x: number, y: number, dir: number, k: number, g: number];
export interface SearchResult {
  reachedHorizon: boolean;
  firstMoveToHorizon: Dir | null;
  firstMoveToGoalSafe: Dir | null;
}

// MEC-004-R18 step 3: no growth or skills; original body cells release as the tail advances.
export function searchTimeline(tl: Timeline, state: SimState, goal?: Cell): SearchResult {
  assertBoardSize(tl, state);
  const { cols, rows } = tl;
  const dir = DIRS.findIndex(d => d.x === state.dir.x && d.y === state.dir.y);
  if (dir < 0) throw new RangeError('MEC-004-R18 search requires a unit cardinal direction');
  const result: SearchResult = { reachedHorizon: false, firstMoveToHorizon: null, firstMoveToGoalSafe: null };
  const size = cols * rows * DIRS.length * (tl.steps + 1) * 2;
  const visited = new Uint8Array(size), firstMoves = new Uint8Array(size);
  const index = (x: number, y: number, d: number, k: number, g: number) =>
    (((k * rows + y) * cols + x) * DIRS.length + d) * 2 + g;
  const head = state.snake[0]!;
  const atGoal = (x: number, y: number) => goal !== undefined && x === goal.x && y === goal.y;
  const root: Node = [head.x, head.y, dir, 0, +atGoal(head.x, head.y)], queue: Node[] = [root];
  visited[index(...root)] = 1;
  // Latest release wins if a fixture contains a repeated cell.
  const release = new Map<number, number>();
  state.snake.forEach((c, i) => {
    const cell = key(cols, c.x, c.y);
    release.set(cell, Math.max(release.get(cell) ?? 0, state.snake.length - i));
  });
  for (let qi = 0; qi < queue.length; qi++) {
    const [x, y, d, k, g] = queue[qi]!, id = index(x, y, d, k, g);
    if (k === tl.steps) {
      const first = firstMoves[id] ? { ...DIRS[firstMoves[id] - 1]! } : null;
      if (!result.reachedHorizon) { result.reachedHorizon = true; result.firstMoveToHorizon = first; }
      if (g) { result.firstMoveToGoalSafe = first; return result; }
      if (!goal) return result;
      continue;
    }
    const choices = tl.ice[k]!.has(key(cols, x, y)) ? [d] : [d, (d + 3) % DIRS.length, (d + 1) % DIRS.length];
    for (const nd of choices) {
      const nx = x + DIRS[nd]!.x, ny = y + DIRS[nd]!.y, nk = k + 1, cell = key(cols, nx, ny);
      if (!inBounds(cols, rows, nx, ny) || tl.lethal[nk]!.has(cell) || nk < (release.get(cell) ?? 0)) continue;
      const ng = g || +atGoal(nx, ny), next = index(nx, ny, nd, nk, ng);
      if (visited[next]) continue;
      visited[next] = 1; firstMoves[next] = k === 0 ? nd + 1 : firstMoves[id];
      queue.push([nx, ny, nd, nk, ng]);
    }
  }
  return result;
}

// MEC-004-R18 a director spawn must preserve an existing path through this horizon.
export function escapeExists(balance: Balance, state: SimState): boolean {
  // MEC-012-R6 lead ruling: escape horizon intentionally uses the initial head tile.
  const steps = Math.ceil(balance.fairness.escapeHorizonMs / effectiveTick(state, balance));
  return searchTimeline(buildTimeline(balance, state, steps), state).reachedHorizon;
}
