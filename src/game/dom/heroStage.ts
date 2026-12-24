// D4-P3 hero stage: the WebP mascot head with idle breath, lean towards the finger, tap-to-poke and reactions. Pure: no Phaser.
import type { SkinId } from '../art/skins';
import type { HeadTuning } from '../config/gameBalance';
import { portraitTransform } from '../art/headFit';
import { skinAssetUrl } from '../art/skinAssets';
import { systemClock, type MotionClock } from './clock';
import { MOTION } from './motionTokens';
import { t } from '../i18n';

export type HeroReaction = 'poke' | 'celebrate' | 'denied';

export interface HeroStageOpts {
  skin: SkinId;
  clock?: MotionClock;
  reduceMotion?: () => boolean;
  interactive?: boolean;
  label?: string;
  /** HEAD-R2 size and place the head like the live rig of this screen. */
  head?: HeadTuning;
}

// D4-P3 mascot head portrait asset (public/skins/<skin>/portrait.webp).
export function skinPortraitUrl(skin: SkinId): string {
  return skinAssetUrl(skin, 'portrait');
}

const PORTRAIT_REACT_CLS: Record<HeroReaction, string> = {
  poke: 'is-jelly',
  celebrate: 'is-hop',
  denied: 'is-recoil',
};

const PORTRAIT_REACT_MS: Record<HeroReaction, number> = {
  poke: MOTION.pokeMs,
  celebrate: MOTION.celebrateMs,
  denied: MOTION.deniedMs,
};

export interface HeroStage {
  readonly el: HTMLElement;
  setSkin(skin: SkinId): void;
  lookAt(dx: number, dy: number): void;
  react(kind: HeroReaction): void;
  destroy(): void;
}

const fmt = (v: number): string => String(+v.toFixed(3));

// D4-P3 portrait hero: WebP mascot head with CSS idle float/breath, lerped 3D lean via CSS vars and class-driven reactions.
export function createHeroStage(container: HTMLElement, opts: HeroStageOpts): HeroStage {
  const clock = opts.clock ?? systemClock;
  const interactive = opts.interactive ?? true;
  const doc = container.ownerDocument;
  let skin: SkinId = opts.skin;
  let destroyed = false;
  let reactEndId: number | null = null;
  let lookRafId: number | null = null;
  let curOx = 0, curOy = 0, targetOx = 0, targetOy = 0;

  const isReduced = (): boolean => (opts.reduceMotion ? opts.reduceMotion() : container.closest('.reduced-motion') !== null);

  const el = doc.createElement('div');
  el.className = 'd4-hero d4-hero--portrait';
  el.setAttribute('role', 'img');
  const portrait = doc.createElement('div');
  portrait.className = 'd4-hero-portrait';
  const img = doc.createElement('img');
  img.className = 'd4-hero-img';
  img.alt = '';
  img.setAttribute('decoding', 'async');
  img.setAttribute('draggable', 'false');
  const shadow = doc.createElement('div');
  shadow.className = 'd4-hero-shadow';
  shadow.setAttribute('aria-hidden', 'true');
  portrait.append(img, shadow);
  el.appendChild(portrait);
  container.appendChild(el);

  const renderSkin = (): void => {
    el.dataset.qa = `hero-${skin}`;
    el.setAttribute('aria-label', opts.label ?? t(`a11y.hero.${skin}`));
    el.classList.toggle('is-live', !isReduced());
    img.setAttribute('src', skinPortraitUrl(skin));
    if (opts.head) portrait.style.transform = portraitTransform(skin, opts.head);
  };

  const applyLean = (): void => {
    const k = 1 / MOTION.lookMax;
    img.style.setProperty('--lean-x', `${fmt(curOx * k * MOTION.portraitLeanPx)}px`);
    img.style.setProperty('--lean-y', `${fmt(curOy * k * MOTION.portraitLeanPx)}px`);
    img.style.setProperty('--lean-r', `${fmt(curOx * k * MOTION.portraitTiltDeg)}deg`);
  };

  const clearReaction = (): void => {
    if (reactEndId !== null) { clock.clearTimeout(reactEndId); reactEndId = null; }
    el.classList.remove(...Object.values(PORTRAIT_REACT_CLS));
    delete el.dataset.reaction;
  };

  const clearLookRaf = (): void => {
    if (lookRafId !== null) { clock.cancelRaf(lookRafId); lookRafId = null; }
  };

  const stepLook = (): void => {
    lookRafId = null;
    if (destroyed) return;
    curOx += (targetOx - curOx) * MOTION.lookLerp;
    curOy += (targetOy - curOy) * MOTION.lookLerp;
    if (Math.hypot(targetOx - curOx, targetOy - curOy) < 0.02) {
      curOx = targetOx;
      curOy = targetOy;
      applyLean();
      return;
    }
    applyLean();
    lookRafId = clock.raf(stepLook);
  };

  const lookAt = (dx: number, dy: number): void => {
    if (destroyed) return;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-6) {
      targetOx = 0;
      targetOy = 0;
    } else {
      const mag = MOTION.lookMax * Math.min(1, dist / MOTION.lookFullAt);
      targetOx = (dx / dist) * mag;
      targetOy = (dy / dist) * mag;
    }
    clearLookRaf();
    if (isReduced()) {
      curOx = targetOx;
      curOy = targetOy;
      applyLean();
      return;
    }
    lookRafId = clock.raf(stepLook);
  };

  const react = (kind: HeroReaction): void => {
    if (destroyed) return;
    clearReaction();
    el.dataset.reaction = kind;
    if (!isReduced()) {
      void el.offsetWidth; // restart the CSS animation on rapid repeats
      el.classList.add(PORTRAIT_REACT_CLS[kind]);
    }
    reactEndId = clock.setTimeout(() => {
      reactEndId = null;
      clearReaction();
    }, PORTRAIT_REACT_MS[kind]);
  };

  const onPointerDown = (e: PointerEvent): void => {
    if (!interactive || destroyed) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      lookAt(e.clientX - (rect.left + rect.width / 2), e.clientY - (rect.top + rect.height / 2));
    }
    react('poke');
  };

  if (interactive) el.addEventListener('pointerdown', onPointerDown);
  renderSkin();
  applyLean();

  return {
    el,
    setSkin(next: SkinId): void {
      if (destroyed) return;
      skin = next;
      clearReaction();
      renderSkin();
    },
    lookAt,
    react,
    destroy(): void {
      if (destroyed) return;
      destroyed = true;
      clearReaction();
      clearLookRaf();
      if (interactive) el.removeEventListener('pointerdown', onPointerDown);
      el.remove();
    },
  };
}
