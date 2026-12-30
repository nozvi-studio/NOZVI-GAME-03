import { createMixState, type MixState } from '../../src/game/audio/mixModel';
import type { AudioBalance } from '../../src/game/config/gameBalance';

/** The menu music plays at full level from its beginning: past the silent loading and the slow rise (AUD-R20). */
export function menuPlaying(config: AudioBalance, nowMs = 0): MixState {
  const s = createMixState(config, nowMs);
  return { ...s, screen: 'menu', tracks: { ...s.tracks, menu: { fade: { from: 1, to: 1, startMs: nowMs, durMs: 0 }, positionMs: 0, starts: 1 } } };
}

/** Round numbers for tests of the mechanics: half as loud from 50 ms to 850 ms, back at 1150 ms, tracks change in 600 + 600 ms. */
export function roundAudio(config: AudioBalance): AudioBalance {
  const cue = { fromMs: 0, untilMs: 850 };
  return { ...config, musicOutMs: 600, musicInMs: 600, duckLevel: 0.5, duckAttackMs: 50, duckReleaseMs: 300,
    duckCues: { checkpoint: cue, unlock: cue, marbleSkin: cue, biome: cue, marbleTotal: cue } };
}
