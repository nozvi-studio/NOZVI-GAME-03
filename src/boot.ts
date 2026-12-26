import './game/boot/boot.css';
import { createBootGate } from './game/boot/bootGate';
import { GAME_BOOTED_EVENT } from './game/boot/bootEvents';
import { frameWidth } from './game/boot/frame';
import { APP_INFO } from './game/config/appInfo';

/** Intro exit fade; matches the #intro opacity transition in boot.css. */
const EXIT_FADE_MS = 250;
/** Fade the intro anyway if the game never announces its boot (keeps the shell from hanging on the logo). */
const BOOTED_FALLBACK_MS = 6000;

export interface BootEnv {
  search: string;
  dev: boolean;
  reducedMotion: boolean;
  /** How long the picture stays once it is there. */
  splashMs: number;
  loadGame(): Promise<void>;
  afterPaint(): Promise<void>;
}

/** INTRO Dev deep links go straight to the game so QA drivers do not sit through the logo. */
export function shouldSkipIntro(search: string, dev: boolean): boolean {
  if (!dev) return false;
  const p = new URLSearchParams(search);
  return p.get('skipSplash') === '1' || p.has('level');
}

/** FRAME-R1 the intro shell sits in the game's portrait column. */
const updateFrame = (): void => {
  const fw = frameWidth(window.innerWidth, window.innerHeight);
  document.documentElement.style.setProperty('--boot-frame-w', `${fw}px`);
};

const waitForBoot = (): Promise<void> => new Promise<void>(resolve => {
  const done = (): void => { window.clearTimeout(timer); window.removeEventListener(GAME_BOOTED_EVENT, done); resolve(); };
  const timer = window.setTimeout(done, BOOTED_FALLBACK_MS);
  window.addEventListener(GAME_BOOTED_EVENT, done);
});

/** SPLASH-R2 resolves when the picture is there; a picture that fails must not stop the game. */
const pictureShown = (picture: HTMLImageElement | null): Promise<void> => new Promise<void>(resolve => {
  if (!picture || (picture.complete && picture.naturalWidth > 0)) { resolve(); return; }
  for (const type of ['load', 'error']) picture.addEventListener(type, () => { resolve(); }, { once: true });
});

/** SPLASH-R2 the game loads behind the studio picture, which leaves when its time is over (or after a tap) and the game is there. */
export function initBoot(env: BootEnv): void {
  const introEl = document.getElementById('intro');
  const errorBox = introEl?.querySelector<HTMLElement>('.intro-error') ?? null;
  const retryBtn = introEl?.querySelector<HTMLButtonElement>('.intro-retry-btn') ?? null;
  const skip = shouldSkipIntro(env.search, env.dev);

  if (introEl && !skip) {
    updateFrame();
    window.addEventListener('resize', updateFrame);
  }

  let endHold = (): void => {};
  const holdOver = new Promise<void>(resolve => { endHold = resolve; });

  const hideIntro = async (): Promise<void> => {
    if (!introEl || introEl.style.display === 'none') return;
    introEl.classList.add('intro-exit');
    if (!env.reducedMotion) await new Promise<void>(r => { window.setTimeout(r, EXIT_FADE_MS); });
    introEl.style.display = 'none';
    window.removeEventListener('resize', updateFrame);
  };

  const gate = createBootGate({
    showLoading: () => {
      document.body.dataset.bootState = 'loading';
    },
    afterPaint: env.afterPaint,
    loadGame: async () => {
      if (errorBox) errorBox.hidden = true;
      const booted = waitForBoot();
      await env.loadGame();
      await booted;
      await holdOver;
      document.body.dataset.bootState = 'ready';
      await hideIntro();
    },
    showError: (error, retry) => {
      console.error('[BOOT] Failed to load game', error);
      if (errorBox) errorBox.hidden = false;
      if (retryBtn) retryBtn.onclick = (ev): void => { ev.stopPropagation(); retry(); };
    },
  });

  if (skip || !introEl) {
    if (introEl) introEl.style.display = 'none';
    endHold();
    void gate.enterLoading();
    return;
  }

  document.body.dataset.bootState = 'intro';
  // The gate starts the game once, so a tap and the picture may both ask for it.
  void pictureShown(introEl.querySelector<HTMLImageElement>('.intro-picture')).then(() => {
    window.setTimeout(endHold, env.splashMs);
    void gate.enterLoading();
  });
  introEl.addEventListener('pointerdown', () => {
    endHold();
    void gate.enterLoading();
  }, { once: true });
}

const afterPaint = (): Promise<void> => new Promise<void>(resolve => {
  requestAnimationFrame(() => { requestAnimationFrame(() => { resolve(); }); });
});

if (typeof document !== 'undefined' && !import.meta.env.VITEST) {
  const start = (): void => {
    initBoot({
      search: window.location.search,
      dev: import.meta.env.DEV,
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      splashMs: APP_INFO.splashMs,
      loadGame: async () => { await import('./game/main'); },
      afterPaint,
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}
