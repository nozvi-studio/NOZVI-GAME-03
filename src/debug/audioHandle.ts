// AUD-R4 DBG-R8 `window.__audio`: the live state of the audio engine and the last things it loaded and played.
import { getAudioEngine, observeAudio } from '../game/audio/engine';

const KEPT_EVENTS = 50;

export function installAudioHandle(win: Window): () => void {
  const events: { t: number; type: string; detail: unknown }[] = [];
  observeAudio((type, detail, t) => {
    events.push({ t, type, detail });
    if (events.length > KEPT_EVENTS) events.splice(0, events.length - KEPT_EVENTS);
    if (type !== 'sample-failed') return;
    const { path, error } = detail as { path: string; error: string };
    console.warn(`[audio] ${path}: using synth fallback`, error);
  });
  const status = () => getAudioEngine().status();
  const holder = win as Window & { __audio?: unknown };
  holder.__audio = {
    get track() { return status().track; }, get playing() { return status().playing; },
    get musicGain() { return status().musicGain; }, get sfxGain() { return status().sfxGain; },
    get voices() { return status().voices; }, events,
  };
  return () => {
    observeAudio(null);
    delete holder.__audio;
  };
}
