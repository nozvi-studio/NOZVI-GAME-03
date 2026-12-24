// D4-P2-R3..R5 motion constants (single source; motion.css mirrors the CSS ones, guarded by motionCss.test.ts).
export const MOTION = {
  breathMs: 2600,
  lookMax: 2.2,
  lookFullAt: 40,
  lookLerp: 0.25,
  pokeMs: 600,
  celebrateMs: 800,
  deniedMs: 400,
  // D4-P3 px of lean / deg of tilt per unit of look offset (look offset max = lookMax).
  portraitLeanPx: 2.5,
  portraitTiltDeg: 1.8,
  staggerMs: 35,
  staggerRisePx: 12,
  enterMs: 320,
  shakeMs: 280,
  shakePx: [6, -6, 3, -3, 0] as const,
  confettiMin: 14,
  confettiMax: 18,
  confettiMs: 900,
  confettiSpreadPx: 120,
  countUpMs: 560,
  countdownGoMs: 420,
} as const;
