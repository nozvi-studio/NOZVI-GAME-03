import balance from '../../../config/balance.json';
import type { AudioBalance } from '../config/gameBalance';
import { canStart, createMixState, mixOutput, reduceMix, TRACKS, type LiveVoice, type MixEvent, type MusicScreen, type Ramp, type Track } from './mixModel';
import { audioContext, startSynthVoice, SFX_TONES, type SfxName } from './synthVoice';

/** `blocked`: a browser that allows sound only after a touch; `none`: no Web Audio at all. */
export type SoundState = 'on' | 'blocked' | 'none';
/** A context that may start does so well within this time. */
const START_WAIT_MS = 400;
const START_POLL_MS = 40;

export interface AudioEngine {
  unlock(): void;
  /** AUD-R4 ONB-R5 opens the engine before any touch where the platform allows it, as the Android app does. */
  openFreely(): Promise<SoundState>;
  /** `fallback` plays instead when the cue has no tones and no decoded file (SKV-R11). `gainDb`: AUD-R17 quieter than the file. */
  play(name: SfxName, variant?: string, fallback?: SfxName, gainDb?: number): void;
  /** SKV-R15 fades out every playing voice of one cue. */
  stop(name: SfxName): void;
  /** Events use the performance.now() clock, in milliseconds. */
  dispatch(event: MixEvent): void;
  /** AUD-R12 apply saved slider values on the engine clock. */
  setVolumes(music: number, sfx: number): void;
  /** `delayMs`: AUD-R8 silence before the music of this screen begins. */
  setScreen(screen: MusicScreen, delayMs?: number): void;
  pause(): void;
  resume(): void;
  hidden(): void;
  visible(): void;
  died(): void;
  /** What the engine is doing right now. */
  status(): AudioStatus;
}
export interface AudioStatus { track: Track | null; playing: boolean; musicGain: number; sfxGain: number; voices: number }
/** `t` is on the engine clock. */
export type AudioObserver = (type: string, detail: unknown, t: number) => void;
let observer: AudioObserver | null = null;
/** DBG-R3 one optional listener for what the engine loads and plays; production sets none. */
export function observeAudio(next: AudioObserver | null): void { observer = next; }
interface Music { element: HTMLAudioElement; source: MediaElementAudioSourceNode; gain: GainNode; starts: number; pending: boolean; blocked: boolean; pauseAt: number | null }
interface Graph { context: AudioContext; musicBus: GainNode; sfxBus: GainNode; master: DynamicsCompressorNode; masterGain: GainNode; tracks: Record<Track, Music> }
interface Voice extends LiveVoice { cue: SfxName; gain: GainNode; sources: AudioScheduledSourceNode[] }
const assetUrl = (path: string) => `${import.meta.env?.BASE_URL ?? '/'}${path}`;
let singleton: AudioEngine | undefined;
let reset = () => {};

// AUD-R2 AUD-R4 one engine owns the shared synth context, streaming music and decoded SFX cache.
export function getAudioEngine(config: AudioBalance = balance.audio as AudioBalance): AudioEngine {
  if (singleton) return singleton;
  let state = createMixState(config, performance.now()), anchor = performance.now();
  let graph: Graph | null = null, graphFailed = false, unlocked = false, loading = false, disposed = false, serial = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const voices = new Map<string, Voice>(), buffers = new Map<string, AudioBuffer>();
  const failed = new Set<string>();
  const now = () => state.nowMs + performance.now() - anchor;
  const output = () => mixOutput(reduceMix(state, { type: 'tick', nowMs: now() }));
  const log = (type: string, detail: unknown) => { if (observer && !disposed) observer(type, detail, now()); };

  function ensureGraph(): Graph | null {
    if (graph) return graph;
    if (graphFailed) return null; // AUD-R2 build once; a partial Web Audio keeps the legacy route
    const context = audioContext();
    if (!context) return null;
    try {
      const master = context.createDynamicsCompressor(), musicBus = context.createGain(), sfxBus = context.createGain();
      master.threshold.value = config.limiter.thresholdDb; master.ratio.value = config.limiter.ratio;
      master.knee.value = config.limiter.knee; master.attack.value = config.limiter.attackSec;
      const masterGain = context.createGain(); masterGain.gain.value = config.masterGain;
      musicBus.gain.value = 1; sfxBus.gain.value = state.sfx ** 2;
      musicBus.connect(master); sfxBus.connect(master); master.connect(masterGain); masterGain.connect(context.destination);
      const track = (name: Track): Music => {
        const element = new Audio(); element.preload = 'metadata'; element.src = assetUrl(config.music[name]); element.loop = true;
        const source = context.createMediaElementSource(element), gain = context.createGain();
        gain.gain.value = 0; source.connect(gain); gain.connect(musicBus);
        return { element, source, gain, starts: 0, pending: false, blocked: false, pauseAt: null };
      };
      graph = { context, musicBus, sfxBus, master, masterGain, tracks: { menu: track('menu'), gameplay: track('gameplay'), marble: track('marble') } };
      return graph;
    } catch (error) { graphFailed = true; log('unavailable', String(error)); return null; }
  }

  // AUD-R3 AUD-R14 hold ongoing automation before replacing it; track fades and ducking remain independent.
  function automate(param: AudioParam, value: number, ramps: Ramp[], time: number): void {
    const a = graph!.context.currentTime;
    if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(a);
    else { param.cancelScheduledValues(a); param.setValueAtTime(param.value, a); }
    const active = ramps.some(r => r.startMs <= time && time < r.startMs + r.durMs);
    if (!active) param.setTargetAtTime(value, a, config.voiceStealFadeMs / 1000);
    for (const r of ramps) {
      const start = a + Math.max(0, r.startMs - time) / 1000, end = a + (r.startMs + r.durMs - time) / 1000;
      if (end <= a) continue;
      if (r.startMs > time) param.setValueAtTime(r.from, start);
      param.linearRampToValueAtTime(r.to, end);
    }
  }

  function sync(): void {
    if (disposed) return;
    state = reduceMix(state, { type: 'tick', nowMs: now() }); anchor = performance.now();
    if (timer !== undefined) { clearTimeout(timer); timer = undefined; }
    const g = graph; if (!unlocked || !g) return;
    const o = mixOutput(state), dry = mixOutput({ ...state, duck: null });
    automate(g.musicBus.gain, o.duckFactor, o.ramps.filter(r => r.bus === 'duck'), state.nowMs);
    automate(g.sfxBus.gain, o.sfxGain, [], state.nowMs);
    for (const name of TRACKS) {
      const music = g.tracks[name], target = o.tracks[name];
      const ramps = o.ramps.filter(r => r.bus === name);
      // AUD-R3 the model mutes immediately; let the physical gain reach zero before pausing the stream.
      if (target.playing) music.pauseAt = null;
      else if (state.music === 0 && !music.element.paused && music.pauseAt === null)
        music.pauseAt = state.nowMs + config.voiceStealFadeMs;
      if (music.pauseAt !== null && music.pauseAt > state.nowMs)
        ramps.push({ bus: name, from: 0, to: 0, startMs: state.nowMs, durMs: music.pauseAt - state.nowMs });
      automate(music.gain.gain, dry.tracks[name].gain, ramps, state.nowMs);
      if (state.hidden || !target.playing) {
        if (music.pauseAt !== null && music.pauseAt > state.nowMs) continue;
        if (!music.element.paused) music.element.pause();
        music.pauseAt = null; continue;
      }
      music.element.preload = 'auto';
      if (music.starts !== target.starts) { music.element.currentTime = 0; music.starts = target.starts; }
      if (music.element.paused && !music.pending) {
        music.pending = true;
        try {
          void music.element.play().then(() => {
            music.blocked = false;
            if (disposed || state.hidden || !output().tracks[name].playing) music.element.pause();
          }).catch(error => { music.blocked = true; log('music-blocked', String(error)); }).finally(() => { music.pending = false; });
        } catch (error) { music.pending = false; music.blocked = true; log('music-blocked', String(error)); }
      }
    }
    // AUD-R4 schedule model boundaries so delayed starts and end-of-fade pauses do not need frame ticks.
    const boundaries = [...o.ramps.flatMap(r => [r.startMs, r.startMs + r.durMs]),
      ...TRACKS.map(t => g.tracks[t].pauseAt ?? state.nowMs)].filter(t => t > state.nowMs);
    if (boundaries.length) timer = setTimeout(sync, Math.min(...boundaries) - state.nowMs);
  }

  function removeVoice(voice: Voice): void {
    voices.delete(voice.id);
    for (const source of voice.sources) source.disconnect();
    voice.gain.disconnect();
  }
  // AUD-R11 the model chooses the oldest voice; its gain fades before its sources stop.
  function stopVoice(voice: Voice): void {
    const a = graph!.context.currentTime, end = a + config.voiceStealFadeMs / 1000;
    const p = voice.gain.gain;
    p.cancelScheduledValues(a); p.setValueAtTime(p.value, a); p.linearRampToValueAtTime(0, end);
    for (const source of voice.sources) source.stop(end);
    voices.delete(voice.id);
    log('steal', voice.sample);
  }
  function dispatch(event: MixEvent): void {
    state = reduceMix(state, { type: 'tick', nowMs: now() });
    state = reduceMix(state, event); anchor = performance.now(); log(event.type, event);
    // AUD-R7 backgrounding cannot depend on timers: pause streams now, preserving positions.
    if (event.type === 'hidden' && graph) {
      for (const music of Object.values(graph.tracks)) { music.element.pause(); music.pauseAt = null; }
      for (const voice of voices.values()) stopVoice(voice);
      void graph.context.suspend().catch(() => {});
    }
    // D4-P1-R6 / AUD-R7 resume a suspended or iOS-interrupted context on return, also on the legacy no-graph route.
    if (event.type === 'visible' && unlocked) audioContext();
    sync();
  }
  function preload(): void {
    if (loading || !graph) return;
    loading = true;
    for (const path of new Set([...Object.values(config.samples), ...Object.values(config.cueSamples)])) {
      void (async () => {
        try {
          const response = await fetch(assetUrl(path));
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          const buffer = await graph!.context.decodeAudioData(await response.arrayBuffer());
          if (!disposed) { buffers.set(path, buffer); log('sample-loaded', path); }
        } catch (error) {
          if (disposed || failed.has(path)) return;
          failed.add(path); log('sample-failed', { path, error: String(error) });
        }
      })();
    }
  }
  const engine: AudioEngine = {
    // AUD-R2 AUD-R4 only the first gesture creates the graph and primes ALL iOS media elements.
    unlock() {
      if (unlocked && (!graph || !TRACKS.some(t => graph!.tracks[t].blocked))) return;
      const first = !unlocked, g = ensureGraph(); unlocked = true;
      if (!g) return;
      if (first) for (const name of TRACKS) {
        const element = g.tracks[name].element;
        try { void element.play().catch(() => {}); } catch { /* Priming is best effort. */ }
        element.pause();
      }
      else audioContext();
      preload();
      if (first) dispatch({ type: 'unlocked', atMs: now() }); else sync();
    },
    async openFreely() {
      if (unlocked) return 'on';
      const context = audioContext(); // asks it to run
      if (!context) return 'none';
      for (let ms = 0; context.state !== 'running' && ms < START_WAIT_MS; ms += START_POLL_MS) {
        await new Promise(r => setTimeout(r, START_POLL_MS));
      }
      if (context.state !== 'running') return 'blocked';
      if (!disposed) engine.unlock();
      return 'on';
    },
    dispatch,
    status() {
      const o = output();
      const playing = unlocked && !!graph && TRACKS.some(t => o.tracks[t].playing && !graph!.tracks[t].element.paused);
      return { track: o.track, playing, musicGain: o.musicGain, sfxGain: o.sfxGain, voices: voices.size };
    },
    setVolumes(music, sfx) { dispatch({ type: 'setVolumes', music, sfx, atMs: now() }); },
    // AUD-R5..R8 callers send lifecycle intent; the engine owns timestamps and configured fades.
    setScreen(screen, delayMs) { dispatch({ type: 'setScreen', screen, delayMs, atMs: now() }); },
    pause() { dispatch({ type: 'pause', atMs: now() }); },
    resume() { dispatch({ type: 'resume', atMs: now() }); },
    hidden() { dispatch({ type: 'hidden', atMs: now() }); },
    visible() { dispatch({ type: 'visible', atMs: now() }); },
    died() { dispatch({ type: 'died', atMs: now() }); },
    stop(name) { for (const v of [...voices.values()]) if (v.cue === name) stopVoice(v); },
    play(name, variant, fallback, gainDb = 0) {
      if (!unlocked || state.hidden || state.sfx === 0) return;
      // META3-R52 a data-only sound file: `cueSamples["<cue>:<variant>"]`, else `cueSamples["<cue>"]`; a toneless cue without one is silent.
      const file = (variant === undefined ? undefined : config.cueSamples[`${name}:${variant}`]) ?? config.cueSamples[name];
      if (SFX_TONES[name].length === 0 && !(graph && file && buffers.has(file))) { // SKV-R11 undeclared, still loading or failed
        if (fallback) engine.play(fallback, undefined, undefined, gainDb);
        return;
      }
      audioContext(); // D4-P1-R6 resume an 'interrupted' (iOS call / Siri) or auto-suspended context on each cue
      const g = graph;
      if (!g) { // AUD-R2 no bus graph (partial Web Audio): legacy synth tone straight to the destination
        const a = audioContext();
        if (a) try { startSynthVoice(name, a, a.destination, () => {}); } catch { /* audio unavailable */ }
        return;
      }
      // AUD-R10 ordinary cues leave music automation untouched.
      if (name in config.duckCues) dispatch({ type: 'duck', cue: name, atMs: now() });
      const sample = file ?? (config.samples as Partial<Record<SfxName, string>>)[name] ?? name;
      if (name === 'skinVoice') engine.stop(name); // SKV-R7 one animal at a time
      const admission = canStart(sample, [...voices.values()], config);
      if (admission.steal) stopVoice(voices.get(admission.steal)!);
      const gain = g.context.createGain(); gain.connect(g.sfxBus);
      const vary = config.cueVary[name]; // AUD-R17 many repeats in a row must not sound like one machine
      gain.gain.value = 10 ** ((gainDb - (vary ? Math.random() * vary.dropDb : 0)) / 20);
      const voice: Voice = { id: String(++serial), cue: name, sample, startedAtMs: now(), gain, sources: [] };
      const buffer = buffers.get(sample);
      try {
        if (buffer) {
          const source = g.context.createBufferSource(); source.buffer = buffer; source.connect(gain);
          if (vary) source.playbackRate.value = 2 ** ((Math.random() * 2 - 1) * vary.semitones / 12);
          voice.sources = [source]; source.onended = () => removeVoice(voice); source.start();
        } else voice.sources = startSynthVoice(name, g.context, gain, () => removeVoice(voice));
        voices.set(voice.id, voice); log(buffer ? 'sample' : 'synth', name);
      } catch (error) { removeVoice(voice); log('voice-failed', String(error)); }
    },
  };
  reset = () => {
    disposed = true; if (timer !== undefined) clearTimeout(timer);
    for (const voice of voices.values()) { for (const source of voice.sources) source.stop(); removeVoice(voice); }
    if (graph) {
      for (const music of Object.values(graph.tracks)) { music.element.pause(); music.source.disconnect(); music.gain.disconnect(); }
      graph.musicBus.disconnect(); graph.sfxBus.disconnect(); graph.master.disconnect(); graph.masterGain.disconnect();
    }
  };
  singleton = engine;
  return engine;
}

export function __resetAudioEngineForTests(): void { reset(); reset = () => {}; singleton = undefined; }
