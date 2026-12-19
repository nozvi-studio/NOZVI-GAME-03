// GRID-R2 behavioural: core rules use the state's grid (11 at L1, 13 at L7), not the 17 template size.
import { describe, expect, it } from 'vitest';
import { createSim, exportState } from '../../src/core/sim';
import { createSimInternal, stateOf } from '../../src/core/simInternal';
import { parseBalance } from '../../src/core/balance';
import { rngFrom } from '../../src/core/rng';
import { placeMango } from '../../src/core/mango';
import { goodCells } from '../../src/core/energy';
import { candidateValid } from '../../src/core/hazards/placement';
import { laneCandidates } from '../../src/core/hazards/coconut';
import { shrink } from '../../src/core/hazards/shrink';
import { spawnCtx } from '../../src/core/hazards/director';
import raw from '../../config/balance.json';

const b = parseBalance(raw);
const stateAt = (level: number) => exportState(createSim(b, 7, { startLevel: level }));

describe('GRID-R2 rules on small grids', () => {
  it('GRID-R2 snake dies at the wall of an 11 grid (x 10 is alive, x 11 is the wall)', () => {
    const sim = createSim(b, 1, { startLevel: 1 });
    const tick = stateOf(sim).tickMs;
    sim.advance(tick * 5);
    expect(sim.snapshot().snake[0]).toEqual({ x: 10, y: 5 });
    expect(sim.snapshot().status).toBe('playing');
    sim.advance(tick);
    expect(sim.snapshot().outcome).toEqual({ won: false, cause: 'wall' });
    expect(sim.snapshot().snake[0]).toEqual({ x: 10, y: 5 });
  });
  it('GRID-R2 mango placement stays inside the 11 and 13 grids', () => {
    for (const [level, n] of [[1, 11], [7, 13]] as const) {
      const s = stateAt(level), rng = rngFrom(s.rng);
      expect(s.board).toEqual({ cols: n, rows: n });
      let placed = 0;
      for (let i = 0; i < 300; i++) {
        s.mango = null;
        placeMango(s, b, rng);
        const m = s.mango as { x: number; y: number } | null;
        placed += m ? 1 : 0;
        if (m) { expect(m.x).toBeLessThan(n); expect(m.y).toBeLessThan(n); }
      }
      expect(placed).toBeGreaterThan(0);
    }
  });
  it('GRID-R2 shrink spawn on an 11 grid walls exactly the 40 outer-ring cells', () => {
    const sim = createSimInternal(b, 7, { startLevel: 1 }, { directorEnabled: false, freezeSnake: true });
    const s = stateOf(sim);
    s.snake = [{ x: 5, y: 5 }, { x: 4, y: 5 }, { x: 3, y: 5 }, { x: 2, y: 5 }];
    const ring = shrink.spawn(s, spawnCtx(s, b));
    expect(ring).not.toBeNull();
    const cells = s.families.shrink.active!.cells;
    expect(cells).toHaveLength(4 * (11 - 1));
    expect(cells.every(c => c.x < 11 && c.y < 11 && (c.x === 0 || c.y === 0 || c.x === 10 || c.y === 10))).toBe(true);
  });
  it('GRID-R2 coconut lanes cover exactly the grid size', () => {
    const lanes = laneCandidates(stateAt(1), b);
    expect(Math.max(...lanes.map(l => l.index))).toBeLessThan(11);
    expect(lanes.filter(l => l.lane === 'row')).toHaveLength(10 * 2);
  });
  it('GRID-R2 candidate placement rejects x = cols on 11 and 13 grids', () => {
    for (const [level, n] of [[1, 11], [7, 13]] as const) {
      const s = stateAt(level);
      expect(candidateValid(s, b, [{ x: n, y: 1 }], { nearDist: 0, exemptNearHead: true, wallCells: [] })).toBe(false);
      expect(candidateValid(s, b, [{ x: 1, y: n }], { nearDist: 0, exemptNearHead: true, wallCells: [] })).toBe(false);
    }
  });
  it('GRID-R2 orb cells stay inside the 11 grid and reach its last column', () => {
    const cells = goodCells(stateAt(1), b);
    expect(cells.every(c => c.x < 11 && c.y < 11)).toBe(true);
    expect(cells.some(c => c.x === 10)).toBe(true);
  });
});
