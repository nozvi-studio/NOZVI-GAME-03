import type { Balance } from './balance';
import { pieceIntro } from './blueprint';
import { boardSize, shiftAxisFields, shiftState } from './board';
import { changeTerrain, clearTerrain } from './hazards/fixedTerrain';
import { biome, directorOn, introducedAt, isChallenge, quota } from './level';
import { rampOnLevelUp } from './ramp';
import { applyMidRunUnlocks } from './skillUnlocks';
import { startLevelUpSlow } from './slowdown';
import { resetLength } from './snakeLength';
import type { SimState, StepCtx } from './types';

// MEC-003-R7 the level-up chain runs inside the eating step; the game never stops (Flow B).
export function startLevelUp(s: SimState, b: Balance, ctx: StepCtx): void {
  const from = s.snake.length;
  const removed = resetLength(s, b.snake.start.length);
  const cleared = s.levelTimeMs, oldBiome = biome(b, s.level);
  s.progress -= quota(b, s.level); s.level += 1; s.levelsCleared += 1;
  s.eatenInLevel = 0; s.levelTimeMs = 0;
  // MEC-003-R11 the director restarts with the new level's formulas; MEC-003-R22 slowdown (re)starts.
  s.spawnInMs = b.director.firstSpawnMs; s.mazeCooldownMs = 0;
  startLevelUpSlow(s, b);
  ctx.emit({ type: 'shrunk', from, to: s.snake.length, removed });
  const unlocked = directorOn(b, ctx) ? introducedAt(b, s.level) : b.terrainSet && pieceIntro(b.terrainSet, b, s.level); // BP-R8, HM-R13
  ctx.emit({ type: 'levelUp', level: s.level, biome: biome(b, s.level), challenge: isChallenge(b, s.level),
    biomeChanged: biome(b, s.level) !== oldBiome, ...(unlocked ? { unlocked } : {}), clearedLevelTimeMs: cleared });
  if (biome(b, s.level) !== oldBiome) clearTerrain(s, b, ctx); // BP-R6 old biome's cells crumble before the grid grows
  growBoard(s, b, ctx);
  changeTerrain(s, b, ctx); // BP-R5 / BP-R6 (MEC-019-R4) after levelUp, before rampEnded
  rampOnLevelUp(s, ctx);
  applyMidRunUnlocks(s, b, ctx);
}

// GRID-R5 a new biome may grow the grid: shift every coordinate by k, then the terrain diff runs on the new grid.
function growBoard(s: SimState, b: Balance, ctx: StepCtx): void {
  const next = boardSize(b, s.level);
  if (next.cols === s.board.cols) return;
  const k = (next.cols - s.board.cols) / 2;
  shiftState(s, k);
  shiftAxisFields(s, k);
  s.board = next;
  ctx.emit({ type: 'boardResized', cols: next.cols, rows: next.rows, offset: k });
}

// MEC-003-R5/R6 after any mango: the final clear wins; earlier clears start the level-up chain.
export function checkLevelClear(s: SimState, b: Balance, ctx: StepCtx): void {
  if (s.progress < quota(b, s.level)) return;
  if (s.level === b.level.maxLevel) {
    s.mango = null;
    s.levelsCleared = b.level.maxLevel; s.status = 'over'; s.outcome = { won: true };
    ctx.emit({ type: 'runWon', score: s.score, timeMs: s.timeMs });
  } else startLevelUp(s, b, ctx);
}
