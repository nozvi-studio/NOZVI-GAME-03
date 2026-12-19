// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STUDIO_INTRO_DURATION_MS,
  STUDIO_INTRO_REDUCED_MS,
  STUDIO_INTRO_ROOT_CLASS,
  STUDIO_INTRO_STILL_CLASS,
  studioIntroHoldMs,
  studioIntroMarkup,
} from '../../../src/game/boot/studioIntro/studioIntro';
import { GAME_BOOTED_EVENT } from '../../../src/game/boot/bootEvents';
import { bootScale, initBoot, shouldSkipIntro, type BootEnv } from '../../../src/boot';
import html from '../../../index.html?raw';
import { readRepoText } from '../dom/readText';
import main from '../../../src/game/main.ts?raw';

const mountShell = (): HTMLElement => {
  document.body.innerHTML = html.match(/<body>([\s\S]*?)<\/body>/i)?.[1]?.replace(/<script[\s\S]*?<\/script>/gi, '') ?? '';
  return document.getElementById('intro') as HTMLElement;
};

const flush = async (): Promise<void> => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

const env = (over: Partial<BootEnv> = {}): BootEnv & { loadGame: ReturnType<typeof vi.fn> } => ({
  search: '',
  dev: false,
  reducedMotion: false,
  loadGame: vi.fn(async () => { window.dispatchEvent(new Event(GAME_BOOTED_EVENT)); }),
  afterPaint: async () => {},
  ...over,
}) as BootEnv & { loadGame: ReturnType<typeof vi.fn> };

describe('INTRO studio intro module (ported from NOZVI-GAME-01)', () => {
  it('INTRO holds 8 s, or 650 ms with reduced motion', () => {
    expect(studioIntroHoldMs(false)).toBe(STUDIO_INTRO_DURATION_MS);
    expect(studioIntroHoldMs(true)).toBe(STUDIO_INTRO_REDUCED_MS);
    expect(STUDIO_INTRO_DURATION_MS).toBe(8000);
    expect(STUDIO_INTRO_REDUCED_MS).toBe(650);
  });

  it('INTRO css runs on one 8 s clock; the orbit spin is the only endless loop and pauses on intro-still', async () => {
    const introCss = await readRepoText('src/game/boot/studioIntro/studioIntro.css');
    expect(introCss).toMatch(/--d:\s*8s/);
    const infinite = [...introCss.matchAll(/animation:[^;}]*infinite/g)];
    expect(infinite).toHaveLength(1);
    expect(infinite[0][0]).toContain('vSpin');
    expect(introCss).toMatch(/\.nz-intro\.intro-still \.nz-orbit-spin[^{]*\{[^}]*animation-play-state:\s*paused/);
    expect(introCss).toMatch(/url\('\.\/fonts\/outfit-200\.woff2'\)/);
  });
});

describe('INTRO boot entry', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

  it('INTRO index.html loads src/boot.ts and has #intro with a stage above #game', () => {
    expect(html).toContain('<script type="module" src="/src/boot.ts"></script>');
    expect(html).not.toContain('src="/src/game/main.ts"');
    const intro = mountShell();
    expect(intro.querySelector('.intro-stage')).not.toBeNull();
    expect(intro.querySelector('.intro-error')?.hasAttribute('hidden')).toBe(true);
  });

  it('INTRO main.ts announces the first Phaser boot for the intro fade', () => {
    expect(main).toContain('GAME_BOOTED_EVENT');
  });

  it('INTRO mounts the logo, holds 8 s, pauses the orbit, then loads the game and fades out', async () => {
    const intro = mountShell();
    const e = env();
    initBoot(e);
    expect(intro.classList.contains(STUDIO_INTRO_ROOT_CLASS)).toBe(true);
    expect(studioIntroMarkup()).toContain('nz-orbit-spin');
    expect(intro.querySelector('.intro-stage .nz-orbit-spin')).not.toBeNull();
    expect(intro.querySelector('.intro-stage .nz-word')?.textContent).toBe('NOZVI');
    vi.advanceTimersByTime(STUDIO_INTRO_DURATION_MS - 1);
    expect(e.loadGame).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    await flush();
    expect(intro.classList.contains(STUDIO_INTRO_STILL_CLASS)).toBe(true);
    expect(e.loadGame).toHaveBeenCalledTimes(1);
    expect(intro.classList.contains('intro-exit')).toBe(true);
    vi.advanceTimersByTime(300);
    await flush();
    expect(intro.style.display).toBe('none');
  });

  it('INTRO the stage scale is a plain number that fits 390x844 into the viewport', () => {
    expect(bootScale(390, 844)).toBe(1);
    expect(bootScale(360, 640)).toBeCloseTo(640 / 844);
    expect(bootScale(780, 844)).toBe(1);
    mountShell();
    initBoot(env());
    expect(document.documentElement.style.getPropertyValue('--boot-scale')).not.toBe('');
  });

  it('INTRO reduced motion holds 650 ms', async () => {
    mountShell();
    const e = env({ reducedMotion: true });
    initBoot(e);
    vi.advanceTimersByTime(STUDIO_INTRO_REDUCED_MS);
    await flush();
    expect(e.loadGame).toHaveBeenCalledTimes(1);
  });

  it('INTRO a tap skips the hold and loads only once', async () => {
    const intro = mountShell();
    const e = env();
    initBoot(e);
    intro.dispatchEvent(new Event('pointerdown'));
    await flush();
    expect(e.loadGame).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(STUDIO_INTRO_DURATION_MS);
    await flush();
    expect(e.loadGame).toHaveBeenCalledTimes(1);
  });

  it('INTRO dev deep links (?level=N, ?skipSplash=1) skip the intro; production never does', async () => {
    expect(shouldSkipIntro('?debug=1&level=8', true)).toBe(true);
    expect(shouldSkipIntro('?skipSplash=1', true)).toBe(true);
    expect(shouldSkipIntro('?debug=1', true)).toBe(false);
    expect(shouldSkipIntro('?level=8', false)).toBe(false);
    const intro = mountShell();
    const e = env({ search: '?level=3', dev: true });
    initBoot(e);
    expect(intro.style.display).toBe('none');
    await flush();
    expect(e.loadGame).toHaveBeenCalledTimes(1);
  });

  it('INTRO a failed load shows the retry button, and retry loads again', async () => {
    const intro = mountShell();
    const e = env({ loadGame: vi.fn().mockRejectedValueOnce(new Error('net')).mockImplementation(async () => {}) });
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    initBoot(e);
    intro.dispatchEvent(new Event('pointerdown'));
    await flush();
    const box = intro.querySelector('.intro-error') as HTMLElement;
    expect(box.hidden).toBe(false);
    (intro.querySelector('.intro-retry-btn') as HTMLButtonElement).click();
    await flush();
    expect(e.loadGame).toHaveBeenCalledTimes(2);
    expect(box.hidden).toBe(true);
    err.mockRestore();
  });
});
