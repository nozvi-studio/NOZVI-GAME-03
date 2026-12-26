// BPE-R2..R5, R7 pure grid model of one biome blueprint plus the config/terrain.json reader/writer. No DOM.
import { checkBlueprintIssues, type Blueprint, type BlueprintIssue } from '../../src/core/blueprint';
import { parsePieces } from '../../src/core/pieces';
import type { Balance, BlueprintKind } from '../../src/core';
import type { Offsets } from './stamps';

export interface EditorCell { kind: BlueprintKind; stage: number }
export interface Grid { size: number; cells: readonly (EditorCell | null)[] }
/** `pieces`: HM-R1 timed pieces; the editor does not draw them, it only keeps them. */
export interface RawBlueprint { biome: number; name: string; rows: string[]; pieces?: unknown[] }
export interface Pos { x: number; y: number }

const FREE = '..';
const CELL = /^([RFIM])(\d)$/;

/** BPE-R2 grid from BP-R1 rows (unknown cells read as empty; the game's parser reports them). */
export function gridFromRows(rows: readonly string[], size: number): Grid {
  const cells: (EditorCell | null)[] = Array(size * size).fill(null);
  rows.forEach((row, y) => row.split(' ').forEach((c, x) => {
    const m = CELL.exec(c);
    if (m && x < size && y < size) cells[y * size + x] = { kind: m[1] as BlueprintKind, stage: Number(m[2]) };
  }));
  return { size, cells };
}

/** BPE-R2 BP-R1 rows: `..` or kind + stage, one space between cells. */
export const rowsFromGrid = (g: Grid): string[] => Array.from({ length: g.size }, (_, y) =>
  Array.from({ length: g.size }, (_, x) => { const c = g.cells[y * g.size + x]; return c ? `${c.kind}${c.stage}` : FREE; }).join(' '));

export const stampAt = (cells: Offsets, x: number, y: number): Pos[] => cells.map(([dx, dy]) => ({ x: x + dx, y: y + dy }));

/** BPE-R4 every cell inside the grid and off the outer ring (BP-R13). */
export const canPlace = (g: Grid, cells: readonly Pos[]): boolean =>
  cells.every(({ x, y }) => x >= 1 && y >= 1 && x <= g.size - 2 && y <= g.size - 2);

/** BPE-R3 write kind + stage on every cell (overwrites). Callers check canPlace first. */
export function place(g: Grid, cells: readonly Pos[], kind: BlueprintKind, stage: number): Grid {
  const next = [...g.cells];
  for (const { x, y } of cells) if (x >= 0 && y >= 0 && x < g.size && y < g.size) next[y * g.size + x] = { kind, stage };
  return { size: g.size, cells: next };
}

export function eraseAt(g: Grid, x: number, y: number): Grid {
  const next = [...g.cells]; next[y * g.size + x] = null; return { size: g.size, cells: next };
}

/** BPE-R5 tiles shown at `level` of the biome (stage <= level), row-major order. */
export const layoutAt = (g: Grid, level: number): (Pos & EditorCell)[] =>
  g.cells.flatMap((c, i) => (c && c.stage <= level ? [{ x: i % g.size, y: Math.floor(i / g.size), ...c }] : []));

/** BPE-R6 the Blueprint the core checks expect. */
export const blueprintOf = (biome: number, name: string, g: Grid): Blueprint => ({ biome, name, size: g.size, tiles: layoutAt(g, Infinity) });

/** BPE-R5 the checks of a draft, with the timed pieces the biome holds (HM-R1): the game refuses a file that fails any of them. */
export function issuesFor(raw: RawBlueprint, name: string, g: Grid, b: Balance): BlueprintIssue[] {
  const bp = blueprintOf(raw.biome, name, g), errors: string[] = [];
  if (raw.pieces) bp.pieces = parsePieces(raw.pieces, b, g.size, bp.tiles, `b${raw.biome}`, errors);
  return [...errors.map(text => ({ level: 1, variant: 0 as const, rule: 'HM-R1', cells: [], text })), ...checkBlueprintIssues(bp, b)];
}

/** BPE-R7 shape check of a terrain.json object (the game's parseBlueprints still runs the full BP checks). */
export function rawFromJson(json: unknown): RawBlueprint[] {
  const list = (json as { blueprints?: unknown } | null)?.blueprints;
  if (!Array.isArray(list)) throw new Error('blueprints must be an array');
  return list.map((r: { biome?: unknown; name?: unknown; rows?: unknown; pieces?: unknown }, i) => {
    if (!Number.isInteger(r?.biome)) throw new Error(`blueprints[${i}].biome must be an integer`);
    if (typeof r.name !== 'string' || !r.name) throw new Error(`blueprints[${i}].name must be a non-empty string`);
    if (!Array.isArray(r.rows) || !r.rows.every(x => typeof x === 'string')) throw new Error(`blueprints[${i}].rows must be strings`);
    if (r.pieces !== undefined && !Array.isArray(r.pieces)) throw new Error(`blueprints[${i}].pieces must be an array`);
    return { biome: r.biome as number, name: r.name, rows: r.rows as string[], ...(r.pieces ? { pieces: r.pieces as unknown[] } : {}) };
  });
}

/** BPE-R7 config/terrain.json in the repo layout: one blueprint per block, one row or piece per line, LF. */
export const formatTerrain = (list: readonly RawBlueprint[]): string =>
  '{ "blueprints": [\n' + list.map(bp => `  { "biome": ${bp.biome}, "name": ${JSON.stringify(bp.name)}, "rows": [\n`
    + bp.rows.map(r => `    ${JSON.stringify(r)}`).join(',\n') + ' ]'
    + (bp.pieces?.length ? `, "pieces": [\n${bp.pieces.map(p => `    ${JSON.stringify(p)}`).join(',\n')} ]` : '') + ' }').join(',\n') + '\n] }\n';
