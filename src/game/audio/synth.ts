import { getAudioEngine, __resetAudioEngineForTests } from './engine';

export type SfxName = 'eat' | 'golden' | 'level' | 'land' | 'rot' | 'tick' | 'go' | 'die'
  | 'orb' | 'skillSlowmo' | 'skillSnip' | 'skillShield' | 'skillRain' | 'shieldBreak' | 'nope' | 'uiTap' | 'uiGo' | 'unlock'
  | 'biome' | 'checkpoint' | 'marbleLaunch' | 'marblePeg' | 'marbleBumper' | 'marbleWin' | 'marbleSkin'
  | 'eggTap1' | 'eggTap2' | 'eggTap3' | 'eggBoom'
  | 'victory' | 'newBest'
  | 'skinShake' | 'skinGet' | 'skinVoice';
export interface Synth {
  unlock(): void;
  setOn(on: boolean): void;
  /** `variant`: the skin id of `skinVoice`, the tier of `skinGet`. `fallback`: played when the cue has nothing to play yet (SKV-R11). */
  play(name: SfxName, variant?: string, fallback?: SfxName): void;
  /** SKV-R15 fades out every playing voice of one cue. */
  stop?(name: SfxName): void;
  buzz(pattern: number | number[]): void;
}
export type Tone = [freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay?: number];
// Prototype L254–262, including the original per-tone delays and envelope values.
const UNLOCK_TONES: Tone[] = [659, 784, 988, 1318].map((f, i) => [f, .12, 'triangle', .07, 0, i * .07]);
export const SFX_TONES: Record<SfxName, Tone[]> = {
  eat: [[520, .09, 'triangle', .14, 880]],
  golden: [[660, .1, 'triangle', .14, 990], [990, .14, 'triangle', .12, 1480, .07]],
  level: [523, 659, 784, 1046].map((f, i) => [f, .14, 'square', .05, 0, i * .08]),
  land: [[150, .14, 'sine', .12, 60]], rot: [[240, .2, 'triangle', .06, 120]],
  tick: [[700, .06, 'square', .04]], go: [[1050, .12, 'square', .05]], die: [[320, .45, 'sawtooth', .08, 50]],
  // MEC-006 §8 / MEC-007 §8 P1 synth tones.
  orb: [[880, .07, 'sine', .08, 1320], [1320, .09, 'sine', .05, 1760, .05]],
  skillSlowmo: [[700, .35, 'triangle', .1, 240], [350, .35, 'sine', .06, 120, .05]],
  skillSnip: [[1200, .03, 'square', .05], [900, .06, 'square', .05, 400, .03], [500, .06, 'square', .05, 250, .09]],
  skillShield: [[440, .2, 'triangle', .1, 880], [880, .25, 'sine', .07, 1320, .1]],
  skillRain: [[700, .1, 'sine', .08, 1000], [1000, .1, 'sine', .08, 1400, .08], [1400, .12, 'sine', .07, 1900, .16]],
  shieldBreak: [[200, .18, 'sawtooth', .08, 80]], nope: [[140, .12, 'square', .05]],
  uiTap: [[800, .04, 'triangle', .06]], uiGo: [[660, .1, 'triangle', .08, 1100]],
  unlock: UNLOCK_TONES,
  // META3-R52 sound slots until the files exist (`audio.cueSamples`): the sting borrows `unlock`, a skin voice is silent.
  skinGet: UNLOCK_TONES,
  skinVoice: [],
  skinShake: [], // SKV-R15 file only
  // P3a: biome jingle (GDD §10.2); checkpoint fanfare starts after the level arpeggio (ends at .38 s).
  biome: [392, 523, 659, 784, 1046, 1318].map((f, i): Tone => [f, .16, 'triangle', .07, 0, i * .1]),
  checkpoint: [523, 659, 784, 1046, 784, 1046].map((f, i): Tone => [f, i === 5 ? .3 : .12, 'square', .05, 0, .4 + i * .09]),
  // AUD-R15 tones only until the files are loaded: the win borrows `biome`, a new best borrows `unlock`.
  victory: [392, 523, 659, 784, 1046, 1318].map((f, i): Tone => [f, .16, 'triangle', .07, 0, i * .1]),
  newBest: UNLOCK_TONES,
  // MM-R27 marble machine replay cues (GDD §10).
  marbleLaunch: [[180, .12, 'triangle', .1, 520], [520, .08, 'sine', .06, 900, .1]],
  marblePeg: [[1500, .035, 'sine', .05, 1200]],
  marbleBumper: [[330, .12, 'triangle', .1, 660], [660, .1, 'sine', .06, 990, .05]],
  marbleWin: [784, 988, 1175].map((f, i): Tone => [f, .12, 'triangle', .08, 0, i * .08]),
  // MM-R43 new-skin fanfare: rising arpeggio with a held top note, longer than marbleWin.
  marbleSkin: [...[523, 659, 784, 1047].map((f, i): Tone => [f, .12, 'triangle', .08, 0, i * .09]), [1319, .32, 'triangle', .08, 0, .36]],
  // MM-R58 rising ting per egg tap (pitch up each tap); MM-R59 boom: low thump + noisy saw sweep + bright top.
  eggTap1: [[880, .1, 'triangle', .08, 1100], [1320, .08, 'sine', .04, 0, .04]],
  eggTap2: [[1100, .1, 'triangle', .08, 1400], [1650, .08, 'sine', .04, 0, .04]],
  eggTap3: [[1400, .12, 'triangle', .09, 1800], [2100, .1, 'sine', .05, 0, .05]],
  eggBoom: [[110, .5, 'sine', .14, 40], [300, .4, 'sawtooth', .07, 60, .02], [1568, .3, 'triangle', .06, 2093, .08]],
};

// D4-P1-R6 one AudioContext and one mute flag for DOM and Phaser layers.
let audio: AudioContext | null = null;
let on = true;

const needsResume = (ctx: AudioContext): boolean => {
  const s = ctx.state as string;
  return s === 'suspended' || s === 'interrupted';
};

export function audioContext(): AudioContext | null {
  try {
    if (!audio) {
      if (typeof window === 'undefined') return null;
      const Audio = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return null;
      audio = new Audio();
    }
    if (needsResume(audio)) void audio.resume().catch(() => {});
    return audio;
  } catch { return null; }
}

// D4-P1-R6 synchronous capturing gesture unlock + iOS visibilitychange resume.
const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown'] as const;

export function installAudioUnlock(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> | undefined = typeof window !== 'undefined' ? window : undefined,
  doc: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'> | undefined = typeof document !== 'undefined' ? document : undefined,
): () => void {
  const onGesture = (): void => { getAudioEngine().unlock(); };
  const onVis = (): void => {
    // AUD-R7 global visibility covers menu/Marble too; visible never clears the run's pause state.
    if (doc?.visibilityState === 'hidden') getAudioEngine().hidden();
    else if (doc?.visibilityState === 'visible') getAudioEngine().visible();
  };
  // AUD-R4 Chromium grants user activation on pointerup / touchend / click / keydown, not on pointerdown:
  // listen to all of them so the FIRST touch starts music (unlock is idempotent).
  for (const type of GESTURES) target?.addEventListener(type, onGesture, true);
  doc?.addEventListener('visibilitychange', onVis);
  return () => {
    for (const type of GESTURES) target?.removeEventListener(type, onGesture, true);
    doc?.removeEventListener('visibilitychange', onVis);
  };
}

export function __resetAudioForTests(): void {
  __resetAudioEngineForTests();
  audio = null;
  on = true;
}

// AUD-R2 synth envelopes feed an engine-owned voice gain connected to the SFX bus.
export function startSynthVoice(name: SfxName, a: AudioContext, output: AudioNode, ended: () => void): AudioScheduledSourceNode[] {
  let remaining = SFX_TONES[name].length;
  return SFX_TONES[name].map(([freq, dur, type, vol, slideTo, delay]) => {
    const t0 = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.onended = () => { g.disconnect(); if (--remaining === 0) ended(); };
    o.connect(g); g.connect(output); o.start(t0); o.stop(t0 + dur + .02);
    return o;
  });
}

// AUD-R2 keep the shared legacy mute and haptics API for existing DOM and Phaser callers.
export function createSynth(): Synth {
  return {
    unlock: () => { getAudioEngine().unlock(); }, setOn: value => { on = value; },
    play: (name, variant, fallback) => { if (on) getAudioEngine().play(name, variant, fallback); },
    stop: name => { getAudioEngine().stop(name); },
    buzz: pattern => { try { navigator.vibrate?.(pattern); } catch { /* Haptics unavailable. */ } },
  };
}
