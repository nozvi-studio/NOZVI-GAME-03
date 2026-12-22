// META3-R40 skin unlock moment: dim around the hero, tier rays, shockwave ring + chips (eggFx.ts), "NEW SKIN!" banner; a tap skips it. DOM only, no Phaser.
import { isReducedMotion } from '../animate';
import type { MotionClock } from '../clock';
import { createEggFx, type EggFx, type EggFxCfg } from './eggFx';
import { el } from './screenParts';

export interface UnlockFxCfg {
  durationMs: number; bannerMs: number; raysSpinMs: number; raysSizeFrac: number; holeFrac: number; dimAlpha: number;
  popScale: number; popMs: number; shockwaveMs: number; chips: number; chipLifeMs: number;
}
export interface UnlockFxOpts {
  screen: HTMLElement; // the layer is appended here
  spot: HTMLElement; // the hero slot: centre and width of the dim hole, rays and burst
  anchor: HTMLElement; // the banner sits just above it (the name row)
  portrait: HTMLElement | null; // DOM portrait to pop; null while a live rig covers it
  tier: 'common' | 'rare' | 'epic';
  text: string;
  clock: MotionClock;
  cfg: UnlockFxCfg;
  fx: EggFxCfg;
}

/** META3-R40 mounts the moment and returns `end()` (idempotent): every node and timer is removed. */
export function playUnlockFx(o: UnlockFxOpts): () => void {
  const { clock, cfg } = o;
  const calm = isReducedMotion(o.screen);
  const layer = el('div', `d4-unlock-fx is-tier-${o.tier}`, { 'data-qa': 'chars-unlock' });
  const banner = el('div', 'd4-unlock-banner', { role: 'status', 'data-qa': 'chars-unlock-banner' });
  banner.textContent = o.text;
  let fx: EggFx | null = null;
  let timer: number | null = null;
  const end = (): void => {
    if (timer !== null) { clock.clearTimeout(timer); timer = null; }
    fx?.dispose();
    fx = null;
    o.portrait?.classList.remove('is-unlock-pop');
    layer.remove();
  };
  // The canvas rig is UNDER the DOM: dim and rays are masked with a transparent disc at the slot, so neither paints over the head.
  let rays: HTMLElement | null = null;
  let fxRoot: HTMLElement | null = null;
  if (!calm) {
    const dim = el('div', 'd4-unlock-dim', { 'data-qa': 'chars-unlock-dim' });
    rays = el('div', 'd4-unlock-rays', { 'data-qa': 'chars-unlock-rays' });
    fxRoot = el('div', 'd4-unlock-burst');
    layer.append(dim, rays, fxRoot);
    layer.style.setProperty('--ufx-ms', `${cfg.durationMs}ms`);
    layer.style.setProperty('--ufx-spin-ms', `${cfg.raysSpinMs}ms`);
    layer.style.setProperty('--ufx-dim', String(cfg.dimAlpha));
    layer.style.setProperty('--ufx-rays-size', String(cfg.raysSizeFrac));
    layer.style.setProperty('--ufx-hole-frac', String(cfg.holeFrac));
    layer.style.setProperty('--ufx-hole-pct', `${(2 * cfg.holeFrac * 100) / cfg.raysSizeFrac}%`);
  }
  layer.appendChild(banner);
  o.screen.appendChild(layer);

  const s = o.spot.getBoundingClientRect(), r = layer.getBoundingClientRect();
  if (s.width > 0) { // zero sized in a test DOM: the CSS fallbacks apply
    const k = layer.offsetWidth > 0 ? r.width / layer.offsetWidth : 1; // the UI host scales the stage
    layer.style.setProperty('--ufx-x', `${(s.left - r.left + s.width / 2) / k}px`);
    layer.style.setProperty('--ufx-y', `${(s.top - r.top + s.height / 2) / k}px`);
    layer.style.setProperty('--ufx-s', `${s.width / k}px`);
    layer.style.setProperty('--ufx-banner-y', `${(o.anchor.getBoundingClientRect().top - r.top) / k}px`);
  }

  if (fxRoot) {
    fx = createEggFx({
      overlay: fxRoot, spot: o.spot, clock, rarity: o.tier === 'common' ? 'common' : 'rare',
      cfg: { ...o.fx, particleCount: cfg.chips, particleLifeMs: cfg.chipLifeMs, shockwaveMs: cfg.shockwaveMs },
    });
    fx.pop();
    if (o.portrait) {
      o.portrait.style.setProperty('--ufx-pop', String(cfg.popScale));
      o.portrait.style.setProperty('--ufx-pop-ms', `${cfg.popMs}ms`);
      o.portrait.classList.add('is-unlock-pop');
    }
  }
  layer.addEventListener('click', end); // a tap anywhere skips to the end state
  timer = clock.setTimeout(end, calm ? cfg.bannerMs : cfg.durationMs);
  return end;
}
