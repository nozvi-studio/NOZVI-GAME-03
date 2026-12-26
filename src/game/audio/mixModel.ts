import type { AudioBalance } from '../config/gameBalance';
import type { SfxName } from './synthVoice';

export type Track = 'menu' | 'gameplay' | 'marble';
/** What the player sees, as far as the music cares (AUD-R5, AUD-R16). */
export type MusicScreen = 'menu' | 'game' | 'marble';
export interface Ramp { bus: Track | 'duck'; from: number; to: number; startMs: number; durMs: number }
interface Envelope { from: number; to: number; startMs: number; durMs: number }
interface TrackState { fade: Envelope; positionMs: number; starts: number }
interface Duck { attack: Envelope; releaseMs: number }
export interface MixState {
  config: AudioBalance; nowMs: number; screen: MusicScreen; music: number; sfx: number;
  paused: boolean; hidden: boolean; dying: boolean; menuAtMs: number | null;
  tracks: Record<Track, TrackState>; duck: Duck | null;
}
export type MixEvent =
  | { type: 'setVolumes'; music: number; sfx: number; atMs: number }
  | { type: 'setScreen'; screen: MusicScreen; atMs: number }
  | { type: 'pause' | 'resume' | 'hidden' | 'visible' | 'died'; atMs: number }
  | { type: 'duck'; cue: SfxName; atMs: number }
  | { type: 'tick'; nowMs: number };
export interface LiveVoice { id: string; sample: string; startedAtMs: number }
export const TRACKS: readonly Track[] = ['menu', 'gameplay', 'marble'];
const TRACK_OF: Record<MusicScreen, Track> = { menu: 'menu', game: 'gameplay', marble: 'marble' };
const clamp = (v: number) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
const valueAt = (e: Envelope, time: number): number => e.from + (e.to - e.from)
  * (e.durMs === 0 ? 1 : clamp((time - e.startMs) / e.durMs));
const desiredTrack = (s: MixState): Track => TRACK_OF[s.screen];
const eligible = (s: MixState) => s.music > 0 && !s.hidden && !(s.screen === 'game' && (s.paused || s.dying));
const playingAt = (t: TrackState, time: number) => time >= t.fade.startMs
  && (t.fade.to > 0 || (t.fade.from > 0 && time < t.fade.startMs + t.fade.durMs));

// AUD-R9 initial menu playback uses the configured defaults; all clocks are caller supplied.
export function createMixState(config: AudioBalance, nowMs = 0): MixState {
  const track = (gain: number): TrackState => ({ fade: { from: gain, to: gain, startMs: nowMs, durMs: 0 }, positionMs: 0, starts: gain > 0 ? 1 : 0 });
  return { config, nowMs, screen: 'menu', music: config.defaults.music, sfx: config.defaults.sfx,
    paused: false, hidden: false, dying: false, menuAtMs: null, duck: null,
    tracks: { menu: track(config.defaults.music > 0 ? 1 : 0), gameplay: track(0), marble: track(0) } };
}

function fade(s: MixState, track: Track, to: number, durMs: number, startMs = s.nowMs, restart = false): void {
  const t = s.tracks[track];
  const from = restart ? 0 : valueAt(t.fade, s.nowMs);
  // AUD-R7 a later pause/death must not postpone an already scheduled stop.
  if (to === 0 && t.fade.to === 0 && !restart)
    durMs = Math.min(durMs, Math.max(0, t.fade.startMs + t.fade.durMs - s.nowMs));
  if (restart) { t.positionMs = 0; t.starts++; }
  t.fade = { from, to, startMs, durMs };
}

// AUD-R14 advance only the time actually playing, including the tail before a fade-out pauses.
function advance(s: MixState, nowMs: number): void {
  for (const track of TRACKS) {
    const t = s.tracks[track], e = t.fade;
    const end = e.to > 0 ? nowMs : Math.min(nowMs, e.startMs + e.durMs);
    if (e.from > 0 || e.to > 0) t.positionMs += Math.max(0, end - Math.max(s.nowMs, e.startMs));
  }
  s.nowMs = nowMs;
  if (s.menuAtMs !== null && nowMs >= s.menuAtMs && eligible(s)) s.menuAtMs = null;
}

function duckAt(s: MixState, time = s.nowMs): number {
  const d = s.duck;
  if (!d) return 1;
  if (time <= d.releaseMs) return valueAt(d.attack, time);
  return valueAt({ from: s.config.duckLevel, to: 1, startMs: d.releaseMs, durMs: s.config.duckReleaseMs }, time);
}

// AUD-R3 AUD-R5..R8 AUD-R10 pure reducer; ramps and positions carry no media or engine objects.
export function reduceMix(state: MixState, event: MixEvent): MixState {
  const time = Math.max(state.nowMs, event.type === 'tick' ? event.nowMs : event.atMs);
  const s: MixState = { ...state, tracks: { menu: { ...state.tracks.menu }, gameplay: { ...state.tracks.gameplay }, marble: { ...state.tracks.marble } } };
  advance(s, time);
  const c = s.config;
  switch (event.type) {
    case 'tick': break;
    case 'setVolumes': {
      const wasMuted = s.music === 0;
      s.music = clamp(event.music); s.sfx = clamp(event.sfx);
      if (s.music === 0) for (const t of TRACKS) fade(s, t, 0, 0);
      else if (wasMuted && eligible(s)) {
        const start = Math.max(time, s.menuAtMs ?? time);
        fade(s, desiredTrack(s), 1, c.resumeFadeMs, start);
      }
      break;
    }
    case 'setScreen': {
      if (event.screen === s.screen) break;
      const wasDying = s.dying, fromMarble = s.screen === 'marble';
      s.screen = event.screen; s.paused = false; s.dying = false;
      s.menuAtMs = event.screen === 'menu' && wasDying ? time + c.resultsMusicDelayMs : null;
      const incoming = desiredTrack(s);
      // Death's existing fade is preserved while Results waits for its music.
      if (!wasDying) for (const t of TRACKS) if (t !== incoming) fade(s, t, 0, c.crossfadeMs);
      fade(s, incoming, eligible(s) ? 1 : 0, c.crossfadeMs, s.menuAtMs ?? time,
        !(fromMarble && incoming === 'menu')); // AUD-R16 a visit to the machine only interrupts the menu music
      break;
    }
    case 'pause':
      if (s.screen === 'game' && !s.paused) { s.paused = true; fade(s, 'gameplay', 0, c.pauseFadeMs); }
      break;
    case 'resume':
      if (s.paused) { s.paused = false; if (eligible(s)) fade(s, desiredTrack(s), 1, c.resumeFadeMs); }
      break;
    case 'hidden':
      if (!s.hidden) { s.hidden = true; for (const t of TRACKS) fade(s, t, 0, c.hiddenFadeMs); }
      break;
    case 'visible':
      if (s.hidden) {
        s.hidden = false;
        if (eligible(s)) fade(s, desiredTrack(s), 1, c.resumeFadeMs, Math.max(time, s.menuAtMs ?? time));
      }
      break;
    case 'died':
      if (s.screen === 'game' && !s.dying) { s.dying = true; fade(s, 'gameplay', 0, c.deathFadeMs); }
      break;
    case 'duck': {
      if (!c.duckCues.some(cue => cue === event.cue)) break;
      const current = duckAt(s);
      const attacking = s.duck && time < s.duck.attack.startMs + s.duck.attack.durMs;
      const attack = attacking ? s.duck!.attack : { from: current, to: c.duckLevel, startMs: time,
        durMs: current === c.duckLevel ? 0 : c.duckAttackMs };
      s.duck = { attack, releaseMs: Math.max(s.duck?.releaseMs ?? time, time + c.duckHoldMs, attack.startMs + attack.durMs + c.duckHoldMs) };
      break;
    }
  }
  return s;
}

// AUD-R14 track ramps are pre-duck gains; the independent duck bus multiplies both tracks.
export function mixOutput(s: MixState) {
  const base = s.music ** 2, duck = duckAt(s), track = desiredTrack(s);
  const ramps: Ramp[] = TRACKS.flatMap(bus => {
    const e = s.tracks[bus].fade;
    return s.nowMs < e.startMs + e.durMs ? [{ bus, from: e.from * base, to: e.to * base, startMs: e.startMs, durMs: e.durMs }] : [];
  });
  if (s.duck) {
    const a = s.duck.attack;
    if (s.nowMs < a.startMs + a.durMs) ramps.push({ bus: 'duck', ...a });
    if (s.nowMs < s.duck.releaseMs + s.config.duckReleaseMs)
      ramps.push({ bus: 'duck', from: s.config.duckLevel, to: 1, startMs: s.duck.releaseMs, durMs: s.config.duckReleaseMs });
  }
  const outputTrack = (t: Track) => ({ gain: valueAt(s.tracks[t].fade, s.nowMs) * base * duck,
    playing: s.music > 0 && playingAt(s.tracks[t], s.nowMs), positionMs: s.tracks[t].positionMs, starts: s.tracks[t].starts });
  const tracks = { menu: outputTrack('menu'), gameplay: outputTrack('gameplay'), marble: outputTrack('marble') };
  return { track: track as Track | null, playing: TRACKS.some(t => tracks[t].playing),
    musicGain: tracks[track].gain, sfxGain: s.sfx ** 2, duckFactor: duck, ramps, tracks };
}

// AUD-R11 always admit the newest trigger, stealing the oldest voice in the limiting pool.
export function canStart(sample: string, liveVoices: readonly LiveVoice[], config: AudioBalance): { start: boolean; steal?: string } {
  const same = liveVoices.filter(v => v.sample === sample);
  const pool = same.length >= config.maxVoicesPerSample ? same : liveVoices.length >= config.maxVoices ? liveVoices : [];
  const oldest = pool.reduce<LiveVoice | undefined>((a, b) => !a || b.startedAtMs < a.startedAtMs ? b : a, undefined);
  return oldest ? { start: true, steal: oldest.id } : { start: true };
}
