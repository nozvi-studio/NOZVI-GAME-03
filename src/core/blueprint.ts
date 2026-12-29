// src/core/blueprint.ts - BP-R1..R3, BP-R10..R14 biome blueprints: one map per biome, cell = kind + stage (the level inside the biome where it appears).
import type { Balance } from './balance';
import { boardSize, startOffset } from './board';
import { inBounds, key, reachable } from './grid';
import { biome } from './level';
import { isPatrol, liveObjects, parsePieces, pieceAtStage, type PieceFamily, type PieceSpec } from './pieces';
import type { Cell, TableFamily } from './types';

export type BlueprintKind = 'R' | 'F' | 'I' | 'M';
export interface BlueprintTile { x: number; y: number; kind: BlueprintKind; stage: number }
export interface Blueprint { biome: number; name: string; size: number; tiles: BlueprintTile[];
  /** HM-R1 timed pieces; absent when the blueprint has none. */
  pieces?: PieceSpec[] }
export interface BlueprintSet { blueprints: Blueprint[] }
export interface BlueprintLayout { id: string; name: string; tiles: { x: number; y: number; kind: BlueprintKind }[] }
export type Mirror = 0 | 1 | 2 | 3;

const FREE_CELL = '..';
const CELL = /^(\S)(\d)$/;
const KINDS: readonly string[] = ['R', 'F', 'I', 'M'];
const MIRRORS: readonly Mirror[] = [0, 1, 2, 3];
const NEIGHBOURS: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const BLOCK: readonly (readonly [number, number])[] = [[0, 0], [-1, 0], [0, -1], [-1, -1]];
const isWallKind = (k: BlueprintKind): boolean => k === 'R' || k === 'F';

/**
 * BP-R11 (owner 2026-12-03, option B) traps only: a 1-wide dead end, or a pocket that hangs off one narrow gate cell
 * and has no fully free 2 x 2 block to turn in. 1-wide passages open at both ends are allowed.
 */
function trapIssues(free: (x: number, y: number) => boolean, cells: readonly Cell[]): { text: string; cells: Cell[] }[] {
  const out: { text: string; cells: Cell[] }[] = [], seen = new Set<string>();
  const id = (c: Cell): string => `${c.x},${c.y}`;
  const nbrs = (c: Cell, ok: (x: number, y: number) => boolean): Cell[] =>
    NEIGHBOURS.map(([ox, oy]) => ({ x: c.x + ox, y: c.y + oy })).filter(p => ok(p.x, p.y));
  // dead ends: peel free cells with at most one free neighbour, again and again
  const alive = new Set(cells.map(id)), isAlive = (x: number, y: number) => alive.has(`${x},${y}`);
  for (let changed = true; changed;) {
    changed = false;
    for (const c of cells) if (alive.has(id(c)) && nbrs(c, isAlive).length <= 1 && alive.size > 1) { alive.delete(id(c)); changed = true; }
  }
  const dead = cells.filter(c => !alive.has(id(c)));
  if (dead.length) { out.push({ text: `dead end 1 cell wide at ${dead.map(id).join(' ')}`, cells: dead }); dead.forEach(c => seen.add(id(c))); }
  // pockets: remove one narrow gate (not inside a free 2 x 2 block); a cut-off part with no free 2 x 2 block is a trap
  const roomy = (x: number, y: number, ok: (x: number, y: number) => boolean) => BLOCK.some(([ox, oy]) =>
    ok(x + ox, y + oy) && ok(x + ox + 1, y + oy) && ok(x + ox, y + oy + 1) && ok(x + ox + 1, y + oy + 1));
  for (const g of cells) {
    if (!alive.has(id(g)) || roomy(g.x, g.y, free)) continue;
    const open = (x: number, y: number) => isAlive(x, y) && !(x === g.x && y === g.y);
    const done = new Set<string>(), parts: Cell[][] = [];
    for (const start of nbrs(g, open)) {
      if (done.has(id(start))) continue;
      const part: Cell[] = [start]; done.add(id(start));
      for (let i = 0; i < part.length; i++) for (const p of nbrs(part[i]!, open)) if (!done.has(id(p))) { done.add(id(p)); part.push(p); }
      parts.push(part);
    }
    parts.sort((a, c) => c.length - a.length);
    for (const part of parts.slice(1)) { // parts[0] is the main region
      const inPart = new Set(part.map(id)), member = (x: number, y: number) => inPart.has(`${x},${y}`);
      if (part.some(c => roomy(c.x, c.y, member))) continue; // room to turn
      const fresh = part.filter(c => !seen.has(id(c)));
      if (!fresh.length) continue;
      [g, ...part].forEach(c => seen.add(id(c)));
      out.push({ text: `pocket behind the 1-wide gate ${id(g)} has no 2 x 2 room to turn`, cells: [g, ...part] });
    }
  }
  return out;
}

/** BP-R3 position of a level inside its biome, 1..perBiome. */
export const levelInBiome = (b: Balance, level: number): number => ((level - 1) % b.level.perBiome) + 1;
const firstLevelOf = (b: Balance, bi: number): number => (bi - 1) * b.level.perBiome + 1;

// BP-R3 (FT-3) a seed hash, independent of the sim RNG stream.
function mix(seed: number, salt: number): number {
  let h = (seed ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** BP-R3 one mirror per biome per run, picked from the run seed (used only when fixedTerrain.variants is true). */
export const variantFor = (b: Balance, level: number, seed: number): Mirror => (mix(seed, biome(b, level)) % MIRRORS.length) as Mirror;

// BP-R3 0 original, 1 mirror left-right, 2 mirror top-bottom, 3 both (rotate 180), on an n x n blueprint.
const mirrorTile = <T extends { x: number; y: number }>(t: T, v: Mirror, n: number): T =>
  ({ ...t, x: v & 1 ? n - 1 - t.x : t.x, y: v & 2 ? n - 1 - t.y : t.y });

/** BP-R3 layout of a level: its biome's blueprint tiles with stage <= levelInBiome, mirrored when variants is on. */
export function blueprintLayout(set: BlueprintSet, b: Balance, level: number, seed: number): BlueprintLayout {
  const bi = biome(b, level), bp = set.blueprints.find(x => x.biome === bi);
  if (!bp) throw new Error(`blueprintLayout: no blueprint for biome ${bi}`);
  const stage = levelInBiome(b, level), v = b.fixedTerrain.variants ? variantFor(b, level, seed) : 0;
  const tiles = bp.tiles.filter(t => t.stage <= stage).map(t => mirrorTile({ x: t.x, y: t.y, kind: t.kind }, v, bp.size));
  return { id: `b${bi}`, name: bp.name, tiles };
}

/** HM-R1 the timed pieces of a level: stage <= levelInBiome, with the speed of that stage, mirrored like the tiles. */
export function layoutPieces(set: BlueprintSet, b: Balance, level: number, seed: number): PieceSpec[] {
  const bi = biome(b, level), bp = set.blueprints.find(x => x.biome === bi), stage = levelInBiome(b, level);
  if (!bp?.pieces) return [];
  const v = b.fixedTerrain.variants ? variantFor(b, level, seed) : 0;
  return bp.pieces.filter(p => p.stage <= stage).map(p => pieceAtStage(p, stage))
    .map(p => ({ ...p, cells: p.cells.map(c => mirrorTile(c, v, bp.size)) }));
}

/** HM-R13 the two patrol monsters share one introduction; a hedge has the one of the random hedges. */
const introName = (family: PieceFamily): TableFamily => (isPatrol(family) ? 'npc' : family === 'hedge' ? 'maze' : family);
/** HM-R13 the family that a level shows for the first time in the game. */
export function pieceIntro(set: BlueprintSet, b: Balance, level: number): TableFamily | undefined {
  const firstLevel = (name: TableFamily): number => Math.min(...set.blueprints.flatMap(bp =>
    (bp.pieces ?? []).filter(p => introName(p.family) === name).map(p => firstLevelOf(b, bp.biome) + p.stage - 1)));
  return layoutPieces(set, b, level, 0).map(p => introName(p.family)).find(name => firstLevel(name) === level);
}

/** BP-R10..R14 and the ice ring rule (BP-R7 lead ruling) on every level of the biome (and every mirror when variants is on); empty = fair. */
export function checkBlueprint(bp: Blueprint, b: Balance): string[] {
  return checkBlueprintIssues(bp, b).map(i => `b${bp.biome} L${i.level}${i.variant ? ' v' + i.variant : ''}: ${i.text} (${i.rule})`);
}

/** BPE-R6 one design-check failure: the level inside the biome, the rule, the cells it names (may be empty) and the text. */
export interface BlueprintIssue { level: number; variant: Mirror; rule: string; cells: { x: number; y: number }[]; text: string }

/** BP-R12 / BPE-R5 the snake start cells and the `startAhead` cells ahead of the head on an n x n grid. */
export function startLane(b: Balance, n: number): Cell[] {
  const o = startOffset(b, { cols: n, rows: n }), [dx, dy] = b.snake.startDir;
  const start: Cell[] = b.snake.start.map(([x, y]) => ({ x: x! + o, y: y! + o })), head = start[0]!;
  return [...start, ...Array.from({ length: b.fixedTerrain.startAhead }, (_, i) => ({ x: head.x + dx! * (i + 1), y: head.y + dy! * (i + 1) }))];
}

/** BPE-R6 the BP-R7 / BP-R10..R14 checks as structured issues (checkBlueprint formats them as strings). */
export function checkBlueprintIssues(bp: Blueprint, b: Balance): BlueprintIssue[] {
  const ft = b.fixedTerrain, n = bp.size, out: BlueprintIssue[] = [];
  const lane = startLane(b, n);
  // BP-R12 (owner 2026-12-03) the start lane must be free only on levels where a run can start: level 1 and the checkpoint starts.
  const runStarts = new Set([1, ...b.checkpoints.milestones.map(m => m.start)]);
  const maxSolid = Math.floor(n * n * ft.maxFractionByBiome[bp.biome - 1]!);
  for (let stage = 1; stage <= b.level.perBiome; stage++) for (const v of ft.variants ? MIRRORS : [0 as Mirror]) {
    const say = (m: string, rule: string, cells: { x: number; y: number }[] = []) => out.push({ level: stage, variant: v, rule, cells, text: m });
    const tiles = bp.tiles.filter(t => t.stage <= stage).map(t => mirrorTile(t, v, n));
    const kindAt = new Map(tiles.map(t => [key(n, t.x, t.y), t.kind]));
    const wall = (x: number, y: number) => { const k = kindAt.get(key(n, x, y)); return k !== undefined && isWallKind(k); };
    const free = (x: number, y: number) => inBounds(n, n, x, y) && !wall(x, y);
    const walls = tiles.filter(t => isWallKind(t.kind)).length;
    // BP-R13 outer ring free
    for (const t of tiles) if (t.x <= 0 || t.y <= 0 || t.x >= n - 1 || t.y >= n - 1) say(`tile ${t.x},${t.y} on the outer ring`, 'BP-R13', [{ x: t.x, y: t.y }]);
    // BP-R14 budgets
    if (walls > maxSolid) say(`${walls} solid cells > ${maxSolid}`, 'BP-R14');
    if (walls > ft.maxRigs) say(`${walls} rigged cells > ${ft.maxRigs}`, 'BP-R14');
    const timed = (bp.pieces ?? []).filter(p => p.stage <= stage).map(p => pieceAtStage(p, stage)), live = walls + liveObjects(timed);
    if (timed.length && live > ft.maxRigs) say(`${live} live objects > ${ft.maxRigs}`, 'HM-R11');
    if (bp.biome === 1 && stage === 1 && tiles.length > ft.firstMaxCells) say(`${tiles.length} tiles > ${ft.firstMaxCells}`, 'BP-R14');
    // BP-R12 start cells and the cells ahead hold no tile of any kind (run-start levels only)
    if (runStarts.has(firstLevelOf(b, bp.biome) + stage - 1)) {
      const held = (c: Cell): boolean => kindAt.has(key(n, c.x, c.y)) || timed.some(p => p.cells.some(q => q.x === c.x && q.y === c.y));
      for (const c of lane) if (held(c)) say(`start lane cell ${c.x},${c.y} holds a tile`, 'BP-R12', [c]);
    }
    // BP-R10 free cells (I/M count as free) form one region
    const freeList: Cell[] = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (free(x, y)) freeList.push({ x, y });
    if (freeList.length && reachable(n, n, freeList[0]!, wall).size !== freeList.length) say('free cells are not one region', 'BP-R10');
    for (const t of trapIssues(free, freeList)) say(t.text, 'BP-R11', t.cells);
    // BP-R7 lead ruling (MEC-012-R7 ring): every non-ice 4-neighbour of an ice cell is on the grid and not R/F
    for (const t of tiles) if (t.kind === 'I') for (const [ox, oy] of NEIGHBOURS) {
      const x = t.x + ox, y = t.y + oy; // key() of an off-grid cell aliases another cell, so bounds come first
      if (!inBounds(n, n, x, y) || wall(x, y)) say(`ice cell ${t.x},${t.y} touches a solid or off-grid cell ${x},${y}`, 'BP-R7', [{ x: t.x, y: t.y }]);
    }
  }
  return out;
}

/** BP-R1 / BP-R2 validate config/terrain.json against the balance; throws once listing every problem. */
export function parseBlueprints(json: unknown, b: Balance): BlueprintSet {
  const list = (json as { blueprints?: unknown } | null)?.blueprints;
  if (!Array.isArray(list)) throw new Error('terrain.json: blueprints must be an array');
  const errors: string[] = [], biomes = Math.ceil(b.level.maxLevel / b.level.perBiome);
  const parsed: { bp: Blueprint; ok: boolean }[] = [];
  list.forEach((raw, i) => {
    const r = raw as { biome?: unknown; name?: unknown; rows?: unknown; pieces?: unknown } | null;
    const bi = r?.biome, tag = Number.isInteger(bi) ? `b${bi as number}` : `blueprints[${i}]`, before = errors.length;
    if (!Number.isInteger(bi) || (bi as number) < 1 || (bi as number) > biomes) { errors.push(`${tag}: biome must be an integer in 1..${biomes}`); return; }
    if (parsed.some(p => p.bp.biome === bi)) { errors.push(`${tag}: duplicate blueprint`); return; }
    if (typeof r!.name !== 'string' || !r!.name) errors.push(`${tag}: name must be a non-empty string`);
    const size = boardSize(b, firstLevelOf(b, bi as number)).cols, rows = r!.rows, tiles: BlueprintTile[] = [];
    if (!Array.isArray(rows) || rows.length !== size) errors.push(`${tag}: rows must have ${size} entries`);
    else rows.forEach((row, y) => {
      const cells = typeof row === 'string' ? row.split(' ') : [];
      if (cells.length !== size) { errors.push(`${tag}: row ${y} must have ${size} cells separated by one space`); return; }
      cells.forEach((c, x) => {
        if (c === FREE_CELL) return;
        const m = CELL.exec(c), where = `${tag} cell ${x},${y} '${c}'`;
        if (!m) errors.push(`${where}: malformed (expected .. or kind + stage)`);
        else if (!KINDS.includes(m[1]!)) errors.push(`${where}: unknown kind (R, F, I or M)`);
        else if (Number(m[2]) < 1 || Number(m[2]) > b.level.perBiome) errors.push(`${where}: stage must be 1..${b.level.perBiome}`);
        else tiles.push({ x, y, kind: m[1] as BlueprintKind, stage: Number(m[2]) });
      });
    });
    const pieces = r!.pieces === undefined ? undefined : parsePieces(r!.pieces, b, size, tiles, tag, errors);
    const bp: Blueprint = { biome: bi as number, name: r!.name as string, size, tiles, ...(pieces ? { pieces } : {}) };
    parsed.push({ bp, ok: errors.length === before });
  });
  for (let bi = 1; bi <= biomes; bi++) if (!parsed.some(p => p.bp.biome === bi)) errors.push(`b${bi}: missing blueprint`);
  for (const p of parsed) if (p.ok) errors.push(...checkBlueprint(p.bp, b)); // design checks only on well-formed blueprints
  if (errors.length) throw new Error('terrain.json: ' + errors.join('; '));
  return { blueprints: parsed.map(p => p.bp) };
}
