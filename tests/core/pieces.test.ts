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
