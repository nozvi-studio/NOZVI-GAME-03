import { getAudioEngine, __resetAudioEngineForTests, type SoundState } from './engine';
import { resetAudioContext, type SfxName } from './synthVoice';

export interface Synth {
  unlock(): void;
  /** AUD-R4 sound without a touch, where the platform allows it. */
  openFreely?(): Promise<SoundState>;
  setOn(on: boolean): void;
  /** `variant`: the skin id of `skinVoice`, the tier of `skinGet`. `fallback`: played when the cue has nothing to play yet (SKV-R11). `gainDb`: AUD-R17 quieter than the file. */
  play(name: SfxName, variant?: string, fallback?: SfxName, gainDb?: number): void;
  /** SKV-R15 fades out every playing voice of one cue. */
  stop?(name: SfxName): void;
  buzz(pattern: number | number[]): void;
}
// D4-P1-R6 one mute flag for DOM and Phaser layers.
let on = true;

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
  resetAudioContext();
  on = true;
}

// AUD-R2 keep the shared legacy mute and haptics API for existing DOM and Phaser callers.
export function createSynth(): Synth {
  return {
    unlock: () => { getAudioEngine().unlock(); }, openFreely: () => getAudioEngine().openFreely(), setOn: value => { on = value; },
    play: (name, variant, fallback, gainDb) => { if (on) getAudioEngine().play(name, variant, fallback, gainDb); },
    stop: name => { getAudioEngine().stop(name); },
    buzz: pattern => { try { navigator.vibrate?.(pattern); } catch { /* Haptics unavailable. */ } },
  };
}
