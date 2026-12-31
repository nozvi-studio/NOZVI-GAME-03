// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadBalance } from '../../support/balance';
import { parseGameBalance } from '../../../src/game/config/gameBalance';
import { getAudioEngine as realEngine, observeAudio } from '../../../src/game/audio/engine';
import { roundAudio } from '../../support/mix';
import { __resetAudioForTests, createSynth, installAudioUnlock } from '../../../src/game/audio/synth';

class Param {
  value = 1;
  setValueAtTime = vi.fn((value: number, _time: number) => { this.value = value; });
  setTargetAtTime = vi.fn((value: number, _time: number, _constant: number) => { this.value = value; });
  linearRampToValueAtTime = vi.fn((value: number, _time: number) => { this.value = value; });
  exponentialRampToValueAtTime = vi.fn();
  cancelAndHoldAtTime = vi.fn();
  cancelScheduledValues = vi.fn();
}
class Node {
  connections: Node[] = [];
  connect = vi.fn((node: Node) => { this.connections.push(node); return node; });
  disconnect = vi.fn();
}
class Gain extends Node { gain = new Param(); }
class Source extends Node {
  buffer: unknown;
  onended: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  playbackRate = new Param();
}
class Media {
  static all: Media[] = [];
  src = ''; loop = false; preload = ''; currentTime = 0; paused = true;
  play = vi.fn(async () => { this.paused = false; });
  pause = vi.fn(() => { this.paused = true; });
  constructor() { Media.all.push(this); }
}
class Context {
  static all: Context[] = [];
  state = 'running';
  get currentTime() { return performance.now() / 1000; }
  destination = new Node();
  gains: Gain[] = [];
  sources: Source[] = [];
  media: { element: Media; node: Node }[] = [];
  limiter = Object.assign(new Node(), { threshold: new Param(), ratio: new Param(), knee: new Param(), attack: new Param() });
  suspend = vi.fn(async () => { this.state = 'suspended'; });
  resume = vi.fn(async () => { this.state = 'running'; });
  createGain = vi.fn(() => { const gain = new Gain(); this.gains.push(gain); return gain; });
  createDynamicsCompressor = vi.fn(() => this.limiter);
  createBufferSource = vi.fn(() => { const source = new Source(); this.sources.push(source); return source; });
  createMediaElementSource = vi.fn((element: Media) => {
    const node = new Node(); this.media.push({ element, node }); return node;
  });
  createOscillator = vi.fn(() => Object.assign(new Source(), { type: 'sine', frequency: new Param() }));
  decodeAudioData = vi.fn(async (_data: ArrayBuffer) => ({ duration: 1 }));
  constructor() { Context.all.push(this); }
}
interface DebugAudio {
  track: string | null; playing: boolean; musicGain: number; sfxGain: number; voices: number;
  events: { t: number; type: string; detail: unknown }[];
}
/** DBG-R3 the engine seen through its two seams: status() and the observer. */
let events: DebugAudio['events'] = [];
function watch(): void {
  events = [];
  observeAudio((type, detail, t) => {
    events.push({ t, type, detail });
    if (events.length > 50) events.shift();
  });
}
const debug = (): DebugAudio => ({ ...getAudioEngine().status(), events });
const context = () => Context.all[0]!;
const music = (track: 'menu' | 'gameplay' | 'marble') => Media.all.find(m => m.src.endsWith(`/${track}.m4a`))!;
const trackGain = (track: 'menu' | 'gameplay') => context().media.find(m => m.element === music(track))!.node.connections[0] as Gain;
const flush = () => vi.advanceTimersByTimeAsync(0);
/** Music changes at once here, unless a test sets the times (AUD-R20: musicRoom.test.ts). */
const config = () => structuredClone({ ...roundAudio(loadBalance().audio), musicOutMs: 0, musicInMs: 0 });
/** With a config: a new engine on a menu screen. */
const getAudioEngine = (c?: ReturnType<typeof config>) => {
  const engine = c ? realEngine(c) : realEngine();
  if (c) engine.setScreen('menu');
  return engine;
};
const sfxFiles = () => new Set([...Object.values(config().samples), ...Object.values(config().cueSamples)]).size; // each file once

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal('Audio', Media);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) })));
  vi.stubEnv('BASE_URL', '/game/');
  Context.all = []; Media.all = [];
  __resetAudioForTests();
  watch();
});
afterEach(() => {
  __resetAudioForTests();
  observeAudio(null);
  vi.clearAllTimers(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs();
});

describe('AUD-R4 ONB-R5 sound without a touch', () => {
  it('AUD-R4 where the platform allows it (the app) the engine opens, loads its files and plays before any touch', async () => {
    const engine = getAudioEngine(config());
    await expect(engine.openFreely()).resolves.toBe('on');
    await flush();
    expect(fetch).toHaveBeenCalled();
    engine.play('eat');
    expect(debug()).toMatchObject({ playing: true, voices: 1 });
    await expect(engine.openFreely()).resolves.toBe('on');
    expect(Context.all).toHaveLength(1);
  });
  it('AUD-R4 a browser that waits for a touch says so, stays silent and loads nothing; the touch opens it as always', async () => {
    vi.stubGlobal('AudioContext', class extends Context { override state = 'suspended'; override resume = vi.fn(() => new Promise<void>(() => {})); });
    const engine = getAudioEngine(config()), answer = engine.openFreely();
    await vi.advanceTimersByTimeAsync(1000);
    await expect(answer).resolves.toBe('blocked');
    engine.play('eat');
    expect(fetch).not.toHaveBeenCalled();
    expect(debug().voices).toBe(0);
    context().state = 'running';
    engine.unlock();
    await flush();
    expect(debug().playing).toBe(true);
  });
  it('AUD-R4 a context that needs a moment to start still counts as allowed', async () => {
    vi.stubGlobal('AudioContext', class extends Context { override state = 'suspended'; override resume = vi.fn(async () => { await new Promise(r => setTimeout(r, 120)); this.state = 'running'; }); });
    const answer = getAudioEngine(config()).openFreely();
    await vi.advanceTimersByTimeAsync(400);
    await expect(answer).resolves.toBe('on');
  });
  it('AUD-R2 without Web Audio there is nothing to wait for', async () => {
    vi.stubGlobal('AudioContext', undefined);
    await expect(getAudioEngine(config()).openFreely()).resolves.toBe('none');
  });
});

describe('AUD-R14 Web Audio adapter', () => {
  it('AUD-R2 AUD-R4 keeps pre-gesture intent free of context and media side effects', async () => {
    const engine = getAudioEngine(config());
    engine.setVolumes(0.4, 0.7); engine.setScreen('game');
    engine.dispatch({ type: 'pause', atMs: 0 });
    engine.play('eat'); engine.hidden(); engine.visible();
    expect(Context.all).toHaveLength(0);
    expect(Media.all).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
    expect(debug()).toMatchObject({ track: 'gameplay', playing: false });
    expect(debug()!.sfxGain).toBeCloseTo(0.49);
    await vi.advanceTimersByTimeAsync(600);
    engine.unlock();
    expect(Context.all).toHaveLength(1);
    expect(Media.all).toHaveLength(3);
    expect(Media.all.every(m => m.paused && m.preload === 'metadata')).toBe(true);
  });

  it('AUD-R4 primes both streams synchronously in the gesture and loads only wanted music', async () => {
    const engine = getAudioEngine(config()); engine.setVolumes(0, 1); engine.unlock();
    for (const m of Media.all) {
      expect(m.play).toHaveBeenCalledTimes(1);
      expect(m.pause).toHaveBeenCalledTimes(1);
      expect(m.play.mock.invocationCallOrder[0]).toBeLessThan(m.pause.mock.invocationCallOrder[0]!);
      expect(m.paused).toBe(true);
      expect(m.preload).toBe('metadata');
    }
    await flush();
    engine.setVolumes(1, 1);
    expect(music('menu').preload).toBe('auto');
    expect(music('gameplay').preload).toBe('metadata');
    engine.setScreen('game');
    expect(music('gameplay').preload).toBe('auto');
  });

  it('AUD-R4 ignores priming rejections and can start both tracks later', async () => {
    vi.stubGlobal('Audio', class extends Media {
      constructor() { super(); this.play.mockRejectedValueOnce(new Error('prime rejected')); }
    });
    const engine = getAudioEngine(config()); engine.setVolumes(0, 1); engine.unlock();
    await flush();
    expect(Media.all.every(m => m.paused)).toBe(true);
    engine.setVolumes(1, 1); await flush();
    expect(music('menu').paused).toBe(false);
    engine.setScreen('game'); await flush();
    expect(music('gameplay').paused).toBe(false);
  });

  it('AUD-R7 hides synchronously without resetting positions and resumes with a fade', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    engine.setScreen('game'); await flush();
    music('menu').currentTime = 3; music('gameplay').currentTime = 8;
    engine.hidden();
    expect(Media.all.every(m => m.paused)).toBe(true);
    expect(context().suspend).toHaveBeenCalledTimes(1);
    expect(music('menu').currentTime).toBe(3);
    expect(music('gameplay').currentTime).toBe(8);
    await vi.advanceTimersByTimeAsync(1000);
    engine.visible(); await flush();
    expect(context().resume).toHaveBeenCalledTimes(1);
    expect(music('gameplay').paused).toBe(false);
    expect(music('gameplay').currentTime).toBe(8);
    expect(trackGain('gameplay').gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0.42250000000000004, 1.3);
  });

  it('AUD-R10 ordinary cues and repeated unlocks leave music automation alone', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    const gain = trackGain('menu').gain;
    gain.cancelAndHoldAtTime.mockClear(); context().resume.mockClear();
    engine.play('eat'); engine.unlock(); engine.unlock();
    expect(gain.cancelAndHoldAtTime).not.toHaveBeenCalled();
    expect(context().resume).not.toHaveBeenCalled();
    expect(debug()!.events.filter(e => e.type === 'duck')).toHaveLength(0);
    engine.play('checkpoint');
    expect(debug()!.events.filter(e => e.type === 'duck')).toHaveLength(1);
  });

  it('AUD-R2 AUD-R11 routes ten rapid cues through configured hard-knee limiting and master headroom', async () => {
    const c = config();
    const engine = getAudioEngine(c); engine.unlock(); await flush();
    for (let i = 0; i < 10; i++) engine.play('eat');
    const ctx = context();
    expect(ctx.limiter.knee.value).toBe(0);
    expect(ctx.limiter.attack.value).toBe(0.001);
    expect(ctx.limiter.threshold.value).toBe(c.limiter.thresholdDb);
    expect(ctx.limiter.ratio.value).toBe(c.limiter.ratio);
    const master = ctx.limiter.connections[0] as Gain;
    expect(master.gain.value).toBe(0.9);
    expect(master.connections).toEqual([ctx.destination]);
    expect(ctx.sources).toHaveLength(10);
  });

  it('AUD-R2 applies custom limiter knee, attack and master gain from balance', () => {
    const c = config();
    Object.assign(c.limiter, { knee: 4, attackSec: 0.005 }); c.masterGain = 0.7;
    getAudioEngine(c).unlock();
    expect(context().limiter.knee.value).toBe(4);
    expect(context().limiter.attack.value).toBe(0.005);
    expect((context().limiter.connections[0] as Gain).gain.value).toBe(0.7);
  });

  it.each([
    ['thresholdDb', 1], ['thresholdDb', -101], ['thresholdDb', NaN],
    ['ratio', 0], ['ratio', 21], ['ratio', Infinity],
  ] as const)('AUD-R2 rejects invalid limiter %s=%s at config load', (key, value) => {
    const balance = structuredClone(loadBalance());
    Object.assign(balance.audio, { limiter: { thresholdDb: -6, ratio: 12, [key]: value } });
    expect(() => parseGameBalance(balance)).toThrow(`audio.limiter.${key}`);
  });

  it('AUD-R2 D4-P1-R6 a cue resumes an interrupted context while the page stays visible', () => {
    getAudioEngine(config()).unlock();
    const ctx = context();
    ctx.state = 'interrupted'; ctx.resume.mockClear();
    createSynth().play('eat');
    expect(ctx.resume).toHaveBeenCalledTimes(1);
  });

  it('AUD-R2 builds the bus graph once; without a limiter cues use the legacy destination route', () => {
    vi.stubGlobal('AudioContext', class extends Context { createDynamicsCompressor = vi.fn(() => { throw new Error('no compressor'); }); });
    getAudioEngine(config()).unlock();
    createSynth().play('eat');
    createSynth().play('eat');
    const ctx = context();
    expect(ctx.createDynamicsCompressor).toHaveBeenCalledTimes(1);
    expect(ctx.createOscillator).toHaveBeenCalled();
  });

  it('AUD-R2 shares the synth context and routes both buses through the limiter', () => {
    const engine = getAudioEngine(config());
    engine.unlock();
    createSynth().play('eat');
    expect(getAudioEngine()).toBe(engine);
    expect(Context.all).toHaveLength(1);
    const ctx = context();
    expect((ctx.limiter.connections[0] as Gain).connections).toEqual([ctx.destination]);
    expect(ctx.limiter.threshold.value).toBe(-6);
    expect(ctx.limiter.ratio.value).toBe(12);
    const buses = ctx.gains.filter(g => g.connections.includes(ctx.limiter));
    expect(buses).toHaveLength(2);
    for (const { node } of ctx.media) expect(node.connections[0]!.connections[0]).toBe(buses[0]);
    const oscillator = ctx.createOscillator.mock.results[0]!.value;
    const envelope = oscillator.connections[0]!;
    expect(envelope.connections[0]!.connections).toEqual([buses[1]]);
    expect(ctx.gains.filter(g => g.connections.includes(ctx.destination))).toHaveLength(1);
  });

  it('AUD-R1 AUD-R4 resolves public-root paths and decodes only SFX once after a gesture', async () => {
    const engine = getAudioEngine(config());
    engine.play('eat');
    expect(fetch).not.toHaveBeenCalled();
    expect(Context.all).toHaveLength(0);
    const dispose = installAudioUnlock(window, document);
    window.dispatchEvent(new Event('pointerdown'));
    window.dispatchEvent(new Event('keydown'));
    await flush();
    expect(fetch).toHaveBeenCalledTimes(sfxFiles());
    expect(fetch).toHaveBeenCalledWith('/game/audio/sfx/eat.wav');
    expect(context().decodeAudioData).toHaveBeenCalledTimes(sfxFiles());
    expect(Media.all.map(m => m.src)).toEqual(['/game/audio/music/menu.m4a', '/game/audio/music/gameplay.m4a', '/game/audio/music/marble.m4a']);
    expect(Media.all.every(m => m.loop)).toBe(true);
    expect(music('menu').preload).toBe('auto');
    expect(music('gameplay').preload).toBe('metadata');
    engine.play('eat'); engine.play('eat');
    expect(context().createBufferSource).toHaveBeenCalledTimes(2);
    expect(context().sources[0]!.buffer).toEqual({ duration: 1 });
    const sampleGain = context().sources[0]!.connections[0]!;
    const sfxBus = sampleGain.connections[0]!;
    expect(sfxBus.connections).toEqual([context().limiter]);
    expect(context().createOscillator).not.toHaveBeenCalled();
    dispose();
  });

  it('AUD-R4 keeps the synth fallback while sample loading is pending', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    const engine = getAudioEngine(config()); engine.unlock(); engine.play('eat');
    expect(context().createOscillator).toHaveBeenCalledTimes(1);
    expect(context().createBufferSource).not.toHaveBeenCalled();
  });

  it.each(['fetch', 'decode'] as const)('AUD-R4 %s failure falls back and reports it once', async failure => {
    if (failure === 'fetch') vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })));
    const failures: string[] = []; // all of them: there are more sound files than the 50 events of the log
    observeAudio((type, detail) => { if (type === 'sample-failed') failures.push((detail as { path: string }).path); });
    const engine = getAudioEngine(config()); engine.unlock();
    if (failure === 'decode') context().decodeAudioData.mockRejectedValue(new Error('bad WAV'));
    await flush();
    engine.unlock(); engine.play('eat'); engine.play('eat');
    expect(context().createOscillator).toHaveBeenCalledTimes(2);
    expect(context().createBufferSource).not.toHaveBeenCalled();
    expect(failures.filter(path => path.includes('audio/sfx/eat.wav'))).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(sfxFiles());
  });

  it('AUD-R11 steals the oldest sample voice with a 10 ms ramp and admits the newest', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    for (let i = 0; i < 10; i++) engine.play('eat');
    const ctx = context(), first = ctx.sources[0]!;
    expect(ctx.sources).toHaveLength(10);
    expect(first.stop).toHaveBeenCalledWith(0.01);
    expect((first.connections[0] as Gain).gain.linearRampToValueAtTime).toHaveBeenCalledWith(0, 0.01);
    expect(ctx.sources[9]!.start).toHaveBeenCalledTimes(1);
    expect(ctx.sources[9]!.stop).not.toHaveBeenCalled();
    expect(debug()!.voices).toBe(3);
    ctx.sources[9]!.onended?.();
    expect(debug()!.voices).toBe(2);
    expect(ctx.sources[9]!.disconnect).toHaveBeenCalled();
  });

  it('AUD-R17 a cue can vary a little each time; the others stay as they are', async () => {
    const c = config(); c.cueVary = { marblePeg: { semitones: 12, dropDb: 20 } };
    const engine = getAudioEngine(c); engine.unlock(); await flush();
    const random = vi.spyOn(Math, 'random').mockReturnValue(1);
    engine.play('marblePeg');
    random.mockReturnValue(0);
    engine.play('marblePeg'); engine.play('eat');
    const [high, low, eat] = context().sources, gainOf = (s: Source) => (s.connections[0] as Gain).gain.value;
    expect([high!.playbackRate.value, low!.playbackRate.value, eat!.playbackRate.value]).toEqual([2, 0.5, 1]);
    expect(gainOf(high!)).toBeCloseTo(0.1); expect(gainOf(low!)).toBeCloseTo(1); expect(gainOf(eat!)).toBe(1);
  });

  it('AUD-R17 only a cue with a file can vary', () => {
    const b = structuredClone(loadBalance()) as { audio: { cueVary: Record<string, unknown> } };
    b.audio.cueVary = { marblePegs: { semitones: 1, dropDb: 1 } };
    expect(() => parseGameBalance(b)).toThrow(/cueVary\.marblePegs/);
  });

  it('AUD-R17 a caller can play a cue more quietly', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    createSynth().play('marbleStar', undefined, undefined, -20);
    expect((context().sources[0]!.connections[0] as Gain).gain.value).toBeCloseTo(0.1);
  });

  it('SKV-R15 stop fades out every voice of one cue and leaves the others', async () => {
    const c = config(); c.cueSamples = { skinShake: 'audio/sfx/a.wav' };
    const engine = getAudioEngine(c); engine.unlock(); await flush();
    engine.play('eat'); engine.play('skinShake');
    engine.stop('skinShake'); engine.stop('skinShake');
    const [eat, shake] = context().sources;
    expect(shake!.stop).toHaveBeenCalledWith(0.01);
    expect(eat!.stop).not.toHaveBeenCalled();
    expect(debug()!.voices).toBe(1);
  });

  describe('SKV skin voices', () => {
    const voiced = () => { const c = config(); c.cueSamples = { 'skinVoice:duck': 'audio/sfx/a.wav', 'skinVoice:capy': 'audio/sfx/b.wav' }; return c; };
    const last = () => debug()!.events.at(-1);

    it('SKV-R7 a new voice stops the current one, other cues keep playing', async () => {
      const engine = getAudioEngine(voiced()); engine.unlock(); await flush();
      engine.play('eat'); engine.play('skinVoice', 'duck'); engine.play('skinVoice', 'duck'); engine.play('skinVoice', 'capy');
      const [eat, a, b, c] = context().sources;
      expect(eat!.stop).not.toHaveBeenCalled();
      expect(a!.stop).toHaveBeenCalledWith(0.01);
      expect(b!.stop).toHaveBeenCalledWith(0.01);
      expect(c!.stop).not.toHaveBeenCalled();
      expect(debug()!.voices).toBe(2);
    });

    it('SKV-R11 an undeclared voice plays the fallback, or nothing without one', async () => {
      const engine = getAudioEngine(voiced()); engine.unlock(); await flush();
      engine.play('skinVoice', 'frog');
      expect(debug()!.voices).toBe(0);
      engine.play('skinVoice', 'frog', 'uiTap');
      expect(last()).toMatchObject({ type: 'sample', detail: 'uiTap' });
    });

    it('SKV-R11 a voice that is still loading plays the fallback and leaves no empty voice behind', () => {
      vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
      const engine = getAudioEngine(voiced()); engine.unlock();
      engine.play('skinVoice', 'duck');
      expect(debug()!.voices).toBe(0);
      engine.play('skinVoice', 'duck', 'uiTap');
      expect(last()).toMatchObject({ type: 'synth', detail: 'uiTap' });
    });

    it('SKV-R11 a loaded voice ignores the fallback', async () => {
      const engine = getAudioEngine(voiced()); engine.unlock(); await flush();
      engine.play('skinVoice', 'duck', 'uiTap');
      expect(context().sources).toHaveLength(1);
      expect(last()).toMatchObject({ type: 'sample', detail: 'skinVoice' });
    });
  });

  it('AUD-R11 applies the overall cap to synth fallback voices as well as samples', async () => {
    const c = config(); c.maxVoicesPerSample = 3; c.maxVoices = 3;
    const engine = getAudioEngine(c); engine.unlock(); await flush();
    engine.play('eat'); engine.play('golden'); engine.play('skillRain'); engine.play('tick'); // skillRain, nope, rot: still synth
    expect(context().sources[0]!.stop).toHaveBeenCalledWith(0.01);
    expect(debug()!.voices).toBe(3);
    const synth = context().createOscillator.mock.results[0]!.value;
    engine.play('nope');
    engine.play('rot');
    expect(synth.stop).toHaveBeenLastCalledWith(0.01);
    expect(debug()!.voices).toBe(3);
  });

  it('AUD-R3 squares live sliders with smooth automation and pauses zero-volume music', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    engine.dispatch({ type: 'setVolumes', music: 0.5, sfx: 0.5, atMs: 0 });
    expect(trackGain('menu').gain.setTargetAtTime).toHaveBeenLastCalledWith(0.25, 0, 0.01);
    const sfxBus = context().gains.find(g => g !== trackGain('menu').connections[0] && g.connections.includes(context().limiter))!;
    expect(sfxBus.gain.setTargetAtTime).toHaveBeenLastCalledWith(0.25, 0, 0.01);
    expect(debug()).toMatchObject({ musicGain: 0.25, sfxGain: 0.25, playing: true });
    engine.dispatch({ type: 'setVolumes', music: 0, sfx: 0, atMs: 0 });
    expect(trackGain('menu').gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 0.01);
    await vi.advanceTimersByTimeAsync(10);
    expect(music('menu').paused).toBe(true);
    expect(debug()).toMatchObject({ musicGain: 0, sfxGain: 0, playing: false });
    const before = context().createBufferSource.mock.calls.length;
    engine.play('eat');
    expect(context().createBufferSource).toHaveBeenCalledTimes(before);
  });

  it('AUD-R3 unmuting cancels a pending zero-volume pause', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    engine.dispatch({ type: 'setVolumes', music: 0, sfx: 1, atMs: 0 });
    await vi.advanceTimersByTimeAsync(5);
    engine.dispatch({ type: 'setVolumes', music: 1, sfx: 1, atMs: 5 });
    await vi.advanceTimersByTimeAsync(5);
    expect(music('menu').paused).toBe(false);
    await vi.advanceTimersByTimeAsync(295);
    expect(music('menu').paused).toBe(false);
    expect(debug()!.musicGain).toBe(1);
  });

  it('AUD-R5 AUD-R20 the outgoing element fades out and pauses, then the incoming one begins', async () => {
    const engine = getAudioEngine({ ...config(), musicOutMs: 600, musicInMs: 600 }); engine.unlock(); await vi.advanceTimersByTimeAsync(1000);
    engine.setVolumes(1, 1); engine.setScreen('game');
    await flush();
    expect(trackGain('menu').gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 1.6);
    expect(trackGain('gameplay').gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(1, 2.2);
    expect(music('menu').paused).toBe(false);
    expect(music('gameplay').paused).toBe(true);
    await vi.advanceTimersByTimeAsync(600);
    expect(music('menu').paused).toBe(true);
    expect(music('gameplay').paused).toBe(false);
    await vi.advanceTimersByTimeAsync(300);
    expect(debug()!.musicGain).toBeCloseTo(0.5);
    music('gameplay').currentTime = 7;
    engine.setScreen('game');
    expect(music('gameplay').currentTime).toBe(7);
    expect(music('gameplay').play).toHaveBeenCalledTimes(2);
  });

  it('AUD-R20 a new engine is silent until a screen asks for music', async () => {
    const engine = realEngine(config()); engine.unlock(); await flush();
    expect(engine.status()).toMatchObject({ track: null, playing: false, musicGain: 0 });
    engine.setScreen('menu'); await flush();
    expect(engine.status()).toMatchObject({ track: 'menu', playing: true });
  });

  it('AUD-R5 repeated menu entries keep the stream position and do not restart playback', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    music('menu').currentTime = 9;
    engine.setScreen('menu'); engine.setScreen('menu');
    expect(music('menu').currentTime).toBe(9);
    expect(music('menu').play).toHaveBeenCalledTimes(2);
  });

  it('AUD-R7 global visibility resumes menu music and respects a zero music volume', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    const doc = Object.assign(new EventTarget(), { visibilityState: 'hidden' });
    const dispose = installAudioUnlock(window, doc as never);
    try {
      doc.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(10);
      expect(music('menu').paused).toBe(true);
      doc.visibilityState = 'visible'; doc.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(300);
      expect(music('menu').paused).toBe(false);
      engine.setVolumes(0, 1);
      doc.visibilityState = 'hidden'; doc.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(10);
      doc.visibilityState = 'visible'; doc.dispatchEvent(new Event('visibilitychange'));
      await vi.advanceTimersByTimeAsync(300);
      expect(music('menu').paused).toBe(true);
    } finally { dispose(); }
  });

  it('AUD-R6 pauses after the model fade and resumes without resetting the element', async () => {
    const engine = getAudioEngine({ ...config(), pauseFadeMs: 200 }); engine.unlock(); await flush();
    engine.setScreen('game');
    await vi.advanceTimersByTimeAsync(600);
    music('gameplay').currentTime = 4;
    engine.pause();
    expect(trackGain('gameplay').gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 0.8);
    await vi.advanceTimersByTimeAsync(200);
    expect(music('gameplay').paused).toBe(true);
    engine.resume();
    await flush();
    expect(music('gameplay').currentTime).toBe(4);
    expect(music('gameplay').paused).toBe(false);
    expect(trackGain('gameplay').gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0.42250000000000004, 1.1);
  });

  it('AUD-R7 stops sample voices on hidden and does not resume a paused run', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    engine.dispatch({ type: 'setScreen', screen: 'game', atMs: 0 });
    await vi.advanceTimersByTimeAsync(600);
    engine.play('eat');
    engine.pause();
    engine.hidden();
    expect(context().sources[0]!.stop).toHaveBeenCalledWith(0.61);
    await vi.advanceTimersByTimeAsync(10);
    expect(music('gameplay').paused).toBe(true);
    engine.visible();
    expect(music('gameplay').paused).toBe(true);
    expect(debug()!.voices).toBe(0);
  });

  it('AUD-R8 respects death fade and delayed Results music without polling', async () => {
    const engine = getAudioEngine({ ...config(), musicInMs: 600 }); engine.unlock(); await flush();
    engine.dispatch({ type: 'setScreen', screen: 'game', atMs: 0 });
    await vi.advanceTimersByTimeAsync(600);
    engine.died();
    engine.setScreen('menu');
    await vi.advanceTimersByTimeAsync(250);
    expect(music('gameplay').paused).toBe(true);
    expect(music('menu').paused).toBe(true);
    await vi.advanceTimersByTimeAsync(650);
    expect(music('menu').paused).toBe(false);
    expect(trackGain('menu').gain.linearRampToValueAtTime.mock.lastCall?.[1]).toBe(2.1);
  });

  it('AUD-R10 schedules duck attack, hold and release on the shared music bus', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    engine.play('checkpoint');
    const bus = trackGain('menu').connections[0] as Gain;
    expect(bus.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.5, 0.05);
    expect(bus.gain.linearRampToValueAtTime).toHaveBeenCalledWith(1, 1.15);
    await vi.advanceTimersByTimeAsync(50);
    expect(debug()!.musicGain).toBeCloseTo(0.21125);
    engine.play('unlock');
    expect(bus.gain.linearRampToValueAtTime.mock.lastCall?.[1]).toBeCloseTo(1.2); // the second cue began 50 ms later
  });

  it.each(['checkpoint', 'unlock', 'marbleSkin', 'biome', 'marbleTotal'] as const)('AUD-R10 %s ducks through the shared synth play path', async cue => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    createSynth().play(cue);
    await vi.advanceTimersByTimeAsync(50);
    expect(debug()!.musicGain).toBeCloseTo(0.21125);
  });

  it('AUD-R10 changing config duckCues changes which played SfxNames duck music', async () => {
    const c = config(); c.duckCues = { marbleWin: { fromMs: 0, untilMs: 850 } };
    const engine = getAudioEngine(c); engine.unlock(); await flush();
    createSynth().play('checkpoint');
    await vi.advanceTimersByTimeAsync(50);
    expect(debug()!.musicGain).toBeCloseTo(0.4225);
    createSynth().play('marbleWin');
    await vi.advanceTimersByTimeAsync(50);
    expect(debug()!.musicGain).toBeCloseTo(0.21125);
  });

  it('AUD-R4 handles rejected media play promises and retries on the next gesture', async () => {
    const engine = getAudioEngine(config()); engine.setVolumes(0, 1); engine.unlock(); await flush();
    music('menu').play.mockRejectedValueOnce(new Error('gesture required'));
    engine.setVolumes(1, 1); await flush();
    expect(debug()!.playing).toBe(false);
    engine.unlock(); await flush();
    expect(music('menu').paused).toBe(false);
  });

  it('AUD-R14 exposes live diagnostics with only the last 50 timestamped events', async () => {
    const engine = getAudioEngine(config()); engine.unlock(); await flush();
    for (let i = 0; i < 60; i++) engine.play('eat');
    expect(debug()).toMatchObject({ track: 'menu', playing: true, voices: 3 });
    expect(debug()!.events).toHaveLength(50);
    expect(debug()!.events.every(e => typeof e.t === 'number' && typeof e.type === 'string' && e.detail !== undefined)).toBe(true);
  });

  it.each(['', '?debug=1'])('AUD-R14 DBG-R6 by itself the engine keeps diagnostics and failures private, query %s', async query => {
    observeAudio(null);
    window.history.replaceState({}, '', `/${query}`);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline'); }));
    getAudioEngine(config()).unlock(); await flush();
    expect('__audio' in window).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    window.history.replaceState({}, '', '/');
  });
});
