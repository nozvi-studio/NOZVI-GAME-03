import { describe, expect, it } from 'vitest';
import { inputGrids, mapJuice } from '../../src/game/juice/juiceMap';
import { JuicePlayer, type JuiceDeps } from '../../src/game/juice/JuicePlayer';
import type { BoardSize } from '../../src/core';
import type { BoardVisual, JuiceInput, ScreenVisual } from '../../src/game/juice/types';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const on = { balance: b, sound: true, haptics: true, reduced: false };
const g11: BoardSize = { cols: 11, rows: 11 }, g13: BoardSize = { cols: 13, rows: 13 };
const ate = { type: 'ate', x: 3, y: 4, golden: false, points: 1, progressGain: 1, source: 'mango' } as const;
const resized = { type: 'boardResized', cols: 13, rows: 13, offset: 1 } as const;
const orb = { type: 'orbEaten', x: 2, y: 5 } as unknown as JuiceInput;

describe('GRID-R3 juice coordinates keep the grid they were emitted on', () => {
  it('GRID-R3 inputGrids: events before boardResized are on the old grid, the rest on the current one', () => {
    const landed: JuiceInput = { type: 'landedAt', hazardType: 'rock', cells: [{ x: 1, y: 1 }] };
    expect(inputGrids([ate, landed, resized, ate], g13)).toEqual([g11, g13, g13, g13]);
    expect(inputGrids([ate], g13)).toEqual([g13]);
  });
  it('GRID-R3 mapJuice: board centre and run-won corners read ctx.board; sparks carry their grid', () => {
    const unlocked = { type: 'skillUnlocked', skill: 'slowmo', slot: null } as unknown as JuiceInput;
    expect(mapJuice(unlocked, { ...on, board: g11 }).screen[0]).toMatchObject({ kind: 'sparks', from: { x: 5, y: 5 }, cols: 11 });
    expect(mapJuice(orb, { ...on, board: g13 }).screen[0]).toMatchObject({ kind: 'sparks', from: { x: 2, y: 5 }, cols: 13 });
    const won = mapJuice({ type: 'runWon', score: 1, timeMs: 1 }, { ...on, board: g11 });
    const corners = won.board.filter((v): v is Extract<BoardVisual, { kind: 'burst' }> => v.kind === 'burst').map(v => [v.x, v.y]);
    expect(corners).toEqual([[0, 0], [10, 0], [0, 10], [10, 10]]);
  });
  it('GRID-R3 JuicePlayer: an ate before boardResized plays on the old grid; sparks keep the old grid too', () => {
    const boards: (BoardSize | undefined)[] = [], screens: ScreenVisual[] = [];
    const deps: JuiceDeps = {
      balance: b, synth: { play: () => {}, buzz: () => {} },
      board: { playBoardFx: (_l, grid) => { boards.push(grid); } }, screen: { play: v => { screens.push(v); } },
      settings: () => ({ sound: true, haptics: true }), reduced: () => false, seed: () => 1,
      makeCard: () => ({ show: () => {}, armSkip: () => {}, destroy: () => {} }),
      later: () => ({ remove: () => {} }), onDone: () => {}, grid: () => g13,
    };
    new JuicePlayer(deps).handleBatch([ate, orb, resized, ate]);
    expect(boards).toEqual([g11, g13]);
    expect(screens.find(v => v.kind === 'sparks')).toMatchObject({ cols: 11 });
  });
});
