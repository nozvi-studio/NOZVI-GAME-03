// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GAME_BOOTED_EVENT } from '../../../src/game/boot/bootEvents';
import { initBoot, shouldSkipIntro, type BootEnv } from '../../../src/boot';
import html from '../../../index.html?raw';
import main from '../../../src/game/main.ts?raw';

const mountShell = (): HTMLElement => {
  document.body.innerHTML = html.match(/<body>([\s\S]*?)<\/body>/i)?.[1]?.replace(/<script[\s\S]*?<\/script>/gi, '') ?? '';
  return document.getElementById('intro') as HTMLElement;
};

const HOLD = 1500;
/** The hold starts when the picture is there. */
const pictureLoaded = async (intro: HTMLElement): Promise<void> => { intro.querySelector('.intro-picture')!.dispatchEvent(new Event('load')); await flush(); };

const flush = async (): Promise<void> => { for (let i = 0; i < 6; i++) await Promise.resolve(); };

const env = (over: Partial<BootEnv> = {}): BootEnv & { loadGame: ReturnType<typeof vi.fn> } => ({
  search: '',
  dev: false,
  reducedMotion: false,
  splashMs: HOLD,
  loadGame: vi.fn(async () => { window.dispatchEvent(new Event(GAME_BOOTED_EVENT)); }),
  afterPaint: async () => {},
  ...over,
}) as BootEnv & { loadGame: ReturnType<typeof vi.fn> };

describe('INTRO boot entry', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

  it('SPLASH-R1 index.html shows the studio picture from the first paint and loads src/boot.ts', () => {
    expect(html).toContain('<script type="module" src="/src/boot.ts"></script>');
    expect(html).not.toContain('src="/src/game/main.ts"');
    const intro = mountShell();
    expect(intro.querySelector('img.intro-picture')?.getAttribute('src')).toBe('/loading/studio.webp');
    expect(intro.querySelector('.intro-error')?.hasAttribute('hidden')).toBe(true);
  });

  it('INTRO main.ts announces the first Phaser boot for the intro fade', () => {
    expect(main).toContain('GAME_BOOTED_EVENT');
  });

  it.each([false, true])('SPLASH-R2 loads the game behind the picture and leaves when the hold is over (reduced motion %s)', async reducedMotion => {
    const intro = mountShell();
    const e = env({ reducedMotion });
    initBoot(e);
    vi.advanceTimersByTime(HOLD / 2);
    await pictureLoaded(intro);
    expect(e.loadGame).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(HOLD - 1);
    await flush();
    expect(intro.classList.contains('intro-exit')).toBe(false);
    vi.advanceTimersByTime(1);
    await flush();
    expect(intro.classList.contains('intro-exit')).toBe(true);
    vi.advanceTimersByTime(300);
    await flush();
    expect(intro.style.display).toBe('none');
  });

  it('SPLASH-R2 the picture waits for a game that needs longer than the hold', async () => {
    const intro = mountShell();
    initBoot(env({ loadGame: vi.fn(async () => {}) }));
    await pictureLoaded(intro);
    vi.advanceTimersByTime(HOLD * 2);
    await flush();
    expect(intro.classList.contains('intro-exit')).toBe(false);
    window.dispatchEvent(new Event(GAME_BOOTED_EVENT));
    await flush();
    expect(intro.classList.contains('intro-exit')).toBe(true);
  });

  it('SPLASH-R2 a picture that cannot be loaded does not stop the game', async () => {
    const intro = mountShell();
    const e = env();
    initBoot(e);
    intro.querySelector('.intro-picture')!.dispatchEvent(new Event('error'));
    await flush();
    vi.advanceTimersByTime(HOLD);
    await flush();
    expect(e.loadGame).toHaveBeenCalledTimes(1);
  });

  it('SPLASH-R2 a tap skips the hold, also before the picture is there, and loads only once', async () => {
    const intro = mountShell();
    const e = env();
    initBoot(e);
    intro.dispatchEvent(new Event('pointerdown'));
    await flush();
    expect(e.loadGame).toHaveBeenCalledTimes(1);
    expect(intro.classList.contains('intro-exit')).toBe(true);
    await pictureLoaded(intro);
    vi.advanceTimersByTime(HOLD);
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
