// src/core/balance.ts — Balance type + parseBalance (design §6). GDD-7
import type { HazardFamily, LevelRow } from './types';
import { DEFAULT_FAMILIES } from './hazards/registry';
import type { BlueprintSet } from './blueprint';
import { parseSkinList, RIG_EAT_PROP_KINDS, type RigEatPropBalance, type SkinEntry } from './skinProfiles';

export type Pair = [number, number];
export const AUDIO_SAMPLE_NAMES = ['uiTap', 'eat', 'golden', 'orb', 'tick', 'die'] as const;
export const AUDIO_DUCK_CUES = ['checkpoint', 'unlock', 'marbleSkin', 'biome', 'marbleWin', 'skinGet', 'victory', 'newBest'] as const;
export type DuckCue = typeof AUDIO_DUCK_CUES[number];
export interface AudioBalance {
  volumeStep: number;
  limiter: { thresholdDb: number; ratio: number; knee: number; attackSec: number };
  masterGain: number;
  samples: Record<typeof AUDIO_SAMPLE_NAMES[number], string>;
  music: Record<'menu' | 'gameplay', string>;
  /** META3-R52 / SKV-R9 optional files: `skinGet` (or `skinGet:<tier>`) and `skinVoice:<id>`. */
  cueSamples: Record<string, string>;
  crossfadeMs: number; pauseFadeMs: number; resumeFadeMs: number; deathFadeMs: number; resultsMusicDelayMs: number;
  hiddenFadeMs: number; voiceStealFadeMs: number;
  duckLevel: number; duckAttackMs: number; duckHoldMs: number; duckReleaseMs: number; duckCues: DuckCue[];
  maxVoicesPerSample: number; maxVoices: number; defaults: { music: number; sfx: number };
}
export type RockShapeKey = 'single' | 'lineH' | 'lineV' | 'corner' | 'block';
export type FenceShapeKey = 'L' | 'T' | 'Z' | 'F' | 'U' | 'plus';
export type FenceKind = 'line' | FenceShapeKey;
/** ANIM-HAZ-RIG-R2 Rigby2D clip lengths (ms) for one board hazard rig; landStartMs = first frame where the body is down (ANIM-HAZ-R11). */
export interface HazardRigClips { warnMs: number; landStartMs: number; landMs: number; idleMs: number; crumbleMs: number; breakMs: number }
export interface MazeLayout { segments: [number, number, number, number][]; exclude: Pair[] }

/** MEC-003-R22 one slowdown tier, by the level just reached. */
export interface SlowdownTier { from: number; to: number; factor: number; easeMs: number }

interface GroundTileBalance {
  warnMs: number; lifeMs: number; lifeRandMs: number; tries: number; maxActive: number; mirrorChance: number;
  shapePool: string[]; shapes: Record<string, Pair[]>;
}

/** D3-R23 touch feedback numbers. */
export interface MotionD3Balance {
  burstMs: number; burstFromScale: number; burstToScale: number; burstSparks: number; burstSparkPx: number; burstSparkEndScale: number;
  burstMaxParticles: number; ringFadeMs: number; shakeMs: number; shakeCycles: number; shakePx: number; badgeFlashMs: number;
  sweepMs: number; sweepEveryPulses: number; trailMs: number; trailPx: number; trailAlpha: number; chevronMs: number; edgePx: number; edgeAlpha: number; sweepBand: number; sweepAlpha: number;
  hintLoopMs: number; hintTravelPx: number; flashMs: number;
}

export type { RigEatPropBalance } from './skinProfiles';

/** BODY-JELLY-R1 D3 bouncy gummy body geometry, motion, gulp wave, and marking tuning. */
export interface JellyBodyBalance {
  minBeads: number; beadsPerCell: number; smoothCells: number; tangentStepCells: number;
  baseRadiusFrac: number; outlinePadFrac: number; taperStartT: number; taperAmount: number;
  baseStretchX: number; baseStretchY: number; bounceFreq: number; bouncePhase: number; bounceAmpX: number; bounceAmpY: number;
  wagStartT: number; wagPhase: number;
  gulpBaseDurSec: number; gulpPerCellSec: number; gulpMaxDurSec: number; gulpHalfWidth: number;
  gulpBoostFrac: number; gulpExpireSec: number; gulpMaxActive: number;
  tipPopDurSec: number; tipPopStartFrac: number; tipPopGrowFrac: number; tipPopLineFrac: number; tipStartT: number;
  bellyScaleX: number; bellyScaleY: number; bellyAlpha: number;
  markingMinRadiusFrac: number; stripeWidthFrac: number; stripeHeightScale: number; stripeAlpha: number;
  spotOffsetScale: number; spotRxFrac: number; spotRyFrac: number; spotRotRad: number; spotAlpha: number;
  patchRxFrac: number; patchRyFrac: number; patchOffsetScale: number; patchAlpha: number;
  spineDotMinFrac: number; spineDotScale: number; spineDotFreq: number; spineDotPhase: number;
  spineDotMinAlpha: number; spineDotAmpAlpha: number; spineDotReducedAlpha: number;
  manaSpeed: number; manaPeriod: number; manaHalfWidth: number; manaAlpha: number; manaScaleX: number; manaScaleY: number;
  goldenGlowAlpha: number; goldenGlowScaleX: number; goldenGlowScaleY: number;
  glossMinRadiusFrac: number; glossOffsetX: number; glossOffsetY: number; glossRx: number; glossRy: number; glossRotRad: number; glossAlpha: number;
  capyGlowBaseFrac: number; capyGlowPulseFrac: number; capyGlowFreq: number; capyGlowPopFrac: number;
}

/** MOT-0 motion tokens (all tuned by feel; see docs/superpowers/specs/2026-11-10-motion-0-foundation-design.md section 4). */
export interface MotionBalance {
  tapDownMs: number; tapUpMs: number; pressScale: number; releaseOvershoot: number; hoverScale: number; reducedPressAlpha: number;
  popInMs: number; popFromScale: number; slideInMs: number; slidePx: number; fadeMs: number; staggerMs: number; staggerCapMs: number;
  countUpMs: number; pulsePeriodMs: number; pulseAmp: number; overshoot: number; maxTweens: number;
  toggleSlideMs: number; disabledAlpha: number;
  idleBreathAmp: number; idleStartMs: number; idlePauseMs: number; resultsSeqMs: number;
  telegraphHzStart: number; telegraphHzEnd: number; telegraphAlphaMin: number; telegraphScaleAmp: number; telegraphUrgentMs: number;
  telegraphSnapScale: number; telegraphSnapMs: number; digitPopMs: number; hudTickMs: number; barEaseMs: number; barSpendMs: number; energyLowFrac: number;
  digitPopScale: number; readyDipMs: number;
  d3: MotionD3Balance;
}

/** HEAD-R1 fractions of the hero slot: sqrt(width * height) of the drawn head, its largest width and height, and where the chin stands. */
export interface HeadTuning { sizeFrac: number; maxWidthFrac: number; maxHeightFrac: number; feetFrac: number }

/** SKA-W1-R1 ANIM-SNAKE-R1 rig tuning shared by every skin (clip lengths and per-skin eat-prop overrides live in skins.list). */
export interface SnakeRigShared {
  designHeight: number;
  metaHeadFrac: number; metaFeetFrac: number;
  /** HEAD-R1 head size and place per screen. */
  heads: { home: HeadTuning; skins: HeadTuning };
  /** META3-R38 canvas pedestal behind the live meta hero: top edge this fraction of the slot height above the feet line; width / height as fractions of the slot width. */
  metaPedestalOverlapFrac: number; metaPedestalWidthFrac: number; metaPedestalHeightFrac: number;
  /** ANIM-SNAKE-R13 Phaser dim drawn under the live DeathCard hero (replaces the DOM frost). */
  deathDimColor: number; deathDimAlpha: number;
  eatProp: RigEatPropBalance;
}

export interface Balance {
  audio: AudioBalance;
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
  /** SKA section 7: menu fidget cadence (R7), rig residency and preview debounce (R11, R13), non-WebGL FX scale (R10); maxBurst / eatPop are read from S4 (R20). */
  skinAnim: {
    fidget: { minIdleLoops: number; maxIdleLoops: number };
    load: { lruExtra: number; previewDebounceMs: number };
    fx: { maxBurst: number; nonWebglCountScale: number };
    eatPop: { ms: number };
  };
  /** MEC-010 marble machine odds, pity and duplicate conversion. */
  marbleMachine: {
    slots: { kind: 'coins' | 'mystery'; amount: number; weight: number }[]; weightTotal: number; pityLimit: number; shotCost: number;
    rarityWeights: { common: number; rare: number }; duplicateCoins: { common: number; rare: number }; debugMarbles: number;
    marblesPerMango: number; // MEC-009-R1
  };
  checkpoints: { milestones: { reach: number; start: number; requiresClear?: boolean }[]; carryRatio: number; carryMax: number; rampMangoes: number };
  log: { maxEntries: number; sessionGapMs: number };
  flow: { countdownMs: number; countdownDigits: number; maxFrameDeltaMs: number };
  ui: {
    board: { resizeMs: number };
    /** META3-R28 Characters carousel swipe threshold (CSS px). */ chars: { swipeMinPx: number };
    /** META3-R46 / R48 / R52 skin reveal build-up, performance and sound timing. */
    skinReveal: { buildUpMs: number; shakeStartHz: number; shakeEndHz: number; shakeStartPx: number; shakeEndPx: number; shakeStartDeg: number; shakeEndDeg: number; performDelayMs: number; voiceDelayMs: number; introPauseMs: number; shakePauseMs: number; boomPauseMs: number; namePauseMs: number; buttonPauseMs: number; backdropColor: number; backdropAlpha: number; portraitAlphaThreshold: number; ribbonTopPx: number; headCenterFrac: number; headWidthFrac: number; headHeightFrac: number; belowPx: number };
    /** LOGO-R6..R8 Home logo rig clip lengths (s), tap mix (s) and skeleton width (units). */ logoRig: { introS: number; loopS: number; tapS: number; tapMixS: number; unitsW: number };
    bannerMs: number; swipeMinPx: number; swipeBoardFactor: number; fontLoadTimeoutMs: number; minShrink: number;
    /** HUD-SKILL-R4 double-tap halves (CSS px, ms). */ doubleTap: { windowMs: number; tapMaxMs: number; tapMaxMovePx: number; maxGapPx: number; deadZonePx: number; turnGuardMs: number };
    terrainFadeInMs: number; hazardFlickerMs: number; invulnBlinkMs: number; invulnLowAlpha: number; terrainCrumbleMinScale: number;
    capy: { breathPeriodMs: number; breathAmp: number; blinkMs: number; blinkMinGapMs: number; blinkMaxGapMs: number;
      eatOpenMs: number; eatChewMs: number; gulpScaleX: number; gulpScaleY: number;
      deadDroopMs: number; deadRotDeg: number; deadDropPx: number; headCellScale: number;
      tongueMs: number; tongueMinGapMs: number; tongueMaxGapMs: number };
    hud: { rejectShakeMs: number; rejectShakeAmpPx: number };
    /** HUD-TOP-R6 merged top bar timings. */
    topBar: { fillMs: number; msgMs: number; drainMs: number; queueMax: number };
    /** RES-B-R6 Results toast display time. */
    results: { toastMs: number };
    /** NAV-R6 locked-Shop toast display time. */
    nav: { toastMs: number };
    runVeil: { fadeInMs: number; fadeOutMs: number; paintFrames: number; maxMs: number };
    /** ASSET-R6 files on their way at the same time while the player watches. */
    assets: { parallelVisible: number };
    /** ASSET-R7 longest time the loading picture may cover Home while Home is drawn. */ bootCoverMaxMs: number;
    /** LOAD-R3..R5 loading screen v2: fractions of canvas height (logoTop, barTop) or width (others); rigBox in skeleton units. */
    loading: { logoTop: number; logoWidth: number; barTop: number; barWidth: number; barHeight: number; barBorder: number; barShadow: number; labelGap: number; labelFont: number; mangoSize: number; mangoLift: number; rigBox: number;
      /** LOAD-R9 label shadow (fraction of label font) and bar art (fractions of the fill height). */ labelShadow: number; glossInset: number; glossTop: number; glossHeight: number; stripePitch: number;
      /** LOAD-R10 the loading screen shows for at least this long (owner request 2026-12-19). */ minShowMs: number };
    marble: { payoutCountMs: number; landingLightMs: number; toastMs: number; minTapPx: number; springMs: number; laneStartMs: number; laneRunMs: number; hitFlashMs: number; pegTickGapMs: number; settleMs: number; artWaitMs: number; coinBurstFrameMs: number; coinBurstFadeMs: number; pushBounceMs: number; pushRippleMs: number; holdMs: number; autoFireGapMs: number; autoFireGapReducedMs: number; revealWobbleMs: number; revealSplitMs: number; haloSpinMs: number; sparkFrameMs: number; sparkPool: number; eggTapShakeMs: number; boomMs: number; eggIdleBobMs: number; eggTaps: number; tapShakePx: number; boomShakePx: number; chipsPerTap: number; preBoomMs: number; flashMs: number; shockwaveMs: number; raysMs: number; particleCount: number; particleLifeMs: number; boomShakeMs: number; nameSlamMs: number; rareParticleBonus: number; landFlashMs: number; landBeamMs: number; landRaysMs: number; landShakePx: number; landShakeMs: number; landMarbleMs: number; landEggDelayMs: number; landEggMs: number; blurDelayMs: number; blurMs: number; sparkleCount: number; sparkleLifeMs: number; closeFadeMs: number; rarePreBoomMs: number; hitStopMs: number; whiteHotMs: number; doubleShockDelayMs: number; confettiCount: number; confettiMs: number; rareTapSparks: number; rareBoomShakePx: number; dupHoldMs: number; dupCoinCount: number; dupCoinStaggerMs: number; dupCoinFlyMs: number; dupPlusMs: number; dupAutoCloseMs: number; dupFadeMs: number; skipFadeMs: number };
    /** ANIM-SNAKE-R1 / SKA-W1-R1 shared Rigby2D rigged-head tuning; per-skin clips live in the skins.list entry. */
    snakeRig: SnakeRigShared;
    /** ANIM-HAZ-RIG-R2..R7 Rigby2D rock/fence board hazards (ART-005 §11). */
    hazardRig: { designHeight: number; maxLive: number; warnAlpha: number; fairAlphaMax: number; deathHoldMs: number; rock: HazardRigClips; fence: HazardRigClips };
    /** RIG-BOARD-R11 Board and pickup rig tuning. */
    boardRig: { maxLive: number; maxApply: number; cellUnits: { mango: number; golden: number; orb: number } };
    pickupRig: {
      appearMs: number; idleMs: { mango: number; golden: number; orb: number }; urgentLoopMs: number;
      urgentLeft: number; orbBlinkLeft: number; mixInMs: number; mixOutMs: number; expireMs: number; expireMixMs: number;
    };
    /** BODY-JELLY-R1 D3 bouncy gummy capsule body parameters. */
    jellyBody: JellyBodyBalance;
  };
  juice: {
    bursts: Record<'eat' | 'golden' | 'rot' | 'dust' | 'death', { count: number; speed: number; lifeMs: number }>;
    gulpMs: number; barBump: { scale: number; ms: number };
    orb: { sparkCount: number; sparkMs: number; sparkStaggerMs: number; barBumpScale: number };
    skill: { flashAlpha: number; flashMs: number; iconPopScale: number; iconRingScale: number; iconPopMs: number; tintAlpha: number; tintFadeMs: number };
    level: { glowAlpha: number; glowMs: number; popMs: number };
    biome: { sweepAlpha: number; sweepMs: number };
    checkpoint: { flagMs: number };
    banner: { inMs: number; slidePx: number; scaleFrom: number };
    death: { shakePx: number; shakeMs: number; flashAlpha: number; flashMs: number; cardInMs: number; totalMs: number; skipLockMs: number; continueMs: number };
    haptics: { eatMs: number; orbMs: number; castMs: number; level: number[]; biomeMs: number; checkpointMs: number; deathMs: number; /** DPAD-R4 slide-turn tick. */ dpadSlideMs: number };
    reduced: { flashAlphaMax: number; softMs: number; deathTotalMs: number };
    perf: { maxParticles: number; maxFloats: number; maxSparks: number };
    events: {
      shieldBreakBurst: number; shieldBurstLifeMs: number; ringScale: number; ringMs: number; ringMax: number;
      shieldShakeFactor: number; shieldShakeMs: number; unlockPopFactor: number; unlockExtraMs: number;
      winGlowMs: number; winBurstCount: number; winCornerBurst: number;
      landDust: number; landCellsMax: number; landShakePx: number; landShakeMs: number; landShakeFamilies: Record<'rock' | 'fence' | 'maze', boolean>;
      goFlashAlpha: number; goFlashMs: number; spawnPuffCount: number; spawnPuffLifeMs: number;
      turnTiltDeg: number; turnMs: number; turnBodyBulge: number;
      sparkleEveryMs: number; sparkleLifeMs: number; sparkleRadius: number; sparkleRingRadius: number; sparkleThickness: number; sparkleMax: number;
    };
    skinFx: {
      eat: { count: number; lifeMs: number; spreadCells: number; sizeCells: number };
      trail: { everyMs: number; lifeMs: number; max: number; sizeCells: number; driftCells: number };
    };
  };
  motion: MotionBalance;
}

/** MEC-018-R11 first level of the shrink hazard (biome 6 big event). */
const SHRINK_FROM_LEVEL = 27;
const ROCK_KEYS: readonly RockShapeKey[] = ['single', 'lineH', 'lineV', 'corner', 'block'];
const FENCE_SHAPE_KEYS: readonly FenceShapeKey[] = ['L', 'T', 'Z', 'F', 'U', 'plus'];
const FENCE_KINDS: readonly FenceKind[] = ['line', ...FENCE_SHAPE_KEYS];

type Rule = 'int+' | 'int0' | 'num+' | 'prob' | 'pair' | 'pairs' | 'pairs0' | 'ints' | 'quad' | 'bool' | 'num0' | 'num';
type Check = Rule | Spec | ((v: unknown, path: string) => void);
interface Spec { [key: string]: Check }

function fail(path: string, msg: string): never { throw new Error(`balance: ${path} ${msg}`); }
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => Number.isInteger(v);
const isPair = (v: unknown): boolean => Array.isArray(v) && v.length === 2 && v.every(isInt);

const RULES: Record<Rule, [(v: unknown) => boolean, string]> = {
  bool: [v => typeof v === 'boolean', 'must be a boolean'],
  num: [v => typeof v === 'number' && Number.isFinite(v), 'must be a finite number'],
  num0: [v => typeof v === 'number' && Number.isFinite(v) && v >= 0, 'must be a non-negative finite number'],
  'int+': [v => isInt(v) && v > 0, 'must be a positive integer'],
  'int0': [v => isInt(v) && v >= 0, 'must be a non-negative integer'],
  'num+': [v => typeof v === 'number' && Number.isFinite(v) && v > 0, 'must be a positive number'],
  prob: [v => typeof v === 'number' && v >= 0 && v <= 1, 'must be a number in [0, 1]'],
  pair: [isPair, 'must be an [x, y] integer pair'],
  pairs: [v => Array.isArray(v) && v.length > 0 && v.every(isPair), 'must be a non-empty list of [x, y] integer pairs'],
  pairs0: [v => Array.isArray(v) && v.every(isPair), 'must be a list of [x, y] integer pairs'],
  ints: [v => Array.isArray(v) && v.length > 0 && v.every(n => isInt(n) && n > 0), 'must be a non-empty list of positive integers'],
  quad: [v => Array.isArray(v) && v.length === 4 && v.every(n => isInt(n) && n >= 0), 'must be [x1, y1, x2, y2] with non-negative integers'],
};

const listOf = (item: Check, allowEmpty = false) => (v: unknown, path: string): void => {
  if (!Array.isArray(v) || (!allowEmpty && v.length === 0)) fail(path, 'must be a non-empty list');
  v.forEach((x, i) => check(x, item, `${path}[${i}]`));
};
const namesOf = (allowed: readonly string[], allowEmpty = false) => (v: unknown, path: string): void => {
  if (!Array.isArray(v) || (!allowEmpty && v.length === 0) || !v.every(n => typeof n === 'string' && allowed.includes(n)))
    fail(path, `must be a non-empty list of ${allowed.join(' | ')}`);
};
const recordOf = (keys: readonly string[], item: Check): Spec => Object.fromEntries(keys.map(k => [k, item]));
// AUD-R1 AUD-R14 validate served asset paths without importing the engine's SfxName into core.
const audioPaths = (keys: readonly string[], folder: string, extension: string): Check => (v, path) => {
  if (!isObj(v) || Object.keys(v).some(k => !keys.includes(k))) fail(path, 'must contain known audio keys');
  for (const key of keys) {
    const value = v[key];
    if (typeof value !== 'string' || !new RegExp(`^audio/${folder}/[a-zA-Z0-9_-]+\\.${extension}$`).test(value))
      fail(`${path}.${key}`, 'must be a served audio asset path');
  }
};
// META3-R52 optional per-cue files; the keys name the AUD-R15 gameplay cues and the reveal's sound slots (SKV-R13..R15 egg taps, BOOM and shake included).
const cueSamplePaths: Check = (v, path) => {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const [key, value] of Object.entries(v)) {
    if (!/^(go|land|level|biome|checkpoint|skillShield|shieldBreak|skillSlowmo|victory|newBest|eggTap[123]|eggBoom|skinShake|skinGet(:(common|rare|epic))?|skinVoice:[a-zA-Z0-9_-]+)$/.test(key)) fail(`${path}.${key}`, 'must be a gameplay cue (AUD-R15), "eggTap1..3", "eggBoom", "skinShake", "skinGet", "skinGet:<tier>" or "skinVoice:<skin id>"');
    if (typeof value !== 'string' || !/^audio\/sfx\/[a-zA-Z0-9_-]+\.wav$/.test(value)) fail(`${path}.${key}`, 'must be a served audio asset path');
  }
};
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

const burst = { count: 'int0', speed: 'num+', lifeMs: 'int+' } as const;
const SPEC: Spec = {
  audio: {
    // AUD-R12 positive slider quantization within the unit volume interval.
    volumeStep: (v, path) => { check(v, 'prob', path); if (v === 0) fail(path, 'must be positive'); },
    limiter: {
      // AUD-R2 use the Web Audio compressor's supported parameter ranges.
      thresholdDb: (v, path) => { check(v, 'num', path); if ((v as number) < -100 || (v as number) > 0) fail(path, 'must be in [-100, 0] dB'); },
      ratio: (v, path) => { check(v, 'num', path); if ((v as number) < 1 || (v as number) > 20) fail(path, 'must be in [1, 20]'); },
      knee: (v, path) => { check(v, 'num', path); if ((v as number) < 0 || (v as number) > 40) fail(path, 'must be in [0, 40] dB'); },
      attackSec: 'prob',
    },
    masterGain: 'prob',
    cueSamples: cueSamplePaths,
    samples: audioPaths(AUDIO_SAMPLE_NAMES, 'sfx', 'wav'), music: audioPaths(['menu', 'gameplay'], 'music', 'm4a'),
    crossfadeMs: 'int+', pauseFadeMs: 'int+', resumeFadeMs: 'int+', deathFadeMs: 'int+', resultsMusicDelayMs: 'int+',
    hiddenFadeMs: 'int+', voiceStealFadeMs: 'int+',
    duckLevel: 'prob', duckAttackMs: 'int+', duckHoldMs: 'int+', duckReleaseMs: 'int+', duckCues: namesOf(AUDIO_DUCK_CUES),
    maxVoicesPerSample: 'int+', maxVoices: 'int+', defaults: { music: 'prob', sfx: 'prob' },
  },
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
  skinAnim: {
    fidget: { minIdleLoops: 'int+', maxIdleLoops: 'int+' },
    load: { lruExtra: 'int0', previewDebounceMs: 'int0' },
    fx: { maxBurst: 'int+', nonWebglCountScale: 'prob' },
    eatPop: { ms: 'int+' },
  },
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
  flow: { countdownMs: 'int+', countdownDigits: 'int+', maxFrameDeltaMs: 'int+' },
  ui: {
    board: { resizeMs: 'int+' },
    chars: { swipeMinPx: 'num+' },
    skinReveal: { buildUpMs: 'int+', shakeStartHz: 'num+', shakeEndHz: 'num+', shakeStartPx: 'num0', shakeEndPx: 'num+', shakeStartDeg: 'num0', shakeEndDeg: 'num+', performDelayMs: 'int+', voiceDelayMs: 'int+', introPauseMs: 'int+', shakePauseMs: 'int+', boomPauseMs: 'int+', namePauseMs: 'int+', buttonPauseMs: 'int+', backdropColor: 'int0', backdropAlpha: 'prob', portraitAlphaThreshold: 'int+', ribbonTopPx: 'num0', headCenterFrac: 'prob', headWidthFrac: 'prob', headHeightFrac: 'prob', belowPx: 'num0' },
    logoRig: { introS: 'num+', loopS: 'num+', tapS: 'num+', tapMixS: 'num+', unitsW: 'num+' },
    doubleTap: { windowMs: 'int+', tapMaxMs: 'int+', tapMaxMovePx: 'num+', maxGapPx: 'num+', deadZonePx: 'num0', turnGuardMs: 'int0' },
    bannerMs: 'int+', swipeMinPx: 'num+', swipeBoardFactor: 'prob', fontLoadTimeoutMs: 'int+', minShrink: 'prob',
    terrainFadeInMs: 'int+', hazardFlickerMs: 'int+', invulnBlinkMs: 'int+', invulnLowAlpha: 'prob', terrainCrumbleMinScale: 'prob',
    capy: { breathPeriodMs: 'int+', breathAmp: 'prob', blinkMs: 'int+', blinkMinGapMs: 'int+', blinkMaxGapMs: 'int+',
      eatOpenMs: 'int+', eatChewMs: 'int+', gulpScaleX: 'num+', gulpScaleY: 'num+',
      deadDroopMs: 'int+', deadRotDeg: 'num0', deadDropPx: 'num0', headCellScale: 'num+',
      tongueMs: 'int+', tongueMinGapMs: 'int+', tongueMaxGapMs: 'int+' },
    hud: { rejectShakeMs: 'int+', rejectShakeAmpPx: 'num+' },
    topBar: { fillMs: 'int+', msgMs: 'int+', drainMs: 'int+', queueMax: 'int+' },
    results: { toastMs: 'int+' },
    nav: { toastMs: 'int+' },
    runVeil: { fadeInMs: 'int+', fadeOutMs: 'int+', paintFrames: 'int+', maxMs: 'int+' },
    assets: { parallelVisible: 'int+' }, bootCoverMaxMs: 'int+',
    loading: { logoTop: 'prob', logoWidth: 'prob', barTop: 'prob', barWidth: 'prob', barHeight: 'prob', barBorder: 'prob', barShadow: 'prob', labelGap: 'prob', labelFont: 'prob', mangoSize: 'prob', mangoLift: 'prob', rigBox: 'num+', labelShadow: 'prob', glossInset: 'prob', glossTop: 'prob', glossHeight: 'prob', stripePitch: 'num+', minShowMs: 'int0' },
    marble: { payoutCountMs: 'int+', landingLightMs: 'int+', toastMs: 'int+', minTapPx: 'int+', springMs: 'int+', laneStartMs: 'int+', laneRunMs: 'int+', hitFlashMs: 'int+', pegTickGapMs: 'int+', settleMs: 'int+', artWaitMs: 'int+', coinBurstFrameMs: 'int+', coinBurstFadeMs: 'int+', pushBounceMs: 'int+', pushRippleMs: 'int+', holdMs: 'int+', autoFireGapMs: 'int+', autoFireGapReducedMs: 'int+', revealWobbleMs: 'int+', revealSplitMs: 'int+', haloSpinMs: 'int+', sparkFrameMs: 'int+', sparkPool: 'int+', eggTapShakeMs: 'int+', boomMs: 'int+', eggIdleBobMs: 'int+', eggTaps: 'int+', tapShakePx: 'int+', boomShakePx: 'int+', chipsPerTap: 'int+', preBoomMs: 'int+', flashMs: 'int+', shockwaveMs: 'int+', raysMs: 'int+', particleCount: 'int+', particleLifeMs: 'int+', boomShakeMs: 'int+', nameSlamMs: 'int+', rareParticleBonus: 'int+', landFlashMs: 'int+', landBeamMs: 'int+', landRaysMs: 'int+', landShakePx: 'int+', landShakeMs: 'int+', landMarbleMs: 'int+', landEggDelayMs: 'int+', landEggMs: 'int+', blurDelayMs: 'int+', blurMs: 'int+', sparkleCount: 'int+', sparkleLifeMs: 'int+', closeFadeMs: 'int+', rarePreBoomMs: 'int+', hitStopMs: 'int+', whiteHotMs: 'int+', doubleShockDelayMs: 'int+', confettiCount: 'int+', confettiMs: 'int+', rareTapSparks: 'int+', rareBoomShakePx: 'int+', dupHoldMs: 'int+', dupCoinCount: 'int+', dupCoinStaggerMs: 'int+', dupCoinFlyMs: 'int+', dupPlusMs: 'int+', dupAutoCloseMs: 'int+', dupFadeMs: 'int+', skipFadeMs: 'int+' },
    snakeRig: {
      designHeight: 'num+',
      metaHeadFrac: 'prob', metaFeetFrac: 'prob', heads: { home: { sizeFrac: 'num+', maxWidthFrac: 'num+', maxHeightFrac: 'num+', feetFrac: 'prob' }, skins: { sizeFrac: 'num+', maxWidthFrac: 'num+', maxHeightFrac: 'num+', feetFrac: 'prob' } },
      metaPedestalOverlapFrac: 'prob', metaPedestalWidthFrac: 'prob', metaPedestalHeightFrac: 'prob',
      deathDimColor: 'int0', deathDimAlpha: 'prob',
      eatProp: RIG_EAT_PROP_KINDS,
    },
    hazardRig: { designHeight: 'num+', maxLive: 'int0', warnAlpha: 'prob', fairAlphaMax: 'prob', deathHoldMs: 'int0', rock: { warnMs: 'int+', landStartMs: 'int0', landMs: 'int+', idleMs: 'int+', crumbleMs: 'int+', breakMs: 'int+' }, fence: { warnMs: 'int+', landStartMs: 'int0', landMs: 'int+', idleMs: 'int+', crumbleMs: 'int+', breakMs: 'int+' } },
    // RIG-BOARD-R11 Validate board budgets and pickup animation tuning.
    boardRig: { maxLive: 'int+', maxApply: 'int+', cellUnits: { mango: 'num+', golden: 'num+', orb: 'num+' } },
    pickupRig: {
      appearMs: 'int+', idleMs: { mango: 'int+', golden: 'int+', orb: 'int+' }, urgentLoopMs: 'int+',
      urgentLeft: 'prob', orbBlinkLeft: 'prob', mixInMs: 'int+', mixOutMs: 'int+', expireMs: 'int+', expireMixMs: 'int+',
    },
    jellyBody: {
      minBeads: 'int+', beadsPerCell: 'num+', smoothCells: 'num0', tangentStepCells: 'num+',
      baseRadiusFrac: 'num+', outlinePadFrac: 'num+', taperStartT: 'prob', taperAmount: 'prob',
      baseStretchX: 'num+', baseStretchY: 'num+', bounceFreq: 'num+', bouncePhase: 'num0', bounceAmpX: 'num0', bounceAmpY: 'num0',
      wagStartT: 'prob', wagPhase: 'num0',
      gulpBaseDurSec: 'num+', gulpPerCellSec: 'num0', gulpMaxDurSec: 'num+', gulpHalfWidth: 'prob',
      gulpBoostFrac: 'num0', gulpExpireSec: 'num+', gulpMaxActive: 'int+',
      tipPopDurSec: 'num+', tipPopStartFrac: 'num0', tipPopGrowFrac: 'num0', tipPopLineFrac: 'num+', tipStartT: 'prob',
      bellyScaleX: 'num+', bellyScaleY: 'num+', bellyAlpha: 'prob',
      markingMinRadiusFrac: 'num0', stripeWidthFrac: 'num+', stripeHeightScale: 'num+', stripeAlpha: 'prob',
      spotOffsetScale: 'num0', spotRxFrac: 'num+', spotRyFrac: 'num+', spotRotRad: 'num', spotAlpha: 'prob',
      patchRxFrac: 'num+', patchRyFrac: 'num+', patchOffsetScale: 'num0', patchAlpha: 'prob',
      spineDotMinFrac: 'num0', spineDotScale: 'num+', spineDotFreq: 'num+', spineDotPhase: 'num0',
      spineDotMinAlpha: 'prob', spineDotAmpAlpha: 'prob', spineDotReducedAlpha: 'prob',
      manaSpeed: 'num+', manaPeriod: 'num+', manaHalfWidth: 'prob', manaAlpha: 'prob', manaScaleX: 'num+', manaScaleY: 'num+',
      goldenGlowAlpha: 'prob', goldenGlowScaleX: 'num+', goldenGlowScaleY: 'num+',
      glossMinRadiusFrac: 'num0', glossOffsetX: 'num', glossOffsetY: 'num', glossRx: 'num+', glossRy: 'num+', glossRotRad: 'num', glossAlpha: 'prob',
      capyGlowBaseFrac: 'num+', capyGlowPulseFrac: 'num0', capyGlowFreq: 'num+', capyGlowPopFrac: 'num0',
    },
  },
  juice: {
    bursts: { eat: burst, golden: burst, rot: burst, dust: burst, death: burst },
    gulpMs: 'int+', barBump: { scale: 'num+', ms: 'int+' },
    orb: { sparkCount: 'int0', sparkMs: 'int+', sparkStaggerMs: 'int0', barBumpScale: 'num+' },
    skill: { flashAlpha: 'prob', flashMs: 'int+', iconPopScale: 'num+', iconRingScale: 'num+', iconPopMs: 'int+', tintAlpha: 'prob', tintFadeMs: 'int+' },
    level: { glowAlpha: 'prob', glowMs: 'int+', popMs: 'int+' }, biome: { sweepAlpha: 'prob', sweepMs: 'int+' },
    checkpoint: { flagMs: 'int+' }, banner: { inMs: 'int+', slidePx: 'num0', scaleFrom: 'prob' },
    death: { shakePx: 'num0', shakeMs: 'int0', flashAlpha: 'prob', flashMs: 'int+', cardInMs: 'int0', totalMs: 'int+', skipLockMs: 'int0', continueMs: 'int+' },
    haptics: { eatMs: 'int+', orbMs: 'int+', castMs: 'int+', level: 'ints', biomeMs: 'int+', checkpointMs: 'int+', deathMs: 'int+', dpadSlideMs: 'int+' },
    reduced: { flashAlphaMax: 'prob', softMs: 'int+', deathTotalMs: 'int+' },
    perf: { maxParticles: 'int+', maxFloats: 'int+', maxSparks: 'int+' },
    events: {
      shieldBreakBurst: 'int0', shieldBurstLifeMs: 'int+', ringScale: 'num+', ringMs: 'int+', ringMax: 'int+',
      shieldShakeFactor: 'prob', shieldShakeMs: 'int+', unlockPopFactor: 'num+', unlockExtraMs: 'int0',
      winGlowMs: 'int+', winBurstCount: 'int0', winCornerBurst: 'int0',
      landDust: 'int0', landCellsMax: 'int+', landShakePx: 'num0', landShakeMs: 'int+', landShakeFamilies: { rock: 'bool', fence: 'bool', maze: 'bool' },
      goFlashAlpha: 'prob', goFlashMs: 'int+', spawnPuffCount: 'int0', spawnPuffLifeMs: 'int+',
      turnTiltDeg: 'num0', turnMs: 'int+', turnBodyBulge: 'num+',
      sparkleEveryMs: 'int+', sparkleLifeMs: 'int+', sparkleRadius: 'prob', sparkleRingRadius: 'prob', sparkleThickness: 'prob', sparkleMax: 'int+',
    },
    skinFx: {
      eat: { count: 'int+', lifeMs: 'int+', spreadCells: 'num+', sizeCells: 'num+' },
      trail: { everyMs: 'int+', lifeMs: 'int+', max: 'int+', sizeCells: 'num+', driftCells: 'num0' },
    },
  },
  motion: {
    tapDownMs: 'int+', tapUpMs: 'int+', pressScale: 'num+', releaseOvershoot: 'num+', hoverScale: 'num+', reducedPressAlpha: 'prob',
    popInMs: 'int+', popFromScale: 'num+', slideInMs: 'int+', slidePx: 'num+', fadeMs: 'int+', staggerMs: 'int+', staggerCapMs: 'int+',
    countUpMs: 'int+', pulsePeriodMs: 'int+', pulseAmp: 'num+', overshoot: 'num+', maxTweens: 'int+',
    toggleSlideMs: 'int+', disabledAlpha: 'prob',
    idleBreathAmp: 'num+', idleStartMs: 'int+', idlePauseMs: 'int+', resultsSeqMs: 'int+',
    telegraphHzStart: 'num+', telegraphHzEnd: 'num+', telegraphAlphaMin: 'prob', telegraphScaleAmp: 'num+', telegraphUrgentMs: 'int+',
    telegraphSnapScale: 'num+', telegraphSnapMs: 'int+', digitPopMs: 'int+', hudTickMs: 'int+', barEaseMs: 'int+', barSpendMs: 'int+', energyLowFrac: 'prob',
    digitPopScale: 'num+', readyDipMs: 'int+',
    d3: { burstMs: 'int+', burstFromScale: 'num+', burstToScale: 'num+', burstSparks: 'int0', burstSparkPx: 'num+', burstSparkEndScale: 'prob',
      burstMaxParticles: 'int+', ringFadeMs: 'int+', shakeMs: 'int+', shakeCycles: 'int+', shakePx: 'num+', badgeFlashMs: 'int+',
      sweepMs: 'int+', sweepEveryPulses: 'int+', trailMs: 'int+', trailPx: 'num+', trailAlpha: 'prob', chevronMs: 'int+', edgePx: 'num+', edgeAlpha: 'prob', sweepBand: 'prob', sweepAlpha: 'prob',
      hintLoopMs: 'int+', hintTravelPx: 'num+', flashMs: 'int+' },
  },
};

function check(v: unknown, c: Check, path: string): void {
  if (typeof c === 'function') { c(v, path); return; }
  if (typeof c === 'object') {
    if (!isObj(v)) fail(path || 'balance', 'must be an object');
    for (const k of Object.keys(c)) check(v[k], c[k] as Check, path ? `${path}.${k}` : k);
    return;
  }
  const [ok, msg] = RULES[c];
  if (!ok(v)) fail(path, msg);
}

/** Validates balance JSON; optional copied family metadata controls cap-path validation. GDD-7 */
export function parseBalance(json: unknown, capFamilies: readonly HazardFamily[] = DEFAULT_FAMILIES): Balance {
  check(json, SPEC, '');
  const b = json as Balance;
  // AUD-R11 a single sample cap cannot exceed the total voice budget.
  if (b.audio.maxVoicesPerSample > b.audio.maxVoices) fail('audio.maxVoices', 'must cover maxVoicesPerSample');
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
  // SKA-R7 the fidget cadence range [minIdleLoops, maxIdleLoops] must not be empty.
  if (b.skinAnim.fidget.maxIdleLoops < b.skinAnim.fidget.minIdleLoops) fail('skinAnim.fidget.maxIdleLoops', 'must be >= minIdleLoops');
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
  if (b.ui.capy.blinkMaxGapMs < b.ui.capy.blinkMinGapMs) fail('ui.capy.blinkMaxGapMs', 'must be >= blinkMinGapMs');
  if (b.ui.capy.tongueMaxGapMs < b.ui.capy.tongueMinGapMs) fail('ui.capy.tongueMaxGapMs', 'must be >= tongueMinGapMs');
  // ANIM-SNAKE-R1 / ANIM-CAT-R2 Rigby2D eat-prop window ordering for base rig and per-skin overrides.
  const checkEatPropWindow = (eatMs: number, ep: RigEatPropBalance, prefix: string): void => {
    if (ep.mangoPullStartMs >= ep.mangoEndMs) fail(`${prefix}.mangoPullStartMs`, 'must be < mangoEndMs');
    if (ep.mangoFadeStartMs >= ep.mangoEndMs) fail(`${prefix}.mangoFadeStartMs`, 'must be < mangoEndMs');
    if (ep.mangoEndMs > eatMs) fail(`${prefix}.mangoEndMs`, 'must be <= eatMs');
    if (ep.burstStartMs >= ep.burstEndMs) fail(`${prefix}.burstStartMs`, 'must be < burstEndMs');
    if (ep.burstEndMs > eatMs) fail(`${prefix}.burstEndMs`, 'must be <= eatMs');
    if (ep.burstPeakFrac <= 0 || ep.burstPeakFrac >= 1) fail(`${prefix}.burstPeakFrac`, 'must be in (0, 1)');
  };
  // SKA-W1-R2 eat-prop window per skin entry: its own eatMs, shared eatProp merged with the entry's overrides.
  const sr = b.ui.snakeRig;
  if (Object.hasOwn(sr, 'skins')) fail('ui.snakeRig.skins', 'not allowed: per-skin rig tuning lives in skins.list[].rig');
  const skinList = parseSkinList(b.skins.list, 'skins.list');
  skinList.forEach((e, i) => {
    if (e.rigSpec) checkEatPropWindow(e.rigSpec.clips.eatMs, { ...sr.eatProp, ...e.rigSpec.eatProp }, `skins.list[${i}].rig.eatProp`);
  });
  // MOT-0 motion token cross-field rules (spec section 4).
  const mo = b.motion;
  if (mo.pressScale >= 1) fail('motion.pressScale', 'must be < 1');
  if (mo.releaseOvershoot <= 1) fail('motion.releaseOvershoot', 'must be > 1');
  if (mo.hoverScale <= 1) fail('motion.hoverScale', 'must be > 1');
  if (mo.popFromScale >= 1) fail('motion.popFromScale', 'must be < 1');
  if (mo.staggerCapMs < mo.staggerMs) fail('motion.staggerCapMs', 'must be >= staggerMs');
  if (mo.telegraphHzEnd <= mo.telegraphHzStart) fail('motion.telegraphHzEnd', 'must be > telegraphHzStart');
  if (mo.telegraphSnapScale <= 1 || mo.telegraphSnapScale >= 2) fail('motion.telegraphSnapScale', 'must be in (1, 2)');
  if (mo.telegraphAlphaMin <= 0 || mo.telegraphAlphaMin >= 1) fail('motion.telegraphAlphaMin', 'must be in (0, 1)');
  if (mo.digitPopScale <= 1 || mo.digitPopScale >= 2) fail('motion.digitPopScale', 'must be in (1, 2)');
  if (mo.disabledAlpha >= 1) fail('motion.disabledAlpha', 'must be < 1');
  if (mo.idleBreathAmp >= mo.pulseAmp) fail('motion.idleBreathAmp', 'must be < pulseAmp');
  if (mo.resultsSeqMs < 200 + mo.countUpMs + mo.popInMs) fail('motion.resultsSeqMs', 'must be >= 200 + countUpMs + popInMs');
  // D3-R23 touch feedback cross-field rules.
  const d3 = mo.d3;
  if (d3.burstToScale <= d3.burstFromScale) fail('motion.d3.burstToScale', 'must be > burstFromScale');
  if (d3.burstSparks > d3.burstMaxParticles) fail('motion.d3.burstSparks', 'must be <= burstMaxParticles');
  if (d3.burstSparkEndScale >= 1) fail('motion.d3.burstSparkEndScale', 'must be < 1');
  // P3a-R7 death sequence <= 1.5 s (GDD §10.4, spec §4) and reduced-motion limits (P3a-R8).
  const jd = b.juice.death;
  if (jd.totalMs > 1500) fail('juice.death.totalMs', 'must be <= 1500');
  if (b.juice.reduced.deathTotalMs > 1500) fail('juice.reduced.deathTotalMs', 'must be <= 1500');
  if (jd.cardInMs >= jd.totalMs) fail('juice.death.cardInMs', 'must be < totalMs');
  if (b.juice.reduced.deathTotalMs <= jd.cardInMs) fail('juice.death.cardInMs', 'must be < reduced.deathTotalMs');
  if (jd.cardInMs + jd.skipLockMs >= jd.totalMs) fail('juice.death.skipLockMs', 'cardInMs + skipLockMs must be < totalMs');
  if (jd.cardInMs + jd.skipLockMs >= b.juice.reduced.deathTotalMs) fail('juice.death.skipLockMs', 'cardInMs + skipLockMs must be < reduced.deathTotalMs');
  if (b.juice.reduced.flashAlphaMax > 0.25) fail('juice.reduced.flashAlphaMax', 'must be <= 0.25 (no big flashes)');
  // MOT-3-R2 event feedback stays inside the particle budget and the run-over hold.
  const ev = b.juice.events, pf = b.juice.perf;
  if (ev.winGlowMs > jd.totalMs) fail('juice.events.winGlowMs', 'must be <= juice.death.totalMs');
  if (ev.shieldBreakBurst > pf.maxParticles) fail('juice.events.shieldBreakBurst', 'must be <= juice.perf.maxParticles');
  if (ev.winBurstCount + 4 * ev.winCornerBurst > pf.maxParticles) fail('juice.events.winBurstCount', 'head + 4 corner bursts must be <= juice.perf.maxParticles');
  if (ev.landDust * ev.landCellsMax > pf.maxParticles) fail('juice.events.landDust', 'landDust * landCellsMax must be <= juice.perf.maxParticles');
  if (ev.sparkleMax > pf.maxParticles) fail('juice.events.sparkleMax', 'must be <= juice.perf.maxParticles');
  if (ev.ringScale <= 1) fail('juice.events.ringScale', 'must be > 1');
  if (ev.turnBodyBulge <= 1) fail('juice.events.turnBodyBulge', 'must be > 1');
  if (ev.unlockPopFactor < 1) fail('juice.events.unlockPopFactor', 'must be >= 1');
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
  return { ...b, skins: { ...b.skins, list: skinList } };
}
