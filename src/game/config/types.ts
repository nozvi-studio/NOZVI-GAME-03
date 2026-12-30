// src/game/config/types.ts — the presentation sections of config/balance.json; rules never read them (CA-04).
import type { RigEatPropBalance } from '../../core';

export const AUDIO_SAMPLE_NAMES = ['uiTap', 'eat', 'golden', 'orb', 'tick', 'die'] as const;
export const AUDIO_DUCK_CUES = ['checkpoint', 'unlock', 'marbleSkin', 'biome', 'marbleWin', 'skinGet', 'victory', 'newBest', 'marbleTotal', 'marbleEgg',
  'marbleBanner', 'marbleCoinsIn', 'eggTap1', 'eggTap2', 'eggTap3', 'eggBoom', 'skinShake'] as const;
export type DuckCue = typeof AUDIO_DUCK_CUES[number];
export interface AudioBalance {
  volumeStep: number;
  limiter: { thresholdDb: number; ratio: number; knee: number; attackSec: number };
  masterGain: number;
  samples: Record<typeof AUDIO_SAMPLE_NAMES[number], string>;
  music: Record<'menu' | 'gameplay' | 'marble', string>;
  /** META3-R52 / SKV-R9 optional files: `skinGet` (or `skinGet:<tier>`) and `skinVoice:<id>`. */
  cueSamples: Record<string, string>;
  /** AUD-R17 each time up to `semitones` higher or lower and up to `dropDb` quieter. */
  cueVary: Record<string, { semitones: number; dropDb: number }>;
  /** AUD-R20 the old track leaves over `musicOutMs`; only then the new one rises over `musicInMs`. */
  musicOutMs: number; musicInMs: number; pauseFadeMs: number; resumeFadeMs: number; deathFadeMs: number; /** Silence between the last Results sound and the menu music. */ resultsMusicDelayMs: number;
  hiddenFadeMs: number; voiceStealFadeMs: number;
  duckLevel: number; duckAttackMs: number; duckReleaseMs: number;
  /** AUD-R20 while the cue sounds the music stays at `duckLevel`: from / until, counted from the cue's start. */
  duckCues: Partial<Record<DuckCue, { fromMs: number; untilMs: number }>>;
  maxVoicesPerSample: number; maxVoices: number; defaults: { music: number; sfx: number };
}
/** ANIM-HAZ-RIG-R2 Rigby2D clip lengths (ms) for one board hazard rig; landStartMs = first frame where the body is down (ANIM-HAZ-R11). */
export interface HazardRigClips { warnMs: number; landStartMs: number; landMs: number; idleMs: number; crumbleMs: number; breakMs: number }

/** D3-R23 touch feedback numbers. */
export interface MotionD3Balance {
  burstMs: number; burstFromScale: number; burstToScale: number; burstSparks: number; burstSparkPx: number; burstSparkEndScale: number;
  burstMaxParticles: number; ringFadeMs: number; shakeMs: number; shakeCycles: number; shakePx: number; badgeFlashMs: number;
  sweepMs: number; sweepEveryPulses: number; trailMs: number; trailPx: number; trailAlpha: number; chevronMs: number; edgePx: number; edgeAlpha: number; sweepBand: number; sweepAlpha: number;
  hintLoopMs: number; hintTravelPx: number; flashMs: number;
}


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

/** ECO-R23 the avatar inside a shard: `scale` of the tinted area, the avatar's size and place as shares of that area.
 * Pieces smaller than `avatarFromPx` stay plain. */
export interface ShardArtBalance {
  avatarFromPx: number; picturePx: number; scale: number; alpha: number; avatarSize: number; avatarLeft: number; avatarTop: number;
}
/** RUN-LOOK-R8 loops of the skill icons: breathing when ready, one motion per skill while it runs, the cut of the scissors. */
export interface SkillIconMotion {
  breathMs: number; breathScale: number; handSpinMs: number; rockMs: number; fallMs: number; shieldMs: number; slashMs: number;
}
/** MOT-0 motion tokens (all tuned by feel; see docs/specs/features/2026-11-10-motion-0-foundation-design.md section 4). */
export interface MotionBalance {
  tapDownMs: number; tapUpMs: number; pressScale: number; releaseOvershoot: number; hoverScale: number; reducedPressAlpha: number;
  popInMs: number; popFromScale: number; slideInMs: number; slidePx: number; fadeMs: number; staggerMs: number; staggerCapMs: number;
  countUpMs: number; pulsePeriodMs: number; pulseAmp: number; overshoot: number; maxTweens: number;
  toggleSlideMs: number; disabledAlpha: number;
  idleBreathAmp: number; idleStartMs: number; idlePauseMs: number; resultsSeqMs: number;
  telegraphHzStart: number; telegraphHzEnd: number; telegraphAlphaMin: number; telegraphScaleAmp: number; telegraphUrgentMs: number;
  telegraphSnapScale: number; telegraphSnapMs: number; digitPopMs: number; hudTickMs: number; barEaseMs: number; barSpendMs: number; energyLowFrac: number;
  digitPopScale: number; readyDipMs: number;
  skillIcon: SkillIconMotion;
  d3: MotionD3Balance;
}

/** HEAD-R1 fractions of the hero slot: how tall every head is (without leaf, tuft, gills), the widest a skin may be drawn, and where the chin stands. */
export interface HeadTuning { heightFrac: number; maxWidthFrac: number; feetFrac: number }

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

/** The sections of config/balance.json that only the game layer reads. */
export interface GameTuning {
  audio: AudioBalance;
  /** SKA section 7: menu fidget cadence (R7), rig residency and preview debounce (R11, R13), non-WebGL FX scale (R10); maxBurst / eatPop are read from S4 (R20). */
  skinAnim: {
    fidget: { minIdleLoops: number; maxIdleLoops: number };
    load: { lruExtra: number; previewDebounceMs: number };
    fx: { maxBurst: number; nonWebglCountScale: number };
    eatPop: { ms: number };
  };
  flow: { countdownMs: number; countdownDigits: number; maxFrameDeltaMs: number };
  ui: {
    board: { resizeMs: number };
    /** D3-R7b most canvas px per logical px. */ renderScaleMax: number;
    chars: {
      /** META3-R28 Characters carousel swipe threshold (CSS px). */ swipeMinPx: number;
      /** ECO-R27 the filling of a locked skin rises and its number counts. */ shardRiseMs: number;
      /** ECO-R13 a second tap this soon after a purchase buys nothing. */ buyGuardMs: number;
    };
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
    results: { toastMs: number;
      /** RES-MF-R1..R8 the "+marble" flight to the star. */
      marbleFlight: { maxMarbles: number; startDelayMs: number; afterBestMs: number; flyMs: number; staggerMs: number;
        plusMs: number; plusFadeMs: number;
        popMs: number; arcPx: number; landStepDb: number } };
    shards: ShardArtBalance;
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
    marble: { payoutCountMs: number; landingLightMs: number; toastMs: number; minTapPx: number; springMs: number; laneStartMs: number; laneRunMs: number; hitFlashMs: number; pegTickGapMs: number; settleMs: number; artWaitMs: number; coinBurstFrameMs: number; coinBurstFadeMs: number; pushBounceMs: number; pushRippleMs: number; holdMs: number; maxInFlight: number; holdRepeatMs: number; mergeMs: number; winSoundGapMs: number; plusRiseMs: number; fullShakeMs: number; eggLeadMs: number; eggSoloLeadMs: number; eggHitMs: number; landSinkMs: number; bannerGuardMs: number; bannerCountDelayMs: number; bannerCountMs: number; bannerTotalLeadMs: number; coinsInLeadMs: number; bannerCoinsAtMs: number; sumFromMarbles: number; sumBigFromMarbles: number; sumStayMs: number; sumBigStayMs: number; sumFadeMs: number; sumCoinCount: number; sumCoinFlyMs: number; sumCoinStaggerMs: number; autoFireGapReducedMs: number; revealWobbleMs: number; revealSplitMs: number; haloSpinMs: number; sparkFrameMs: number; sparkPool: number; eggTapShakeMs: number; boomMs: number; eggIdleBobMs: number; eggTaps: number; tapShakePx: number; boomShakePx: number; chipsPerTap: number; preBoomMs: number; flashMs: number; shockwaveMs: number; raysMs: number; particleCount: number; particleLifeMs: number; boomShakeMs: number; nameSlamMs: number; rareParticleBonus: number; landDimMs: number; landRaysMs: number; landEggDelayMs: number; landEggMs: number; blurDelayMs: number; blurMs: number; sparkleCount: number; sparkleLifeMs: number; closeFadeMs: number; rarePreBoomMs: number; hitStopMs: number; whiteHotMs: number; doubleShockDelayMs: number; confettiCount: number; confettiMs: number; rareTapSparks: number; rareBoomShakePx: number; prizeHoldMs: number; prizeCoinCount: number; prizeCoinStaggerMs: number; prizeCoinFlyMs: number; prizePlusMs: number; prizeAutoCloseMs: number; prizeFadeMs: number; skipFadeMs: number;
      /** ECO-R23 the pieces that fly to the counter, and the wait before a completed skin comes out. */
      shardMaxPieces: number; shardStaggerMs: number; shardFlyMs: number; shardArcPx: number; unlockHoldMs: number;
      /** ECO-R21 the draw over the egg pocket: the jump, the run through the colours (each step longer), the name, the way back. */
      drawJumpMs: number; drawStepMs: number; drawStepGrowMs: number; drawTurns: number; drawNameMs: number; drawSettleMs: number;
      /** ECO-R21 the waiting eggs come forward; how much later each further one stops. */
      drawEnterMs: number; drawStaggerMs: number };
    /** ANIM-SNAKE-R1 / SKA-W1-R1 shared Rigby2D rigged-head tuning; per-skin clips live in the skins.list entry. */
    snakeRig: SnakeRigShared;
    /** ANIM-HAZ-RIG-R2..R7 Rigby2D rock/fence board hazards (ART-005 §11). */
    hazardRig: { designHeight: number; sheetFps: number; maxLive: number; warnAlpha: number; fairAlphaMax: number; deathHoldMs: number; rock: HazardRigClips; fence: HazardRigClips };
    /** BOARD-ART-R13 sprites of the board pieces: sizes in cells, `spriteFill` = share of its picture a sprite fills. */
    boardArt: {
      spriteFill: number; restSize: number; warnSize: number; spikeSize: number; gateSize: number;
      coconutSize: number; faceSize: number; trailSize: number; trailBack: number; trailAlpha: number;
      laneSize: number; laneRestAlpha: number; laneWaveCells: number; laneWaveMs: number; urgentShake: number;
      urgentShakeMs: number; blinkEveryMs: number; blinkMs: number; turnMs: number; fadeAlpha: number;
      iceSize: number; iceAlpha: number; iceArrowSize: number; iceArrowAhead: number; snipSize: number; snipCrumbleSize: number;
      /** The two patrol monsters: lengths in cells, the tilt of the lid in radians. */
      patrol: {
        size: number; hopMs: number; hop: number; squash: number; pupilMove: number; blinkEveryMs: number; blinkMs: number;
        lidShutMs: number; lidRest: number; lidLift: number; lidHop: number; lidTilt: number;
        routeWarnSize: number; routeRestSize: number; routeRestAlpha: number;
      };
      /** Hedges, storm ring, bombs and blast: lengths in cells. */
      storm: {
        blockSize: number; bombSize: number; panicMs: number; swell: number; swellMs: number;
        sparkSize: number; sparkX: number; sparkY: number; sparkFlicker: number; sparkMs: number;
        digitSize: number; digitX: number; digitY: number; areaSize: number; armSize: number; coreSize: number;
      };
    };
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
    /** P3a-R2 lift / pull / land: the eaten orb; the sparks: a skill unlock. */
    orb: { liftMs: number; pullMs: number; landMs: number; sparkCount: number; sparkMs: number; sparkStaggerMs: number; barBumpScale: number };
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
