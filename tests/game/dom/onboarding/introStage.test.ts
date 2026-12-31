// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { drawIntro, drawMarsh } from '../../../../src/game/dom/onboarding/introDraw';
import { coverFit, createIntroStage, type IntroStageOpts } from '../../../../src/game/dom/onboarding/introStage';
import { flush } from '../../../support/fakeAssets';
import { FakeImage, fakeContext, fakeFrames } from './harness';

vi.mock('../../../../src/game/dom/onboarding/introDraw', () => ({ drawIntro: vi.fn(), drawMarsh: vi.fn() }));
vi.mock('../../../../src/game/dom/onboarding/introTime', () => ({
  INTRO_SIZE: { w: 360, h: 780 }, INTRO_S: 1, INTRO_EGG: { x: 180, y: 552, h: 300 },
  INTRO_CUES: [{ at: 0, sound: 'uiTap' }, { at: 0.1, sound: 'eggTap1', variant: 'a', gainDb: -4 }, { at: 0.9, sound: 'eggBoom' }],
}));

vi.mock('../../../../src/game/platform/reportLater', () => ({ reportLater: vi.fn() })); // it throws again later, for the crash log

const drawn = () => vi.mocked(drawIntro).mock.calls.map(c => c[2]);

beforeEach(() => {
  FakeImage.made = [];
  vi.mocked(drawIntro).mockClear();
  vi.mocked(drawMarsh).mockClear();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => fakeContext()) as never);
});
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ''; });

async function stage(patch: Partial<IntroStageOpts> = {}) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const frames = fakeFrames(), synth = { play: vi.fn() }, onDone = vi.fn();
  const s = createIntroStage({ host, synth, onDone, raf: frames.raf, caf: frames.caf, image: () => new FakeImage() as unknown as HTMLImageElement, ...patch });
  const run = (ms: number, frame = 16) => { for (let t = 0; t < ms; t += frame) frames.step(frame); };
  const load = async () => { FakeImage.loadAll(); await flush(); };
  return { host, frames, synth, onDone, s, run, load };
}
const tap = (host: HTMLElement) => host.querySelector<HTMLElement>('[data-qa="intro-stage"]')!.click();
const key = (name: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

describe('ONB-R5 the intro stage', () => {
  it('ONB-R5 loads every picture, draws t = 0 and plays each cue once, in order, then reports done once', async () => {
    const { host, synth, onDone, run, load, frames } = await stage();
    expect(host.querySelector('canvas[data-qa="intro-stage"]')).not.toBeNull();
    expect(FakeImage.made).toHaveLength(8);
    expect(frames.pending).toBe(0);
    await load();
    expect(drawn()).toEqual([0]);
    run(3000);
    expect(synth.play.mock.calls).toEqual([['uiTap', undefined, undefined, undefined], ['eggTap1', 'a', undefined, -4], ['eggBoom', undefined, undefined, undefined]]);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(drawn().at(-1)).toBe(1);
    expect(frames.pending).toBe(0);
    tap(host);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  const gate = (host: HTMLElement) => host.querySelector<HTMLElement>('[data-qa="intro-start"]');
  it.each([['on'], ['none']] as const)('ONB-R5 with the sound %s the story starts by itself', async sound => {
    const { host, load, frames } = await stage({ sound: async () => sound });
    await load();
    expect([gate(host), frames.pending]).toEqual([null, 1]);
  });
  it('ONB-R5 where sound needs a touch, the egg waits for one; that touch starts the story and does not skip it', async () => {
    const { host, load, frames, run, onDone, synth } = await stage({ sound: async () => 'blocked', startLabel: 'Tap!' });
    await load();
    expect([gate(host)!.textContent, frames.pending]).toEqual(['Tap!', 0]);
    expect(drawn().at(-1)).toBeGreaterThan(0); // the egg stands there, not the black of the first moment
    key('Escape');
    expect(onDone).not.toHaveBeenCalled();
    tap(host); // beside the words, on the picture itself
    expect([gate(host), frames.pending]).toEqual([null, 1]);
    expect(onDone).not.toHaveBeenCalled();
    run(300);
    expect(synth.play).toHaveBeenCalledWith('eggTap1', 'a', undefined, -4);
    tap(host);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('ONB-R5 a stage that goes while it asks for the sound shows no gate', async () => {
    let say = (_: 'blocked') => {};
    const { host, load, s } = await stage({ sound: () => new Promise(r => { say = r; }) });
    await load();
    s.dispose();
    say('blocked');
    await flush();
    expect(gate(host)).toBeNull();
  });
  it.each([
    ['the first picture', 0, false], ['the picture a tap jumps to', 1, true],
  ] as const)('ONB-R26 %s cannot be drawn: done once, no frame loop, and no error reaches the page', async (_name, good, tapped) => {
    const { host, onDone, load, frames } = await stage();
    for (let i = 0; i < good; i++) vi.mocked(drawIntro).mockImplementationOnce(() => {});
    vi.mocked(drawIntro).mockImplementationOnce(() => { throw new Error('no canvas'); });
    await load();
    if (tapped) tap(host);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(frames.pending).toBe(0);
  });
  it('ONB-R6 once the egg of the reveal is there only the marsh is left, also after a resize', async () => {
    const { s, load, run, host, onDone } = await stage();
    await load();
    tap(host);
    vi.mocked(drawIntro).mockClear();
    s.leave();
    expect(vi.mocked(drawMarsh)).toHaveBeenCalledTimes(1);
    run(500);
    expect(drawn()).toEqual([]);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('ONB-R3 pictures that arrive after the egg opened show the marsh without a second egg', async () => {
    const { s, load } = await stage({ still: true });
    s.leave();
    await load();
    expect(drawn()).toEqual([]);
    expect(vi.mocked(drawMarsh)).toHaveBeenCalledTimes(1);
  });
  it('ONB-R3 at the egg a picture that cannot be drawn is only left out', async () => {
    const { onDone, load } = await stage({ still: true });
    vi.mocked(drawIntro).mockImplementationOnce(() => { throw new Error('no canvas'); });
    await load();
    expect(onDone).not.toHaveBeenCalled();
  });
  it('ONB-R5 the clock waits until the loading picture is gone', async () => {
    let lift = () => {};
    const uncovered = new Promise<void>(r => { lift = r; });
    const { load, frames, synth } = await stage({ uncovered });
    await load();
    expect([drawn(), frames.pending, synth.play.mock.calls.length]).toEqual([[0], 0, 0]);
    lift();
    await flush();
    expect(frames.pending).toBe(1);
  });
  it('ONB-R5 one picture that does not load: done at once', async () => {
    const { onDone, frames } = await stage();
    FakeImage.made[3]!.onerror!();
    FakeImage.loadAll();
    await flush();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect([frames.pending, drawn()]).toEqual([0, []]);
  });
  it('ONB-R5 no 2D context: done at once', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => null) as never);
    const { onDone, load } = await stage();
    await load();
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('ONB-R5 a tap anywhere shows the last picture and reports done once', async () => {
    const { host, onDone, run, load, synth } = await stage();
    await load();
    run(200);
    tap(host);
    tap(host);
    run(2000);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(drawn().at(-1)).toBe(1);
    expect(synth.play).toHaveBeenCalledTimes(2);
  });
  it.each(['Enter', ' ', 'Escape'])('ONB-R5 the key "%s" skips', async name => {
    const { onDone, load } = await stage();
    await load();
    key(name);
    key(name);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('ONB-R5 a hidden tab does not jump over the story: a frame counts 50 ms at most', async () => {
    const { onDone, load, frames } = await stage();
    await load();
    frames.step();
    frames.step(60_000);
    expect(drawn().at(-1)).toBeCloseTo(0.05);
    expect(onDone).not.toHaveBeenCalled();
  });
  it('ONB-R5 dispose stops frames, keys and pictures; twice is fine', async () => {
    const { s, onDone, load, frames, host } = await stage();
    await load();
    const canvas = host.querySelector('canvas')!;
    s.dispose();
    s.dispose();
    expect(frames.pending).toBe(0);
    expect(canvas.isConnected).toBe(false);
    key('Enter');
    canvas.click();
    FakeImage.loadAll();
    expect(onDone).not.toHaveBeenCalled();
  });
  it('ONB-R5 dispose before the pictures arrived draws nothing', async () => {
    const { s, load, frames, onDone } = await stage();
    s.dispose();
    await load();
    expect([drawn(), frames.pending, onDone.mock.calls.length]).toEqual([[], 0, 0]);
  });
  it('ONB-R3 a still picture: the end of the story, no sounds, no frames', async () => {
    const { load, frames, synth, onDone } = await stage({ still: true });
    await load();
    expect([drawn(), frames.pending, synth.play.mock.calls.length, onDone.mock.calls.length]).toEqual([[1], 0, 0, 0]);
  });
  it('ONB-R5 the picture covers the screen, centred', () => {
    expect(coverFit(360, 780)).toEqual({ scale: 1, x: 0, y: 0 });
    expect(coverFit(720, 780)).toEqual({ scale: 2, x: 0, y: -390 });
    expect(coverFit(360, 1560)).toEqual({ scale: 2, x: -180, y: 0 });
  });
  it('ONB-R5 sizes the canvas with a pixel ratio of 2 at most', async () => {
    vi.stubGlobal('devicePixelRatio', 3);
    vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 390, height: 844 } as DOMRect);
    const { host } = await stage();
    const canvas = host.querySelector('canvas')!;
    expect([canvas.width, canvas.height]).toEqual([780, 1688]);
    vi.unstubAllGlobals();
  });
});
