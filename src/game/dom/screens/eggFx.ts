// MM-R58..R61 transient egg VFX for the Mystery reveal: tap build-up, white-hot pre-BOOM, BOOM, colour burst. DOM + CSS only (transform / opacity), one particle pool, no Phaser.
import { marbleAsset, type MARBLE_ASSETS } from '../../marble/marbleAssets';
import type { MotionClock } from '../clock';
import { el } from './screenParts';

export interface EggFxCfg {
  tapShakePx: number; boomShakePx: number; chipsPerTap: number; preBoomMs: number; flashMs: number; shockwaveMs: number; raysMs: number;
  particleCount: number; particleLifeMs: number; boomShakeMs: number; nameSlamMs: number; rareParticleBonus: number; eggTaps: number; eggTapShakeMs: number;
}
export type EggFxTuning = Omit<EggFxCfg, 'eggTaps' | 'eggTapShakeMs'>; // the `ui.marble` keys the reveal passes through
export type EggFxRarity = 'common' | 'rare';
export interface EggFx {
  tap(n: number): void; // MM-R58 one tap: shake (stronger each tap), chips from the crack, ray leak grows, backdrop dims a step
  preBoom(): void; // MM-R59 hard shake while the egg glows white-hot
  boom(): void; // MM-R59 flash + shockwave + rarity ray fan + particle burst + strong shake
  burst(): void; // MM-R60 colour burst: RARE ribbon and extra particles for a rare skin
  settle(): void; // MM-R26 snapOpen: drop every transient node, keep the RARE ribbon
  dispose(): void; // MM-R61 remove every node and timer
}
type Asset = keyof typeof MARBLE_ASSETS;

const TAU = Math.PI * 2;
const SPIN_MAX = 540; // MM-R59 particle spin range (degrees)
const CHIP_SPREAD = 0.5; // MM-R58 chips fly up to this many slot-widths from the crack
const BOOM_SPREAD_MIN = 0.45; // MM-R59 particles fly out 0.45..1.05 slot-widths (see CSS --mm-fx-s)
const BOOM_SPREAD_RANGE = 0.6;
const SIZE_MIN = 0.06; // particle sprite size, slot-widths
const SIZE_RANGE = 0.08;
const STARS: readonly Asset[] = ['starParticle'];
const CONFETTI: readonly Asset[] = ['confetti1', 'confetti2', 'confetti3', 'confetti4'];
const CHIPS: readonly Asset[] = ['chip1', 'chip2', 'chip3', 'chip4'];
const MIX: readonly (readonly Asset[])[] = [STARS, CONFETTI, CHIPS];
const BURST_MIX: readonly (readonly Asset[])[] = [STARS, CONFETTI];

export function createEggFx(o: { overlay: HTMLElement; spot: HTMLElement; clock: MotionClock; cfg: EggFxCfg; rarity: EggFxRarity }): EggFx {
  const { overlay, spot, clock, cfg } = o;
  const timers = new Set<number>();
  const free: HTMLImageElement[] = [];
  let created = 0;
  const capacity = cfg.particleCount + cfg.rareParticleBonus + cfg.chipsPerTap * cfg.eggTaps; // MM-R61 one pool: BOOM burst + rare bonus + the chips still in flight
  let metrics: { x: number; y: number; s: number } | null = null; // MM-R61 the slot centre measured once before any shake moves it
  let shakeTimer: number | null = null;
  let back: HTMLElement | null = null;
  let front: HTMLElement | null = null;
  const later = (fn: () => void, ms: number): void => {
    const id = clock.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
  };
  const layer = (kind: 'back' | 'front'): HTMLElement => {
    if (kind === 'back' && back) return back;
    if (kind === 'front' && front) return front;
    const node = el('div', `mm-fx-layer is-${kind}`, { 'aria-hidden': 'true', 'data-qa': `marble-fx-${kind}` });
    if (kind === 'back') { back = node; overlay.insertBefore(node, overlay.firstChild); } else { front = node; overlay.appendChild(node); }
    return node;
  };
  // the slot centre and width in layer pixels; the sprites position from these variables (zero sized in a test DOM: the CSS fallback applies)
  const place = (): void => {
    if (!metrics) {
      const s = spot.getBoundingClientRect(), r = overlay.getBoundingClientRect();
      if (s.width <= 0) return;
      metrics = { x: s.left - r.left + s.width / 2, y: s.top - r.top + s.height / 2, s: s.width };
    }
    for (const l of [back, front]) {
      l?.style.setProperty('--mm-fx-x', `${metrics.x}px`);
      l?.style.setProperty('--mm-fx-y', `${metrics.y}px`);
      l?.style.setProperty('--mm-fx-s', `${metrics.s}px`);
    }
  };
  const add = (where: 'back' | 'front', node: HTMLElement, ms: number): void => {
    place();
    layer(where).appendChild(node);
    place();
    if (ms > 0) later(() => node.remove(), ms);
  };
  const fxEl = (cls: string, qa: string, src?: Asset, ms?: number): HTMLElement => {
    const node = src ? el('img', cls, { src: marbleAsset(src), alt: '', draggable: 'false', 'data-qa': qa }) : el('div', cls, { 'data-qa': qa });
    if (ms !== undefined) node.style.setProperty('--mm-fx-ms', `${ms}ms`);
    return node;
  };
  const shake = (px: number, ms: number): void => { // MM-R61 shakes the reveal content (spot + card) only, never the page
    place(); // measure before the shake moves the slot
    overlay.style.setProperty('--mm-shake-px', `${px}px`);
    overlay.style.setProperty('--mm-shake-ms', `${ms}ms`);
    overlay.classList.remove('is-fx-shake');
    void overlay.offsetWidth; // restart the animation for back-to-back shakes
    overlay.classList.add('is-fx-shake');
    if (shakeTimer !== null) { clock.clearTimeout(shakeTimer); timers.delete(shakeTimer); } // a newer shake is never cut short by an older removal
    const id = clock.setTimeout(() => { timers.delete(id); shakeTimer = null; overlay.classList.remove('is-fx-shake'); }, ms);
    timers.add(id); shakeTimer = id;
  };
  const acquire = (): HTMLImageElement | null => {
    const hit = free.pop();
    if (hit) return hit;
    if (created >= capacity) return null; // pool exhausted: skip the sprite instead of growing
    created += 1;
    return el('img', 'mm-fx-particle', { alt: '', draggable: 'false', 'data-qa': 'marble-fx-particle' });
  };
  const spawn = (count: number, mix: readonly (readonly Asset[])[], spread: number, spreadRange: number): void => {
    for (let i = 0; i < count; i++) {
      const img = acquire();
      if (!img) return;
      const set = mix[i % mix.length] ?? STARS;
      const angle = ((i + clock.random()) / count) * TAU;
      const dist = spread + clock.random() * spreadRange;
      img.src = marbleAsset(set[Math.floor(clock.random() * set.length)] ?? set[0] ?? 'starParticle');
      img.style.setProperty('--mm-fx-dx', (Math.cos(angle) * dist).toFixed(3));
      img.style.setProperty('--mm-fx-dy', (Math.sin(angle) * dist).toFixed(3));
      img.style.setProperty('--mm-fx-rot', `${Math.round((clock.random() - 0.5) * 2 * SPIN_MAX)}deg`);
      img.style.setProperty('--mm-fx-size', (SIZE_MIN + clock.random() * SIZE_RANGE).toFixed(3));
      img.style.setProperty('--mm-fx-ms', `${cfg.particleLifeMs}ms`);
      add('front', img, 0);
      later(() => { img.remove(); free.push(img); }, cfg.particleLifeMs); // back to the pool after its life
    }
  };
  const drop = (qa: string): void => { back?.querySelector(`[data-qa="${qa}"]`)?.remove(); };
  const ribbon = (): void => {
    if (o.rarity !== 'rare' || front?.querySelector('[data-qa="marble-fx-ribbon"]')) return;
    add('front', fxEl('mm-fx-ribbon', 'marble-fx-ribbon', 'ribbonRare', cfg.nameSlamMs), 0);
  };
  return {
    tap(n) {
      const step = Math.min(n, cfg.eggTaps);
      shake(cfg.tapShakePx * step, cfg.eggTapShakeMs);
      spawn(cfg.chipsPerTap, [CHIPS], 0.15, CHIP_SPREAD);
      let dim = back?.querySelector<HTMLElement>('[data-qa="marble-fx-dim"]');
      if (!dim) { dim = fxEl('mm-fx-dim', 'marble-fx-dim'); add('back', dim, 0); }
      dim.dataset.step = String(step);
      let leak = back?.querySelector<HTMLElement>('[data-qa="marble-fx-leak"]');
      if (!leak) { leak = fxEl('mm-fx-leak', 'marble-fx-leak', 'raysGold'); add('back', leak, 0); }
      leak.dataset.step = String(step);
    },
    preBoom() { shake(cfg.boomShakePx, cfg.preBoomMs); },
    boom() {
      drop('marble-fx-dim'); drop('marble-fx-leak');
      add('front', fxEl('mm-fx-flash', 'marble-fx-flash', undefined, cfg.flashMs), cfg.flashMs);
      add('front', fxEl('mm-fx-shockwave', 'marble-fx-shockwave', 'shockwave', cfg.shockwaveMs), cfg.shockwaveMs);
      const rays = fxEl(`mm-fx-rays is-${o.rarity}`, 'marble-fx-rays', o.rarity === 'rare' ? 'raysPurple' : 'raysBlue', cfg.raysMs); // the fan keeps turning behind the skin until the reveal closes
      add('back', rays, 0);
      spawn(cfg.particleCount, MIX, BOOM_SPREAD_MIN, BOOM_SPREAD_RANGE);
      shake(cfg.boomShakePx * 2, cfg.boomShakeMs);
    },
    burst() {
      ribbon();
      if (o.rarity === 'rare') spawn(cfg.rareParticleBonus, BURST_MIX, BOOM_SPREAD_MIN, BOOM_SPREAD_RANGE);
    },
    settle() {
      for (const id of timers) clock.clearTimeout(id);
      timers.clear(); shakeTimer = null;
      for (const l of [back, front]) for (const n of Array.from(l?.children ?? [])) if (!(n as HTMLElement).matches('[data-qa="marble-fx-ribbon"], [data-qa="marble-fx-rays"]')) n.remove();
      free.length = 0; created = capacity; // detached sprites are never reused after a settle
     
      overlay.classList.remove('is-fx-shake');
      ribbon();
    },
    dispose() {
      for (const id of timers) clock.clearTimeout(id);
      timers.clear(); shakeTimer = null;
      back?.remove(); front?.remove(); back = front = null;
      free.length = 0;
      overlay.classList.remove('is-fx-shake');
    },
  };
}
