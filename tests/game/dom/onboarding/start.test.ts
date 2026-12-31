// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetAudioForTests } from '../../../../src/game/audio/synth';
import { getAudioEngine } from '../../../../src/game/audio/engine';
import { setActiveSkin } from '../../../../src/game/art/skins';
import { drawIntro, drawMarsh } from '../../../../src/game/dom/onboarding/introDraw';
import { flush } from '../../../support/fakeAssets';
import { readRepoText } from '../readText';
import { FakeImage, fakeFrames, setup, stubCanvas } from './harness';

vi.mock('../../../../src/game/dom/onboarding/introDraw', () => ({ drawIntro: vi.fn(), drawMarsh: vi.fn() }));
vi.mock('../../../../src/game/dom/onboarding/introTime', () => ({
  INTRO_SIZE: { w: 360, h: 780 }, INTRO_S: 1, INTRO_EGG: { x: 180, y: 552, h: 300 }, INTRO_CUES: [{ at: 0.1, sound: 'eggTap1' }],
}));

let frames = fakeFrames();
beforeEach(() => {
  frames = fakeFrames();
  FakeImage.made = [];
  __resetAudioForTests();
  vi.mocked(drawIntro).mockClear();
  vi.mocked(drawMarsh).mockClear();
  stubCanvas();
  vi.stubGlobal('Image', FakeImage);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation(frames.raf);
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(frames.caf);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); document.body.innerHTML = ''; setActiveSkin('snake'); });

const arrive = async () => { await vi.dynamicImportSettled(); await flush(); };
const run = (ms: number) => { for (let t = 0; t < ms; t += 16) frames.step(); };
const noHome = (s: ReturnType<typeof setup>) => {
  for (const qa of ['home-logo', 'home-gift', 'hero-snake']) expect(s.q(qa), qa).toBeNull();
  expect(s.root.querySelector('.d4-home')).toBeNull();
  expect(s.dockShown()).toBe(false);
};

describe('ONB-R5..R7 the start of a new player', () => {
  it('ONB-R7 ONB-R26 Home shows neither hero, logo, dock nor gift; the marsh picture carries the paint mark', async () => {
    const s = setup();
    s.bridge.open('home');
    noHome(s);
    expect(s.root.querySelector('img[elementtiming="dock-play"]')!.getAttribute('src')).toBe('/bg/aqua-marsh.webp');
    expect(s.metaHero.setSlot).toHaveBeenLastCalledWith(null);
    expect(s.metaLogo.setSlot).toHaveBeenLastCalledWith(null);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    s.clock.advance(5000);
    expect(s.step()).toBe('intro');
    await arrive();
    noHome(s);
    expect(s.q('intro-stage')).not.toBeNull();
    s.bridge.refreshDays!();
    expect(s.root.querySelectorAll('[data-qa="intro-stage"]')).toHaveLength(1);
  });
  it('ONB-R3 ONB-R6 intro -> egg saved before it shows -> three taps -> tap closes -> Home with PLAY', async () => {
    const s = setup();
    s.bridge.open('home');
    await arrive();
    FakeImage.loadAll();
    await flush();
    expect(s.q('marble-reveal')).toBeNull();
    run(2000);
    expect(s.synth.play).toHaveBeenCalledWith('eggTap1', undefined, undefined, undefined);
    expect(getAudioEngine().status().track).toBeNull(); // owner 2026-12-31: no music under intro and egg
    expect([s.step(), s.stored()]).toEqual(['egg', 'egg']);
    expect(s.q('marble-reveal')).not.toBeNull();
    expect(drawMarsh).toHaveBeenCalled(); // one egg on screen, not two
    expect(s.dockShown()).toBe(false);
    const before = s.session.save();
    s.openEgg();
    expect(s.q('marble-reveal-equip')).toBeNull();
    const caption = s.q('marble-reveal-caption')!;
    expect(caption.textContent).toBe('Your first friend!');
    expect(caption.classList.contains('is-pending')).toBe(false);
    expect(s.step()).toBe('egg');
    expect(getAudioEngine().status().track).toBeNull();
    s.closeReveal();
    expect([s.step(), s.stored()]).toEqual(['play', 'play']);
    expect(getAudioEngine().status().track).toBe('menu');
    expect(s.session.save()).toEqual({ ...before, onboarding: 'play' });
    expect(s.q('marble-reveal')).toBeNull();
    expect(s.q('intro-stage')).toBeNull();
    expect(s.root.querySelector('.d4-home')).not.toBeNull();
    expect(s.q('nav-centre')).not.toBeNull();
    expect(s.dockShown()).toBe(true);
    expect(frames.pending).toBe(0);
  });
  it('ONB-R3 closed at the egg: the last picture, no sounds, the egg at once', async () => {
    const s = setup('egg');
    s.bridge.open('home');
    await arrive();
    expect(s.q('marble-reveal')).not.toBeNull();
    FakeImage.loadAll();
    await flush();
    expect(drawIntro).not.toHaveBeenCalled(); // the egg of the reveal stands there
    expect(drawMarsh).toHaveBeenCalled();
    expect(frames.pending).toBe(0);
    expect(s.synth.play).not.toHaveBeenCalled();
    s.openEgg();
    s.closeReveal();
    expect(s.step()).toBe('play');
    expect(s.root.querySelector('.d4-home')).not.toBeNull();
  });
  it('ONB-R26 gone before the folder arrived: nothing is mounted', async () => {
    const s = setup();
    const token = s.bridge.open('home');
    s.bridge.close(token);
    await arrive();
    expect(s.q('intro-stage')).toBeNull();
    expect(FakeImage.made).toHaveLength(0);
  });
  it('ONB-R7 an older player gets Home at once', () => {
    const s = setup('play');
    s.bridge.open('home');
    expect(s.root.querySelector('.d4-home')).not.toBeNull();
    expect(s.dockShown()).toBe(true);
  });
});

it('ONB-R5 the marsh and the canvas lie over the whole screen, whatever the backdrop rule of the screen says', async () => {
  const css = await readRepoText('src/game/dom/styles/onboarding.css');
  // `.d4-mystic > :not(.d4-mystic-bg)` sets `position: relative` with two classes: one class alone loses against it
  expect(css).toContain('.d4-screen > .d4-start-bg, .d4-screen > .d4-intro-stage { position: absolute; inset: 0;');
});
