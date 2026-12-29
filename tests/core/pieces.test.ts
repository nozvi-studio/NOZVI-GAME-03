// HM-R1 / HM-R11 / HM-R13 authored timed pieces: what a blueprint may say about them.
import { describe, expect, it } from 'vitest';
import terrain from '../../config/terrain.json';
import { layoutPieces, parseBlueprints, pieceIntro, type Blueprint } from '../../src/core/blueprint';
import raw from '../../config/balance.json';
import { parseBalance } from '../../src/core/balance';

const b = parseBalance(structuredClone(raw));
type Raw = { blueprints: { biome: number; name: string; rows: string[]; pieces?: unknown }[] };
const empty = (n: number): string[] => Array.from({ length: n }, () => Array(n).fill('..').join(' '));
const gate = { id: 'g', family: 'gate', stage: 2, cells: [[7, 4]], periodMs: 4800, offsetMs: 2400 };
const spike = { id: 's', family: 'spike', stage: 3, cells: [[3, 6], [3, 7]], periodMs: 3600, offsetMs: 0 };
const coco = { id: 'c', family: 'coconut', stage: 1, lane: { axis: 'row', index: 3, from: 'end' }, periodMs: 7200, offsetMs: 0 };
const trip = (cells: number, cellMs: number): number => 2 * (cells - 1) * cellMs;
const cat = { id: 'cat', family: 'cat', stage: 1, route: [[4, 4], [5, 4], [6, 4]], periodMs: trip(3, raw.npc.variants.cat.cellMs), offsetMs: 0 };
const pot = { id: 'pot', family: 'chicken', stage: 3, route: [[2, 2], [2, 3], [2, 4]], cellMs: 300, periodMs: trip(3, 300), offsetMs: 0,
  fromStage: { 4: { cellMs: 220, periodMs: trip(3, 220) } } };
const hedge = { id: 'h', family: 'hedge', stage: 1, cells: [[7, 3], [8, 3]], periodMs: 28800, offsetMs: 0, fromStage: { 5: { periodMs: 14400 } } };
const storm = { id: 'storm', family: 'shrink', stage: 2, periodMs: 28800, offsetMs: 4000, fromStage: { 5: { periodMs: 14400 } } };
const bomb = { id: 'bomb', family: 'bomb', stage: 3, cells: [[7, 11]], periodMs: 7200, offsetMs: 0 };
/** The shipped file with an empty biome 4 that holds these pieces. */
const parse = (pieces: unknown, rows = empty(15)) => {
  const raw = structuredClone(terrain) as Raw;
  Object.assign(raw.blueprints[3]!, { rows, pieces });
  return parseBlueprints(raw, b);
};
const b4 = (pieces: unknown): Blueprint => parse(pieces).blueprints[3]!;

describe('HM-R1 pieces of a blueprint', () => {
  it('HM-R1 cells and lanes become specs; a lane lists its cells in rolling order', () => {
    const [g, s, c] = b4([gate, spike, coco]).pieces!;
    expect(g).toEqual({ id: 'g', family: 'gate', stage: 2, periodMs: 4800, offsetMs: 2400, cells: [{ x: 7, y: 4 }] });
    expect(s!.cells).toHaveLength(2);
    expect([c!.cells[0], c!.cells[14]]).toEqual([{ x: 14, y: 3 }, { x: 0, y: 3 }]);
  });
  it('HM-R1 a blueprint without pieces stays as it was', () => {
    expect('pieces' in parse(undefined).blueprints[0]!).toBe(false);
  });
  it.each([
    ['not a list', {}, /pieces must be an array/],
    ['unknown family', [{ ...gate, family: 'bird' }], /unknown family/],
    ['stage', [{ ...gate, stage: 6 }], /stage must be 1\.\.5/],
    ['period shorter than the phases', [{ ...gate, periodMs: 4799 }], /periodMs must be .*4800/],
    ['offset outside the period', [{ ...gate, offsetMs: 4800 }], /offsetMs/],
    ['off the grid', [{ ...gate, cells: [[15, 4]] }], /15,4 is off the grid/],
    ['outer ring', [{ ...spike, cells: [[0, 4]] }], /outer ring/],
    ['no cells', [{ ...gate, cells: [] }], /cells/],
    ['no lane', [{ ...coco, lane: undefined }], /lane/],
    ['same id', [gate, { ...gate, cells: [[8, 8]] }], /duplicate id/],
    ['two pieces on one cell', [gate, { ...spike, cells: [[7, 4]] }], /7,4 is taken/],
    ['no route', [{ ...cat, route: undefined }], /route/],
    ['a route of one cell', [{ ...cat, route: [[4, 4]] }], /route/],
    ['a route with a gap', [{ ...cat, route: [[4, 4], [6, 4], [7, 4]] }], /route/],
    ['a route that crosses itself', [{ ...cat, route: [[4, 4], [5, 4], [4, 4]] }], /4,4 is taken/],
    ['a route on the outer ring', [{ ...cat, route: [[0, 4], [1, 4], [2, 4]] }], /outer ring/],
    ['a period that is not the round trip', [{ ...cat, periodMs: 4800 }], /periodMs must be the round trip/],
    ['a speed on a gate', [{ ...gate, cellMs: 300 }], /cellMs/],
    ['a later stage before the first', [{ ...pot, fromStage: { 3: { cellMs: 220, periodMs: trip(3, 220) } } }], /fromStage/],
    ['a later period that is not the round trip', [{ ...pot, fromStage: { 4: { cellMs: 220, periodMs: 1000 } } }], /round trip/],
    ['a hedge that is up for more than half its period', [{ ...hedge, periodMs: 6000 }], /periodMs must be .*6102/],
    ['a hedge with a speed', [{ ...hedge, cellMs: 300 }], /cellMs/],
    ['a later period that does not divide the first', [{ ...hedge, fromStage: { 5: { periodMs: 10000 } } }], /divide 28800/],
    ['a later offset outside its period', [{ ...hedge, fromStage: { 5: { periodMs: 14400, offsetMs: 14400 } } }], /offsetMs/],
    ['a later stage written in another way', [{ ...hedge, fromStage: { '05': { periodMs: 14400 } } }], /fromStage must name stages/],
    ['another rhythm for a gate', [{ ...gate, fromStage: { 3: { periodMs: 4800 } } }], /fromStage/],
    ['a storm with cells', [{ ...storm, cells: [[0, 0]] }], /outer ring/],
    ['a storm shorter than its phases', [{ ...storm, periodMs: 8000, offsetMs: 0 }], /periodMs must be .*8450/],
    ['a lane through the storm ring', [{ ...storm, stage: 1 }, coco], /is taken/],
    ['a bomb with two cells', [{ ...bomb, cells: [[7, 11], [8, 11]] }], /exactly one cell/],
    ['a bomb shorter than its phases', [{ ...bomb, periodMs: 4200 }], /periodMs must be/],
    ['a turn that is not a full set of cycles', [{ ...spike, turn: { roundMs: 10000, fromMs: 0, toMs: 5000 } }], /turn roundMs/],
    ['a turn that ends before it starts', [{ ...spike, turn: { roundMs: 28800, fromMs: 7200, toMs: 7200 } }], /turn/],
    ['a turn without a cycle start', [{ ...spike, turn: { roundMs: 28800, fromMs: 100, toMs: 3000 } }], /no cycle starts/],
    ['a turn for a hedge', [{ ...hedge, turn: { roundMs: 28800, fromMs: 0, toMs: 28800 } }], /turn/],
    ['a piece on a lane', [coco, { ...spike, cells: [[5, 3]] }], /5,3 is taken/],
  ])('HM-R1 rejects: %s', (_name, pieces, message) => {
    expect(() => parse(pieces)).toThrow(message);
  });
  it('HM-R1 rejects a piece on a wall; lanes may cross each other', () => {
    const rows = empty(15);
    rows[4] = rows[4]!.split(' ').map((c, x) => (x === 7 ? 'F1' : c)).join(' ');
    expect(() => parse([gate], rows)).toThrow(/7,4 is taken/);
    expect(() => parse([coco, { ...coco, id: 'c2', lane: { axis: 'col', index: 2, from: 'start' } }])).not.toThrow();
  });
  it('HM-R11 walls and timed objects together stay within the limit', () => {
    const many = Array.from({ length: 41 }, (_, i) => [1 + (i % 13), 1 + 2 * Math.floor(i / 13)]);
    expect(() => parse([{ ...spike, cells: many }])).toThrow(/HM-R11/);
  });
});

describe('HM-R13 stages', () => {
  const set = parse([gate, spike, coco, { ...gate, id: 'g2', stage: 4, cells: [[7, 10]] }]);
  it('BP-R3 a level holds the pieces up to its stage', () => {
    expect([15, 16, 17, 18, 19].map(l => layoutPieces(set, b, l, 1).map(p => p.id).join())).toEqual(['', 'c', 'g,c', 'g,s,c', 'g,s,c,g2']);
  });
  it('HM-R13 a family is introduced on the first level that has it, once', () => {
    expect([15, 16, 17, 18, 19].map(l => pieceIntro(set, b, l))).toEqual([undefined, 'coconut', 'gate', 'spike', undefined]);
  });
});
describe('HM-R1 HM-R5 HM-R11 HM-R13 hedges, storm and bombs', () => {
  it('HM-R1 the storm takes the whole outer ring', () => {
    const cells = b4([storm]).pieces![0]!.cells;
    expect(cells).toHaveLength(56);
    expect(cells.every(c => c.x === 0 || c.y === 0 || c.x === 14 || c.y === 14)).toBe(true);
  });
  it('HM-R5 a later stage can give another rhythm; without an offset the first one stays', () => {
    const set = parse([hedge, storm, { ...hedge, id: 'h2', cells: [[7, 9]], offsetMs: 14400, fromStage: { 5: { periodMs: 14400, offsetMs: 7200 } } }]);
    const at = (level: number) => layoutPieces(set, b, level, 1).map(p => [p.id, p.periodMs, p.offsetMs]);
    expect(at(19)).toEqual([['h', 28800, 0], ['storm', 28800, 4000], ['h2', 28800, 14400]]);
    expect(at(20)).toEqual([['h', 14400, 0], ['storm', 14400, 4000], ['h2', 14400, 7200]]);
  });
  it('HM-R13 each of the three has its own introduction', () => {
    const set = parse([hedge, storm, bomb]);
    expect([16, 17, 18, 19].map(l => pieceIntro(set, b, l))).toEqual(['maze', 'shrink', 'bomb', undefined]);
  });
  it('HM-R11 of two hedge pairs that are never up together only one counts; the ring does not count', () => {
    const row = (y: number) => Array.from({ length: 13 }, (_, i) => [1 + i, y]);
    const walls = { ...spike, stage: 1, cells: [...row(1), ...row(3)] }, pair = { ...hedge, cells: row(5), fromStage: undefined };
    const second = (offsetMs: number) => ({ ...pair, id: 'h2', cells: row(9), offsetMs });
    expect(() => parse([walls, pair, second(14400), storm])).not.toThrow();
    expect(() => parse([walls, pair, second(7200)])).toThrow(/52 live objects/);
  });
});
describe('HM-R1 HM-R13 patrols', () => {
  it('HM-R1 a route keeps its order and takes the speed of its monster unless it has its own', () => {
    const [c, p] = b4([cat, pot]).pieces!;
    expect(c).toMatchObject({ family: 'cat', cellMs: raw.npc.variants.cat.cellMs, cells: [{ x: 4, y: 4 }, { x: 5, y: 4 }, { x: 6, y: 4 }] });
    expect(p).toMatchObject({ family: 'chicken', cellMs: 300 });
  });
  it('HM-R1 a later stage can give another speed', () => {
    const set = parse([pot]), at = (level: number) => layoutPieces(set, b, level, 1)[0];
    expect(at(17)).toBeUndefined();
    expect(at(18)).toMatchObject({ cellMs: 300, periodMs: trip(3, 300) });
    expect(at(19)).toMatchObject({ cellMs: 220, periodMs: trip(3, 220) });
    expect(at(20)).toMatchObject({ cellMs: 220 });
  });
  it('HM-R13 both monsters share one introduction, on the first level that has one of them', () => {
    const raw5 = structuredClone(terrain) as Raw;
    raw5.blueprints.forEach(bp => { delete bp.pieces; });
    Object.assign(raw5.blueprints[3]!, { rows: empty(15), pieces: [cat, pot] });
    const set = parseBlueprints(raw5, b);
    expect([15, 16, 17, 18, 19].map(l => pieceIntro(set, b, l))).toEqual([undefined, 'npc', undefined, undefined, undefined]);
  });
  it('HM-R11 a monster counts as one object', () => {
    const many = Array.from({ length: 41 }, (_, i) => [1 + (i % 13), 5 + 2 * Math.floor(i / 13)]).slice(0, 38);
    expect(() => parse([{ ...spike, cells: many }, cat, { ...pot, stage: 1, fromStage: undefined }])).not.toThrow();
  });
});
