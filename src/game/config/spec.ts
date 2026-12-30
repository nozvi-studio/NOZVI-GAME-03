// src/game/config/spec.ts — declarative shape of the presentation sections; checked by parseGameBalance.
import { check, fail, isObj, RIG_EAT_PROP_KINDS, type Check, type Spec } from '../../core';
import { AUDIO_DUCK_CUES, AUDIO_SAMPLE_NAMES } from './types';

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
    if (!/^(go|land|level|biome|checkpoint|skillShield|shieldBreak|skillSlowmo|victory|unlock|uiGo|nope|newBest|marble(Banner|CoinsIn|Launch|Peg|Bumper|Win|Egg|Total|Fly|Star)|eggTap[123]|eggBoom|skinShake|skinGet(:(common|rare|epic))?|skinVoice:[a-zA-Z0-9_-]+)$/.test(key)) fail(`${path}.${key}`, 'must be a gameplay cue (AUD-R15, R19), a marble cue (AUD-R16), "eggTap1..3", "eggBoom", "skinShake", "skinGet", "skinGet:<tier>" or "skinVoice:<skin id>"');
    if (typeof value !== 'string' || !/^audio\/sfx\/[a-zA-Z0-9_-]+\.wav$/.test(value)) fail(`${path}.${key}`, 'must be a served audio asset path');
  }
};
// AUD-R17
const cueVary: Check = (v, path) => {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const [key, value] of Object.entries(v)) check(value, { semitones: 'num0', dropDb: 'num0' }, `${path}.${key}`);
};
// AUD-R20 how long the music stays down under each reward
const duckCues: Check = (v, path) => {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const [key, value] of Object.entries(v)) {
    if (!AUDIO_DUCK_CUES.some(cue => cue === key)) fail(`${path}.${key}`, 'must be a cue that can lower the music');
    check(value, { fromMs: 'int0', untilMs: 'int+' }, `${path}.${key}`);
    const { fromMs, untilMs } = value as { fromMs: number; untilMs: number };
    if (untilMs <= fromMs) fail(`${path}.${key}.untilMs`, 'must be after fromMs');
  }
};
const burst = { count: 'int0', speed: 'num+', lifeMs: 'int+' } as const;
export const GAME_SPEC: Spec = {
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
    cueSamples: cueSamplePaths, cueVary,
    samples: audioPaths(AUDIO_SAMPLE_NAMES, 'sfx', 'wav'), music: audioPaths(['menu', 'gameplay', 'marble'], 'music', 'm4a'),
    musicOutMs: 'int+', musicInMs: 'int+', pauseFadeMs: 'int+', resumeFadeMs: 'int+', deathFadeMs: 'int+', resultsMusicDelayMs: 'int+',
    hiddenFadeMs: 'int+', voiceStealFadeMs: 'int+',
    duckLevel: 'prob', duckAttackMs: 'int+', duckReleaseMs: 'int+', duckCues,
    maxVoicesPerSample: 'int+', maxVoices: 'int+', defaults: { music: 'prob', sfx: 'prob' },
  },
  skinAnim: {
    fidget: { minIdleLoops: 'int+', maxIdleLoops: 'int+' },
    load: { lruExtra: 'int0', previewDebounceMs: 'int0' },
    fx: { maxBurst: 'int+', nonWebglCountScale: 'prob' },
    eatPop: { ms: 'int+' },
  },
  flow: { countdownMs: 'int+', countdownDigits: 'int+', maxFrameDeltaMs: 'int+' },
  ui: {
    board: { resizeMs: 'int+' }, renderScaleMax: 'num+',
    chars: { swipeMinPx: 'num+', shardRiseMs: 'int+', buyGuardMs: 'int0' },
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
    results: { toastMs: 'int+',
      marbleFlight: { maxMarbles: 'int+', afterBestMs: 'int+', startDelayMs: 'int+', flyMs: 'int+', staggerMs: 'int+', plusMs: 'int+',
        plusFadeMs: 'int+', popMs: 'int+', arcPx: 'num0', landStepDb: 'num0' } },
    shards: { avatarFromPx: 'int+', picturePx: 'int+', scale: 'prob', alpha: 'prob',
      avatarSize: 'num+', avatarLeft: 'num', avatarTop: 'num' },
    nav: { toastMs: 'int+' },
    runVeil: { fadeInMs: 'int+', fadeOutMs: 'int+', paintFrames: 'int+', maxMs: 'int+' },
    assets: { parallelVisible: 'int+' }, bootCoverMaxMs: 'int+',
    loading: { logoTop: 'prob', logoWidth: 'prob', barTop: 'prob', barWidth: 'prob', barHeight: 'prob', barBorder: 'prob', barShadow: 'prob', labelGap: 'prob', labelFont: 'prob', mangoSize: 'prob', mangoLift: 'prob', rigBox: 'num+', labelShadow: 'prob', glossInset: 'prob', glossTop: 'prob', glossHeight: 'prob', stripePitch: 'num+', minShowMs: 'int0' },
    marble: { payoutCountMs: 'int+', landingLightMs: 'int+', toastMs: 'int+', minTapPx: 'int+', springMs: 'int+', laneStartMs: 'int+', laneRunMs: 'int+', hitFlashMs: 'int+', pegTickGapMs: 'int+', settleMs: 'int+', artWaitMs: 'int+', coinBurstFrameMs: 'int+', coinBurstFadeMs: 'int+', pushBounceMs: 'int+', pushRippleMs: 'int+', holdMs: 'int+', maxInFlight: 'int+', holdRepeatMs: 'int+', mergeMs: 'int+', winSoundGapMs: 'int+', plusRiseMs: 'int+', fullShakeMs: 'int+', eggLeadMs: 'int+', eggSoloLeadMs: 'int+', eggHitMs: 'int+', landSinkMs: 'int+', bannerGuardMs: 'int+', bannerCountDelayMs: 'int+', bannerCountMs: 'int+', bannerTotalLeadMs: 'int+', coinsInLeadMs: 'int+', bannerCoinsAtMs: 'int+', sumFromMarbles: 'int+', sumBigFromMarbles: 'int+', sumStayMs: 'int+', sumBigStayMs: 'int+', sumFadeMs: 'int+', sumCoinCount: 'int+', sumCoinFlyMs: 'int+', sumCoinStaggerMs: 'int+', autoFireGapReducedMs: 'int+', revealWobbleMs: 'int+', revealSplitMs: 'int+', haloSpinMs: 'int+', sparkFrameMs: 'int+', sparkPool: 'int+', eggTapShakeMs: 'int+', boomMs: 'int+', eggIdleBobMs: 'int+', eggTaps: 'int+', tapShakePx: 'int+', boomShakePx: 'int+', chipsPerTap: 'int+', preBoomMs: 'int+', flashMs: 'int+', shockwaveMs: 'int+', raysMs: 'int+', particleCount: 'int+', particleLifeMs: 'int+', boomShakeMs: 'int+', nameSlamMs: 'int+', rareParticleBonus: 'int+', landDimMs: 'int+', landRaysMs: 'int+', landEggDelayMs: 'int+', landEggMs: 'int+', blurDelayMs: 'int+', blurMs: 'int+', sparkleCount: 'int+', sparkleLifeMs: 'int+', closeFadeMs: 'int+', rarePreBoomMs: 'int+', hitStopMs: 'int+', whiteHotMs: 'int+', doubleShockDelayMs: 'int+', confettiCount: 'int+', confettiMs: 'int+', rareTapSparks: 'int+', rareBoomShakePx: 'int+', prizeHoldMs: 'int+', prizeCoinCount: 'int+', prizeCoinStaggerMs: 'int+', prizeCoinFlyMs: 'int+', prizePlusMs: 'int+', prizeAutoCloseMs: 'int+', prizeFadeMs: 'int+', skipFadeMs: 'int+',
      shardMaxPieces: 'int+', shardStaggerMs: 'int+', shardFlyMs: 'int+', shardArcPx: 'int+', unlockHoldMs: 'int+',
      drawJumpMs: 'int+', drawStepMs: 'int+', drawStepGrowMs: 'int+', drawTurns: 'int+', drawNameMs: 'int+', drawSettleMs: 'int+',
      drawEnterMs: 'int+', drawStaggerMs: 'int+' },
    snakeRig: {
      designHeight: 'num+',
      metaHeadFrac: 'prob', metaFeetFrac: 'prob', heads: { home: { heightFrac: 'num+', maxWidthFrac: 'num+', feetFrac: 'prob' }, skins: { heightFrac: 'num+', maxWidthFrac: 'num+', feetFrac: 'prob' } },
      metaPedestalOverlapFrac: 'prob', metaPedestalWidthFrac: 'prob', metaPedestalHeightFrac: 'prob',
      deathDimColor: 'int0', deathDimAlpha: 'prob',
      eatProp: RIG_EAT_PROP_KINDS,
    },
    hazardRig: { designHeight: 'num+', sheetFps: 'int0', maxLive: 'int0', warnAlpha: 'prob', fairAlphaMax: 'prob', deathHoldMs: 'int0', rock: { warnMs: 'int+', landStartMs: 'int0', landMs: 'int+', idleMs: 'int+', crumbleMs: 'int+', breakMs: 'int+' }, fence: { warnMs: 'int+', landStartMs: 'int0', landMs: 'int+', idleMs: 'int+', crumbleMs: 'int+', breakMs: 'int+' } },
    boardArt: {
      spriteFill: 'prob', restSize: 'num+', warnSize: 'num+', spikeSize: 'num+', gateSize: 'num+',
      coconutSize: 'num+', faceSize: 'num+', trailSize: 'num+', trailBack: 'num+', trailAlpha: 'prob',
      laneSize: 'num+', laneRestAlpha: 'prob', laneWaveCells: 'num+', laneWaveMs: 'int+', urgentShake: 'num0',
      urgentShakeMs: 'int+', blinkEveryMs: 'int+', blinkMs: 'int+', turnMs: 'int+', fadeAlpha: 'prob',
      iceSize: 'num+', iceAlpha: 'prob', iceArrowSize: 'num+', iceArrowAhead: 'num+', snipSize: 'num+', snipCrumbleSize: 'prob',
      patrol: {
        size: 'num+', hopMs: 'int+', hop: 'num0', squash: 'prob', pupilMove: 'num0', blinkEveryMs: 'int+', blinkMs: 'int+',
        lidShutMs: 'int+', lidRest: 'num0', lidLift: 'num+', lidHop: 'num0', lidTilt: 'num0',
        routeWarnSize: 'num+', routeRestSize: 'num+', routeRestAlpha: 'prob',
      },
      storm: {
        blockSize: 'num+', bombSize: 'num+', panicMs: 'int0', swell: 'num0', swellMs: 'int+',
        sparkSize: 'num+', sparkX: 'num0', sparkY: 'num0', sparkFlicker: 'prob', sparkMs: 'int+',
        digitSize: 'num+', digitX: 'num0', digitY: 'num0', areaSize: 'num+', armSize: 'num+', coreSize: 'num+',
      },
    },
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
    orb: { liftMs: 'int+', pullMs: 'int+', landMs: 'int+', sparkCount: 'int0', sparkMs: 'int+', sparkStaggerMs: 'int0', barBumpScale: 'num+' },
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
    skillIcon: { breathMs: 'int+', breathScale: 'num+', handSpinMs: 'int+', rockMs: 'int+', fallMs: 'int+', shieldMs: 'int+', slashMs: 'int+' },
    d3: { burstMs: 'int+', burstFromScale: 'num+', burstToScale: 'num+', burstSparks: 'int0', burstSparkPx: 'num+', burstSparkEndScale: 'prob',
      burstMaxParticles: 'int+', ringFadeMs: 'int+', shakeMs: 'int+', shakeCycles: 'int+', shakePx: 'num+', badgeFlashMs: 'int+',
      sweepMs: 'int+', sweepEveryPulses: 'int+', trailMs: 'int+', trailPx: 'num+', trailAlpha: 'prob', chevronMs: 'int+', edgePx: 'num+', edgeAlpha: 'prob', sweepBand: 'prob', sweepAlpha: 'prob',
      hintLoopMs: 'int+', hintTravelPx: 'num+', flashMs: 'int+' },
  },
};
