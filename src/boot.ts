import './game/boot/boot.css';
import { createBootGate } from './game/boot/bootGate';
import { GAME_BOOTED_EVENT } from './game/boot/bootEvents';
import { frameWidth } from './game/boot/frame';
import {
  loadStudioIntroFonts,
  mountStudioIntro,
  pauseStudioIntroLoops,
  studioIntroHoldMs,
} from './game/boot/studioIntro/studioIntro';

/** Intro exit fade; matches the #intro opacity transition in boot.css. */
const EXIT_FADE_MS = 250;
/** Fade the intro anyway if the game never announces its boot (keeps the shell from hanging on the logo). */
const BOOTED_FALLBACK_MS = 6000;

export interface BootEnv {
  search: string;
  dev: boolean;
  reducedMotion: boolean;
  loadGame(): Promise<void>;
  afterPaint(): Promise<void>;
}

/** INTRO Dev deep links go straight to the game so QA drivers do not sit through the logo. */
export function shouldSkipIntro(search: string, dev: boolean): boolean {
  if (!dev) return false;
  const p = new URLSearchParams(search);
  return p.get('skipSplash') === '1' || p.has('level');
}

/** INTRO Fit the 390x844 intro stage into the viewport. */
export function bootScale(w: number, h: number): number {
  return Math.min(w / 390, h / 844);
}

/** FRAME-R1 / FRAME-R3 the intro shell sits in the game's portrait column and its stage scales to that column. */
const updateBootScale = (): void => {
  const fw = frameWidth(window.innerWidth, window.innerHeight);
  document.documentElement.style.setProperty('--boot-frame-w', `${fw}px`);
  document.documentElement.style.setProperty('--boot-scale', String(bootScale(fw, window.innerHeight)));
};

const waitForBoot = (): Promise<void> => new Promise<void>(resolve => {
  const done = (): void => { window.clearTimeout(timer); window.removeEventListener(GAME_BOOTED_EVENT, done); resolve(); };
  const timer = window.setTimeout(done, BOOTED_FALLBACK_MS);
  window.addEventListener(GAME_BOOTED_EVENT, done);
});

/** INTRO Nozvi studio intro, then the game: hold (tap skips), freeze the orbit, import the game, fade out. */
export function initBoot(env: BootEnv): void {
  const introEl = document.getElementById('intro');
  const stageEl = introEl?.querySelector<HTMLElement>('.intro-stage');
  const errorBox = introEl?.querySelector<HTMLElement>('.intro-error') ?? null;
  const retryBtn = introEl?.querySelector<HTMLButtonElement>('.intro-retry-btn') ?? null;
  const skip = shouldSkipIntro(env.search, env.dev);

  if (introEl && stageEl && !skip) {
    mountStudioIntro(introEl, stageEl);
    updateBootScale();
    window.addEventListener('resize', updateBootScale);
    void loadStudioIntroFonts();
  }

  const hideIntro = async (): Promise<void> => {
    if (!introEl || introEl.style.display === 'none') return;
    introEl.classList.add('intro-exit');
    if (!env.reducedMotion) await new Promise<void>(r => { window.setTimeout(r, EXIT_FADE_MS); });
    introEl.style.display = 'none';
    window.removeEventListener('resize', updateBootScale);
  };

  const gate = createBootGate({
    showLoading: () => {
      document.body.dataset.bootState = 'loading';
      if (introEl) pauseStudioIntroLoops(introEl);
    },
    afterPaint: env.afterPaint,
    loadGame: async () => {
      if (errorBox) errorBox.hidden = true;
      const booted = waitForBoot();
      await env.loadGame();
      await booted;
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
    void gate.enterLoading();
    return;
  }

  document.body.dataset.bootState = 'intro';
  const timer = window.setTimeout(() => { void gate.enterLoading(); }, studioIntroHoldMs(env.reducedMotion));
  introEl.addEventListener('pointerdown', () => {
    window.clearTimeout(timer);
    void gate.enterLoading();
  }, { once: true });
}

const afterPaint = (): Promise<void> => new Promise<void>(resolve => {
  requestAnimationFrame(() => { requestAnimationFrame(() => { resolve(); }); });
});

if (typeof document !== 'undefined' && !import.meta.env.VITEST) {
  const start = (): void => {
    const main = document.querySelector<HTMLMetaElement>('meta[name="lab-main"]')?.content; // SPIKE ?x=early
    if (main && /[?&]x=[^&]*\bearly\b/.test(window.location.search)) document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: main }));
    initBoot({
      search: window.location.search,
      dev: import.meta.env.DEV,
      reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      loadGame: async () => { await import('./game/main'); },
      afterPaint,
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}
