// src/core/balance.ts — Balance type + parseBalance (design §6): rules, economy and session numbers; presentation sections: src/game/config. GDD-7
import type { HazardFamily, LevelRow } from './types';
import { DEFAULT_FAMILIES } from './hazards/registry';
import { check, fail, isObj, listOf, namesOf, recordOf, type Spec } from './validate';
import type { BlueprintSet } from './blueprint';
import { parseSkinList, type SkinEntry } from './skinProfiles';

export type Pair = [number, number];
export type RockShapeKey = 'single' | 'lineH' | 'lineV' | 'corner' | 'block';
export type FenceShapeKey = 'L' | 'T' | 'Z' | 'F' | 'U' | 'plus';
export type FenceKind = 'line' | FenceShapeKey;
export interface MazeLayout { segments: [number, number, number, number][]; exclude: Pair[] }

/** MEC-003-R22 one slowdown tier, by the level just reached. */
export interface SlowdownTier { from: number; to: number; factor: number; easeMs: number }

interface GroundTileBalance {
  warnMs: number; lifeMs: number; lifeRandMs: number; tries: number; maxActive: number; mirrorChance: number;
  shapePool: string[]; shapes: Record<string, Pair[]>;
}

export interface Balance {
  board: { cols: number; rows: number; sizeByBiome?: number[] };
  snake: { start: Pair[]; startDir: Pair; maxQueuedTurns: number };
  speed: { startMs: number; minMs: number; msPerLevel: number };
  level: { maxLevel: number; perBiome: number; needBase: number; needStepLevels: number; table: LevelRow[] };
  levelUpSlowdown: { tiers: SlowdownTier[] };
  mango: {
    rotBaseMs: number; rotPerEatenMs: number; rotMinMs: number; goldenRotFactor: number; goldenChance: number;
    goldenMinEaten: number; points: { normal: number; golden: number }; progress: { normal: number; golden: number };
    nearHeadDist: number; rottenRockLifeMs: number; placeRetryMs: number;
  };
  fairness: { nearHeadDist: number; frontLaneCells: number; terrainNearHeadDist: number; minWarnMs: number; minWarnTicks: number; escapeHorizonMs: number };
  hazard: { crumbleMs: number };
  mud: GroundTileBalance & { tickFactor: number };
  ice: GroundTileBalance;
  coconut: { warnMs: number; cellMs: number; maxActive: number; tries: number };
  npc: { warnMs: number; lifeMs: number; lifeRandMs: number; maxActive: number; tries: number;
    variants: Record<'cat' | 'chicken', { weight: number; cellMs: number; routeLen: Pair }> };
  bird: { shadowMs: number; marginMs: number; maxActive: number };
  bomb: { warnMs: number; countdownMs: number; arm: number; maxActive: number; tries: number };
  shrink: { warnMs: number; closedMs: number; cooldownMs: number; maxActive: number };
  spike: { downMs: number; warnMs: number; upMs: number; showMs: number; lifeMs: number; lifeRandMs: number;
    maxActive: number; tries: number; shapePool: ('single' | 'pairH' | 'pairV')[];
    shapes: Record<'single' | 'pairH' | 'pairV', Pair[]> };
  gate: { landWarnMs: number; openMs: number; warnMs: number; closedMs: number; lifeMs: number; lifeRandMs: number;
    maxActive: number; tries: number; lineLen: Pair; shapePool: ('line' | 'U')[];
    shapes: { U: { cells: Pair[]; gateCells: Pair[] } } };
  rock: {
    warnMs: number; lifeMs: number; lifeRandMs: number; tries: number;
    shapes: Record<RockShapeKey, Pair[]>;
  };
  fence: {
    warnMs: number; lifeMs: number; lifeRandMs: number; tries: number; lineBase: number; lineExtraMax: number;
    gapMinLen: number; mirrorChance: number;
    shapes: Record<FenceShapeKey, Pair[]>;
  };
  maze: { warnMs: number; lifeMs: number; lifeRandMs: number; minCells: number; cooldownMs: number; layouts: MazeLayout[] };
  terrain: {
    periodMs: number; upMs: number; warnMs: number; startDelayMs: number; fadeOutMs: number; lifeMs: number;
    lifeRandMs: number; tries: number; minCells: number; waveChance: number; horizChance: number; waveLenMin: number;
    waveLenRand: number; waveWidth: number; waveDelayMs: number; checkerSize: number; maxActive: number;

  };
  fixedTerrain: { warnMs: number; firstMaxCells: number; startAhead: number;
    /** BP-R3 true = seed-picked mirror per biome; BP-R14 solid budget per biome (fraction of cells) and rigged-cell cap. */
    variants: boolean; maxFractionByBiome: number[]; maxRigs: number };
  /** BP-R2 parsed biome blueprints; absent = no fixed terrain (attached by withTerrain). */
  terrainSet?: BlueprintSet;
  director: {
    firstSpawnMs: number; intervalBaseMs: number; intervalPerLevelMs: number; intervalMinMs: number;
    capBase: number; capPerLevels: number; capMax: number; challengeIntervalFactor: number; challengeCapBonus: number;
    /** BP-R8 random director master switch (off in the shipped balance). */ enabled: boolean;
  };
  energy: { max: number; orbGain: number; goldenGain: number; orbSpawnIntervalMs: number; orbMax: number; orbLifeMs: number; orbBlinkMs: number; orbFromLevel: number };
  skills: {
    slowmo: { cost: number; durationMs: number; tickFactor: number; unlockLevel: number };
    tailSnip: { cost: number; minLength: number; wallLifeMs: number; unlockLevel: number };
    shield: { cost: number; durationMs: number; bonkPauseTicks: number; unlockLevel: number; invulnMs: number; terrainBreach: { w: number; len: number } };
    mangoRain: { cost: number; durationMs: number; dropsMin: number; dropsMax: number; barCapFraction: number; mangoLifeMs: number; mangoBlinkMs: number; unlockLevel: number };
  };
  loadout: { slots: number; secondSlotLevel: number; order: import('./types').SkillId[] };
  /** SKA-R15 skin profiles (shop order) and SKA-R18 price per tier. */
  skins: { list: SkinEntry[]; prices: { common: number; rare: number; epic: number }; debugGrant: number };
  /** MEC-010 marble machine odds, pity and duplicate conversion. */
  marbleMachine: {
    slots: { kind: 'coins' | 'mystery'; amount: number; weight: number }[]; weightTotal: number; pityLimit: number; shotCost: number;
    rarityWeights: { common: number; rare: number }; duplicateCoins: { common: number; rare: number }; debugMarbles: number;
    marblesPerMango: number; // MEC-009-R1
  };
  checkpoints: { milestones: { reach: number; start: number; requiresClear?: boolean }[]; carryRatio: number; carryMax: number; rampMangoes: number };
  log: { maxEntries: number; sessionGapMs: number };
}

/** MEC-018-R11 first level of the shrink hazard (biome 6 big event). */
const SHRINK_FROM_LEVEL = 27;
const ROCK_KEYS: readonly RockShapeKey[] = ['single', 'lineH', 'lineV', 'corner', 'block'];
const FENCE_SHAPE_KEYS: readonly FenceShapeKey[] = ['L', 'T', 'Z', 'F', 'U', 'plus'];
const FENCE_KINDS: readonly FenceKind[] = ['line', ...FENCE_SHAPE_KEYS];

const MARBLE_SLOTS = 5; // MEC-010-R7 five prize pockets
const slotKind = (v: unknown, path: string): void => { if (v !== 'coins' && v !== 'mystery') fail(path, 'must be "coins" or "mystery"'); };
const timed: Spec = { warnMs: 'int+', lifeMs: 'int+', lifeRandMs: 'int0' };
const groundTiles: Spec = { ...timed, tries: 'int+', maxActive: 'int+', mirrorChance: 'prob',
  shapePool: listOf((v, path) => { if (typeof v !== 'string') fail(path, 'must be a shape name'); }),
  shapes: (v, path) => {
    if (!isObj(v) || !Object.keys(v).length) fail(path, 'must contain shapes');
    for (const [name, shape] of Object.entries(v)) check(shape, 'pairs', path + '.' + name);
  },
};

const SPEC: Spec = {
  board: { cols: 'int+', rows: 'int+' },
  snake: { start: 'pairs', startDir: 'pair', maxQueuedTurns: 'int+' },
  speed: { startMs: 'int+', minMs: 'int+', msPerLevel: 'int0' },
  level: { maxLevel: 'int+', perBiome: 'int+', needBase: 'int+', needStepLevels: 'int+', table: listOf({
    from: 'int+', to: 'int+', weights: (v, path) => {
      if (!isObj(v)) fail(path, 'must be an object');
      for (const [key, value] of Object.entries(v)) {
        // MEC-004-R1 only registered director families may have table weights.
        if (!DEFAULT_FAMILIES.some(f => f.key === key && f.capClass !== 'none')) fail(path, 'unknown or non-director family ' + key);
        check(value, 'num0', path + '.' + key);
      }
    }, rockShapes: namesOf(ROCK_KEYS, true), fenceShapes: namesOf(FENCE_KINDS, true), rottenRocks: 'bool',
  }) },
  levelUpSlowdown: { tiers: listOf({ from: 'int+', to: 'int+', factor: 'num+', easeMs: 'int+' }, true) },
  mango: {
    rotBaseMs: 'int+', rotPerEatenMs: 'int0', rotMinMs: 'int+', goldenRotFactor: 'prob', goldenChance: 'prob',
    goldenMinEaten: 'int0', points: { normal: 'int+', golden: 'int+' }, progress: { normal: 'int+', golden: 'int+' },
    nearHeadDist: 'int+', rottenRockLifeMs: 'int+', placeRetryMs: 'int+',
  },
  fairness: { nearHeadDist: 'int+', frontLaneCells: 'int+', terrainNearHeadDist: 'int+', minWarnMs: 'int+', minWarnTicks: 'int+', escapeHorizonMs: 'int+' },
  hazard: { crumbleMs: 'int+' },
  mud: { ...groundTiles, tickFactor: 'num+' },
  ice: groundTiles,
  coconut: { warnMs: 'int+', cellMs: 'int+', maxActive: 'int+', tries: 'int+' },
  npc: { ...timed, maxActive: 'int+', tries: 'int+',
    variants: recordOf(['cat', 'chicken'], { weight: 'num0', cellMs: 'int+', routeLen: 'pair' }) },
  bird: { shadowMs: 'int+', marginMs: 'int0', maxActive: 'int+' },
  bomb: { warnMs: 'int+', countdownMs: 'int+', arm: 'int+', maxActive: 'int+', tries: 'int+' },
  shrink: { warnMs: 'int+', closedMs: 'int+', cooldownMs: 'int+', maxActive: 'int+' },
  spike: { ...timed, downMs: 'int+', upMs: 'int+', showMs: 'int+', maxActive: 'int+', tries: 'int+',
    shapePool: namesOf(['single', 'pairH', 'pairV']), shapes: recordOf(['single', 'pairH', 'pairV'], 'pairs') },
  gate: { ...timed, landWarnMs: 'int+', openMs: 'int+', closedMs: 'int+', maxActive: 'int+', tries: 'int+',
    lineLen: 'pair', shapePool: namesOf(['line', 'U']), shapes: { U: { cells: 'pairs', gateCells: 'pairs' } } },
  rock: { ...timed, tries: 'int+',
    shapes: recordOf(ROCK_KEYS, 'pairs') },
  fence: { ...timed, tries: 'int+', lineBase: 'int+', lineExtraMax: 'int0', gapMinLen: 'int+', mirrorChance: 'prob',
    shapes: recordOf(FENCE_SHAPE_KEYS, 'pairs') },
  maze: { ...timed, minCells: 'int+', cooldownMs: 'int+', layouts: listOf({ segments: listOf('quad'), exclude: 'pairs0' }) },
  terrain: {
    periodMs: 'int+', upMs: 'int+', warnMs: 'int+', startDelayMs: 'int0', fadeOutMs: 'int0', lifeMs: 'int+',
    lifeRandMs: 'int0', tries: 'int+', minCells: 'int+', waveChance: 'prob', horizChance: 'prob', waveLenMin: 'int+',
    waveLenRand: 'int+', waveWidth: 'int+', waveDelayMs: 'int0', checkerSize: 'int+', maxActive: 'int+',

  },
  fixedTerrain: { warnMs: 'int+', firstMaxCells: 'int+', startAhead: 'int+',
    variants: 'bool', maxFractionByBiome: listOf('prob'), maxRigs: 'int+' },
  director: {
    firstSpawnMs: 'int+', intervalBaseMs: 'int+', intervalPerLevelMs: 'int0', intervalMinMs: 'int+', capBase: 'int0',
    capPerLevels: 'int+', capMax: 'int+', challengeIntervalFactor: 'num+', challengeCapBonus: 'int0', enabled: 'bool',
  },
  energy: { max: 'int+', orbGain: 'int+', goldenGain: 'int+', orbSpawnIntervalMs: 'int+', orbMax: 'int+', orbLifeMs: 'int+', orbBlinkMs: 'int+', orbFromLevel: 'int+' },
  skills: {
    slowmo: { cost: 'int+', durationMs: 'int+', tickFactor: 'num+', unlockLevel: 'int+' },
    tailSnip: { cost: 'int+', minLength: 'int+', wallLifeMs: 'int+', unlockLevel: 'int+' },
    shield: { cost: 'int+', durationMs: 'int+', bonkPauseTicks: 'int+', unlockLevel: 'int+', invulnMs: 'int+', terrainBreach: { w: 'int+', len: 'int+' } },
    mangoRain: { cost: 'int+', durationMs: 'int+', dropsMin: 'int+', dropsMax: 'int+', barCapFraction: 'prob', mangoLifeMs: 'int+', mangoBlinkMs: 'int+', unlockLevel: 'int+' },
  },
  loadout: { slots: 'int+', secondSlotLevel: 'int+', order: namesOf(['slowmo', 'tailSnip', 'shield', 'mangoRain']) },
  skins: { list: (v, path) => { parseSkinList(v, path); }, prices: { common: 'int+', rare: 'int+', epic: 'int+' } },
  marbleMachine: {
    slots: listOf({ kind: slotKind, amount: 'int0', weight: 'int+' }), weightTotal: 'int+', pityLimit: 'int+', shotCost: 'int+',
    rarityWeights: { common: 'int0', rare: 'int0' }, duplicateCoins: { common: 'int0', rare: 'int0' }, debugMarbles: 'int0',
    marblesPerMango: 'int0', // MEC-009-R1
  },
  checkpoints: { milestones: listOf((v, path) => {
    check(v, { reach: 'int+', start: 'int+' }, path);
    if (isObj(v) && v.requiresClear !== undefined) check(v.requiresClear, 'bool', path + '.requiresClear');
  }), carryRatio: 'prob', carryMax: 'int0', rampMangoes: 'int+' },
  log: { maxEntries: 'int+', sessionGapMs: 'int+' },
};

/** Validates balance JSON; optional copied family metadata controls cap-path validation. GDD-7 */
export function parseBalance(json: unknown, capFamilies: readonly HazardFamily[] = DEFAULT_FAMILIES): Balance {
  check(json, SPEC, '');
  const b = json as Balance;
  // MEC-004-R9 validate descriptor cap paths once, including disabled families.
  for (const family of capFamilies) if (family.maxActiveKey !== null) {
    let value: unknown = b;
    for (const part of family.maxActiveKey.split('.')) value = isObj(value) && Object.hasOwn(value, part) ? value[part] : undefined;
    check(value, 'int+', family.maxActiveKey);
  }
  // GRID-R1 optional grid per biome: one odd size 9..21 per biome, never shrinking, same parity as board.cols.
  const sizes = (json as { board?: { sizeByBiome?: unknown } }).board?.sizeByBiome;
  if (sizes !== undefined) {
    const biomes = Math.ceil(b.level.maxLevel / b.level.perBiome);
    const ok = Array.isArray(sizes) && sizes.length === biomes
      && sizes.every((n, i) => Number.isInteger(n) && n % 2 === 1 && n >= 9 && n <= 21 && (i === 0 || n >= (sizes[i - 1] as number)));
    if (!ok) fail('board.sizeByBiome', `must list ${biomes} odd sizes 9..21 that never shrink`);
    // GRID-R4 startOffset = (size - board.cols) / 2 must be a whole number of cells
    if ((sizes as number[]).some(n => (n - b.board.cols) % 2 !== 0)) fail('board.sizeByBiome', `parity must match board.cols (${b.board.cols})`);
    b.board.sizeByBiome = [...(sizes as number[])];
  }
  if (b.speed.minMs > b.speed.startMs) fail('speed.minMs', 'must be ≤ speed.startMs');
  if (b.mango.rotMinMs > b.mango.rotBaseMs) fail('mango.rotMinMs', 'must be ≤ mango.rotBaseMs');
  if (b.terrain.upMs + b.terrain.warnMs >= b.terrain.periodMs) fail('terrain.periodMs', 'must be > upMs + warnMs');
  if (b.skills.shield.terrainBreach.w % 2 === 0) fail('skills.shield.terrainBreach.w', 'must be odd');
  // MEC-010-R15 five slots, exactly one Mystery, weights add up to weightTotal, a rolled rarity needs weight.
  const mm = b.marbleMachine;
  if (mm.slots.length !== MARBLE_SLOTS) fail('marbleMachine.slots', `must list ${MARBLE_SLOTS} slots`);
  if (mm.slots.filter(s => s.kind === 'mystery').length !== 1) fail('marbleMachine.slots', 'must contain exactly one mystery slot');
  if (mm.slots.reduce((n, s) => n + s.weight, 0) !== mm.weightTotal) fail('marbleMachine.weightTotal', 'must equal the sum of the slot weights');
  if (mm.rarityWeights.common + mm.rarityWeights.rare <= 0) fail('marbleMachine.rarityWeights', 'need a positive total');
  // BP-R14 one solid budget per biome
  if (b.fixedTerrain.maxFractionByBiome.length !== Math.ceil(b.level.maxLevel / b.level.perBiome))
    fail('fixedTerrain.maxFractionByBiome', 'must list one fraction per biome');
  if (b.fixedTerrain.warnMs < b.fairness.minWarnMs) fail('fixedTerrain.warnMs', 'must be >= fairness.minWarnMs');
  // MEC-004-R13 warning time uses the L1 base tick, independent of slow effects.
  const minWarnMs = Math.max(b.fairness.minWarnMs, b.fairness.minWarnTicks * b.speed.startMs);
  for (const family of ['rock', 'fence', 'maze', 'terrain', 'mud', 'ice', 'coconut', 'gate', 'spike', 'npc', 'bomb'] as const) {
    if (b[family].warnMs < minWarnMs) fail(family + '.warnMs', 'must be >= ' + minWarnMs);
  }
  if (b.spike.showMs < minWarnMs) fail('spike.showMs', 'must be >= ' + minWarnMs);
  // MEC-016-R2 the shadow is the bird's warning and meets rule 1.
  if (b.bird.shadowMs < minWarnMs) fail('bird.shadowMs', 'must be >= ' + minWarnMs);
  // MEC-015-R1/R2 bent routes need at least three cells and a selectable variant.
  if (b.npc.variants.cat.weight + b.npc.variants.chicken.weight <= 0) fail('npc.variants', 'must have positive total weight');
  for (const [variant, tuning] of Object.entries(b.npc.variants)) {
    if (tuning.routeLen[0] < 3 || tuning.routeLen[0] > tuning.routeLen[1])
      fail('npc.variants.' + variant + '.routeLen', 'must be an ordered range of at least three cells');
  }
  // MEC-014-R1/R2 gate warnings meet rule 1; closures are shorter than openings.
  if (b.gate.landWarnMs < minWarnMs) fail('gate.landWarnMs', 'must be >= ' + minWarnMs);
  if (b.gate.closedMs >= b.gate.openMs) fail('gate.closedMs', 'must be < openMs');
  if (b.gate.lineLen[0] < 5 || b.gate.lineLen[1] > 7 || b.gate.lineLen[0] > b.gate.lineLen[1])
    fail('gate.lineLen', 'must be an ordered range within 5..7');
  // MEC-014-R1 every mouth tag refers to one unique cell before transforming the shape.
  const uShape = b.gate.shapes.U, uCells = new Set(uShape.cells.map(p => p.join(',')));
  if (uCells.size !== uShape.cells.length) fail('gate.shapes.U.cells', 'must contain distinct cells');
  const mouth = uShape.gateCells.map(p => p.join(','));
  if (mouth.length !== 2 || new Set(mouth).size !== 2 || mouth.some(p => !uCells.has(p)))
    fail('gate.shapes.U.gateCells', 'must tag exactly two distinct shape cells');
  // MEC-012-R1 every pooled shape exists and every configured shape is 4-connected.
  if (b.mud.tickFactor <= 1) fail('mud.tickFactor', 'must be > 1');
  for (const family of ['mud', 'ice'] as const) {
    const tiles = b[family];
    for (const name of tiles.shapePool) if (!Object.hasOwn(tiles.shapes, name)) fail(family + '.shapePool', 'unknown shape ' + name);
    for (const [name, cells] of Object.entries(tiles.shapes)) {
    const remaining = new Set(cells.map(([x, y]) => `${x},${y}`));
    const pending = [cells[0]!];
    remaining.delete(pending[0]!.join(','));
    while (pending.length) {
      const [x, y] = pending.pop()!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (remaining.delete(`${x + dx},${y + dy}`)) pending.push([x + dx, y + dy]);
      }
    }
      if (remaining.size) fail(family + '.shapes.' + name, 'must be 4-connected');
    }
  }
  if (b.snake.start.length < 2) fail('snake.start', 'must have at least 2 cells');
  if (Math.abs(b.snake.startDir[0]) + Math.abs(b.snake.startDir[1]) !== 1) fail('snake.startDir', 'must be one unit step');
  // MEC-001-R6 a reset can only trim after growth.
  if (b.snake.start.length > b.skills.tailSnip.minLength + 1) fail('snake.start', 'must be <= skills.tailSnip.minLength + 1');
  // MEC-002 section 9; MEC-003-R12.
  if (b.mango.goldenRotFactor <= 0) fail('mango.goldenRotFactor', 'must be > 0');
  // MEC-003-R22 slowdown tiers are sorted, disjoint, inside 2..maxLevel and actually slow down.
  let prevTo = 1;
  for (const [i, t] of b.levelUpSlowdown.tiers.entries()) {
    const path = 'levelUpSlowdown.tiers[' + i + ']';
    if (t.from <= prevTo || t.to < t.from || t.to > b.level.maxLevel) fail(path, 'must be sorted, disjoint and inside 2..maxLevel');
    if (t.factor <= 1) fail(path + '.factor', 'must be > 1');
    prevTo = t.to;
  }
  // MEC-003-R14/R16 rows cover every level once, with at most one first introduction.
  let nextLevel = 1;
  const seen = new Set<string>();
  for (const [i, row] of b.level.table.entries()) {
    const path = 'level.table[' + i + ']';
    if (row.from !== nextLevel || row.to < row.from || row.to > b.level.maxLevel) fail(path, 'must cover 1..maxLevel without gaps or overlaps');
    const enabled = Object.keys(row.weights).filter(k => row.weights[k as keyof typeof row.weights]! > 0);
    // MEC-018-R11 the shrinking board starts at level 27.
    if (row.from < SHRINK_FROM_LEVEL && (row.weights.shrink ?? 0) > 0) fail(path + '.weights.shrink', 'must not be enabled before level ' + SHRINK_FROM_LEVEL);
    if (row.rottenRocks) enabled.push('rottenRock');
    const fresh = enabled.filter(k => !seen.has(k));
    if (row.from % b.level.perBiome === 0 && fresh.length > 0) fail('level.table', 'challenge level ' + row.from + ' introduces ' + fresh[0]); // MEC-003-R16, TR-C5
    if (fresh.length > 1) fail(path, 'introduces more than one family');
    enabled.forEach(k => seen.add(k));
    if ((row.weights.rock ?? 0) > 0 && !row.rockShapes.length) fail(path + '.rockShapes', 'must enable a shape for rock');
    if ((row.weights.fence ?? 0) > 0 && !row.fenceShapes.length) fail(path + '.fenceShapes', 'must enable a shape for fence');
    nextLevel = row.to + 1;
  }
  if (nextLevel !== b.level.maxLevel + 1) fail('level.table', 'must cover 1..maxLevel');
  // MEC-006 section 9 skill and orb timing guards.
  const rain = b.skills.mangoRain;
  if (b.skills.slowmo.tickFactor <= 1) fail('skills.slowmo.tickFactor', 'must be > 1');
  if (rain.barCapFraction <= 0) fail('skills.mangoRain.barCapFraction', 'must be > 0');
  if (rain.dropsMin > rain.dropsMax) fail('skills.mangoRain.dropsMin', 'must be <= dropsMax');
  if (rain.mangoBlinkMs >= rain.mangoLifeMs) fail('skills.mangoRain.mangoBlinkMs', 'must be < mangoLifeMs');
  if (b.energy.orbBlinkMs >= b.energy.orbLifeMs) fail('energy.orbBlinkMs', 'must be < orbLifeMs');
  // MEC-007 section 9 unlock ordering and level bounds.
  const inLevelRange = (n: number) => n >= 1 && n <= b.level.maxLevel;
  if (b.loadout.order.length !== 4 || new Set(b.loadout.order).size !== 4) fail('loadout.order', 'must list each skill exactly once');
  let lastUnlock = 0;
  for (const id of b.loadout.order) {
    const unlock = b.skills[id].unlockLevel;
    if (!inLevelRange(unlock) || unlock < lastUnlock) fail('skills.' + id + '.unlockLevel', 'must be in 1..maxLevel and non-decreasing in loadout.order');
    lastUnlock = unlock;
  }
  if (!inLevelRange(b.loadout.secondSlotLevel)) fail('loadout.secondSlotLevel', 'must be in 1..maxLevel');
  // MEC-008 section 9 checkpoint ranges and carry limits.
  for (const [i, m] of b.checkpoints.milestones.entries()) {
    if (!inLevelRange(m.reach) || !inLevelRange(m.start) || m.start >= m.reach) fail('checkpoints.milestones[' + i + ']', 'requires levels in 1..maxLevel and start < reach');
  }
  if (b.checkpoints.carryRatio <= 0) fail('checkpoints.carryRatio', 'must be > 0');
  if (b.checkpoints.carryMax > b.energy.max) fail('checkpoints.carryMax', 'must be <= energy.max');
  return { ...b, skins: { ...b.skins, list: parseSkinList(b.skins.list, 'skins.list') } };
}
