// AUD-R22 gate, spikes and coconut come often: they are heard only near the head.
import { beforeEach, describe, expect, it } from 'vitest';
import raw from '../../config/balance.json';
import terrain from '../../config/terrain.json';
import type { SimSnapshot } from '../../src/core';
import { withTerrain } from '../../src/core/fixedTerrain';
import { createSimInternal, stateOf } from '../../src/core/simInternal';
import type { SimState } from '../../src/core/types';
import { parseGameBalance } from '../../src/game/config/gameBalance';
import type { FlowStatus } from '../../src/game/flow/runFlow';
import { ObstacleSounds } from '../../src/game/hud/ObstacleSounds';

const shipped = withTerrain(parseGameBalance(structuredClone(raw)), structuredClone(terrain));
let heard: string[] = [], sounds: ObstacleSounds;
beforeEach(() => {
  heard = [];
  sounds = new ObstacleSounds({ play: name => { heard.push(name); }, stop: name => { heard.push(`-${name}`); } }, shipped.audio.nearCells);
});
const take = (): string[] => heard.splice(0);
type Vis = 'down' | 'warn' | 'up';
interface Board { head?: [number, number]; gate?: [number, number, Vis][]; spikes?: [number, number, Vis][]; coconuts?: { id: number; state: 'warn' | 'move'; row?: number; col?: number }[] }
function show({ head = [5, 5], gate = [], spikes = [], coconuts = [] }: Board, status: FlowStatus = 'playing'): string[] {
  const cells = (list: [number, number, Vis][]) => list.map(([x, y, vis]) => ({ x, y, vis }));
  sounds.update({ snake: [{ x: head[0], y: head[1] }], hazards: [], families: { bomb: [], shrink: null,
    gate: gate.length ? [{ id: 1, gate: cells(gate) }] : [], spike: spikes.length ? [{ id: 2, cells: cells(spikes) }] : [],
    coconut: coconuts.map(({ id, state, row, col }) => ({ id, state, cell: null,
      path: Array.from({ length: 15 }, (_, i) => (row === undefined ? { x: col!, y: i } : { x: i, y: row })) })) } } as unknown as SimSnapshot, status);
  return take();
}

describe('AUD-R22 gate and spikes', () => {
  it('a gate is heard when it shuts, not while it warns or stays shut', () => {
    expect((['down', 'warn', 'up', 'up', 'down', 'warn', 'up'] as const).map(v => show({ gate: [[6, 5, v]] })))
      .toEqual([[], [], ['gateShut'], [], [], [], ['gateShut']]);
  });
  it('three cells away it is heard, four cells away it is not, also diagonally', () => {
    const at = (x: number, y: number) => { show({ gate: [[x, y, 'warn']] }); return show({ gate: [[x, y, 'up']] }); };
    expect([at(8, 5), at(5, 2), at(8, 8), at(9, 5), at(5, 9), at(9, 9)]).toEqual([['gateShut'], ['gateShut'], ['gateShut'], [], [], []]);
  });
  it('coming near a gate that is shut already is silent', () => {
    show({ head: [0, 0], gate: [[9, 9, 'up']] });
    expect(show({ head: [8, 9], gate: [[9, 9, 'up']] })).toEqual([]);
  });
  it('spikes that rise together are one sound, the near one counts', () => {
    show({ spikes: [[14, 1, 'warn'], [5, 6, 'warn'], [5, 7, 'warn']] });
    expect(show({ spikes: [[14, 1, 'up'], [5, 6, 'up'], [5, 7, 'up']] })).toEqual(['spikeUp']);
  });
});

describe('AUD-R22 coconut', () => {
  it('is heard when it starts to roll in a lane near the head', () => {
    expect([show({ coconuts: [{ id: 1, state: 'warn', row: 7 }] }), show({ coconuts: [{ id: 1, state: 'move', row: 7 }] }), show({ coconuts: [{ id: 1, state: 'move', row: 7 }] })])
      .toEqual([[], ['coconutRoll'], []]);
    expect(show({ coconuts: [{ id: 1, state: 'move', row: 7 }, { id: 2, state: 'move', col: 9 }] })).toEqual([]); // four columns away
  });
  it('coming near the lane while it rolls is silent: the start decides', () => {
    expect([show({ head: [5, 5], coconuts: [{ id: 1, state: 'move', row: 9 }] }), show({ head: [5, 7], coconuts: [{ id: 1, state: 'move', row: 9 }] })]).toEqual([[], []]);
  });
  it('the rolling ends with the coconut, and not while another one still rolls', () => {
    show({ coconuts: [{ id: 1, state: 'move', row: 4 }, { id: 2, state: 'move', col: 6 }] });
    expect(show({ coconuts: [{ id: 2, state: 'move', col: 6 }] })).toEqual([]);
    expect(show({})).toEqual(['-coconutRoll']);
  });
  it('the next one of the same lane rolls again', () => {
    show({ coconuts: [{ id: 1, state: 'move', row: 4 }] });
    show({ coconuts: [{ id: 1, state: 'warn', row: 4 }] });
    expect(show({ coconuts: [{ id: 1, state: 'move', row: 4 }] })).toEqual(['coconutRoll']);
  });
  it.each(['paused', 'over'] as const)('stops when the run is %s and does not start again after it', status => {
    const rolls: Board = { coconuts: [{ id: 1, state: 'move', row: 4 }] };
    show(rolls);
    expect(show(rolls, status)).toContain('-coconutRoll');
    expect([show(rolls, 'countdown'), show(rolls)]).toEqual([[], []]);
  });
});

/** The first 10 s of level 20 with a snake that stands still. */
function stand(...snake: [number, number][]): [string, number][] {
  const sim = createSimInternal(shipped, 5, { startLevel: 20 }, { directorEnabled: false, freezeSnake: true });
  (stateOf(sim) as SimState).snake = snake.map(([x, y]) => ({ x, y }));
  const got: [string, number][] = [];
  for (let ms = 20; ms <= 10_000; ms += 20) {
    sim.advance(20);
    sounds.update(sim.snapshot(), 'playing');
    for (const name of take()) if (!name.startsWith('-')) got.push([name, Math.round(ms / 100) / 10]);
  }
  return got;
}
describe('AUD-R22 level 20 as it ships', () => {
  it('in the court: its two spikes and both gates, no coconut', () => {
    expect(stand([7, 7], [6, 7], [5, 7])).toEqual([['spikeUp', 2.7], ['gateShut', 3.3], ['gateShut', 5.7], ['spikeUp', 6.3], ['gateShut', 8.1], ['spikeUp', 9.9]]);
  });
  it('above the fort: the coconuts of the top row and the left column, the north gate', () => {
    expect(stand([4, 2], [4, 1], [4, 0])).toEqual([['coconutRoll', 1.5], ['gateShut', 3.3], ['coconutRoll', 6.9], ['gateShut', 8.1], ['coconutRoll', 8.7]]);
  });
});
