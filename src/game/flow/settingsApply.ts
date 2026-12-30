import type { Settings } from '../../meta';
import type { Session } from '../../session';

/** P3b3-R7 save the change immediately. */
export function applySettings(session: Pick<Session, 'updateSettings' | 'save'>, patch: Partial<Settings>,
  setVolumes?: (music: number, sfx: number) => void): void {
  session.updateSettings(patch);
  const s = session.save().settings;
  // AUD-R13 hand the saved, sanitized volumes to the audio layer at once (injected: flow stays pure).
  setVolumes?.(s.musicVolume, s.sfxVolume);
}
