// MM-R58..R61 / MM-R62 / MM-R65 / MM-R66 transient VFX for the Mystery reveal: landing beat, tap build-up, white-hot pre-BOOM, BOOM, colour burst (sparkle ring, golden Rare path). DOM + CSS only (transform / opacity), one particle pool, no Phaser.
import { marbleAsset, type MARBLE_ASSETS } from '../../marble/marbleAssets';
import type { MotionClock } from '../clock';
import { el } from '../screens/screenParts';

export interface EggFxCfg {
  tapShakePx: number; boomShakePx: number; chipsPerTap: number; preBoomMs: number; flashMs: number; shockwaveMs: number; raysMs: number;
  particleCount: number; particleLifeMs: number; boomShakeMs: number; nameSlamMs: number; rareParticleBonus: number; eggTaps: number; eggTapShakeMs: number;
  landFlashMs: number; landBeamMs: number; landRaysMs: number; landShakePx: number; landShakeMs: number; landMarbleMs: number; // MM-R62 landing beat
  sparkleCount: number; sparkleLifeMs: number; // MM-R63 sparkle ring
  whiteHotMs: number; doubleShockDelayMs: number; confettiCount: number; confettiMs: number; rareTapSparks: number; rareBoomShakePx: number; // MM-R65 golden Rare path
}
export type EggFxTuning = Omit<EggFxCfg, 'eggTaps' | 'eggTapShakeMs'>; // the `ui.marble` keys the reveal passes through
export type EggFxRarity = 'common' | 'rare';
export interface EggFx {
  landing(origin: { x: number; y: number } | null): void; // MM-R62 pocket flash, beam, purple rays, marble above the flash, short shake
  tap(n: number): void; // MM-R58 one tap: shake (stronger each tap), chips from the crack, ray leak grows, backdrop dims a step
  preBoom(): void; // MM-R59 hard shake while the egg glows white-hot (Rare: full-screen white overlay, MM-R65)
  boom(): void; // MM-R59 flash + shockwave + rarity ray fan + particle burst + strong shake
  anchor(p: { x: number; y: number }): void; // META3-R43 move the rays / glow / rings to the egg (or revealed head) centre, in layer pixels
  burst(): void; // MM-R60 / MM-R63 colour burst: sparkle ring, RARE ribbon, gold radial burst confetti and extra particles for a rare skin
  relayout(origin: { x: number; y: number } | null): void; // MM-R41 the screen was resized: re-measure the slot, move the pocket anchor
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
const SPARKS: readonly Asset[] = ['spark1', 'spark2', 'sparkle', 'twinkle1']; // MM-R63 ring sparkles
const RING_MIN = 0.75; // MM-R63 ring radius >= 0.75 slot-widths (>= 140 px on a 360 px phone)
const RING_RANGE = 0.45;
const BURST_MIX: readonly (readonly Asset[])[] = [STARS, CONFETTI];

export function createEggFx(o: { overlay: HTMLElement; spot: HTMLElement; clock: MotionClock; cfg: EggFxCfg; rarity: EggFxRarity; owned?: boolean; ribbon?: boolean }): EggFx {
  const { overlay, spot, clock, cfg } = o;
  const timers = new Set<number>();
  const free: HTMLImageElement[] = [];
  let created = 0;
  const capacity = cfg.particleCount + cfg.rareParticleBonus + cfg.chipsPerTap * cfg.eggTaps + cfg.sparkleCount + cfg.confettiCount + cfg.rareTapSparks * (cfg.eggTaps * (cfg.eggTaps + 1)) / 2; // MM-R61 one pool: BOOM burst + rare bonus + chips + sparkle ring + confetti + Rare tap sparks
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
    setPocket(node);
    if (kind === 'back') { back = node; overlay.insertBefore(node, overlay.firstChild); } else { front = node; overlay.appendChild(node); }
    return node;
  };
  let light: { x: number; y: number } | null = null; // META3-R43 the egg / head centre, set every frame by the reveal; it wins over the slot centre
  const aim = (l: HTMLElement | null): void => { if (l && light) { l.style.setProperty('--mm-fx-x', `${light.x}px`); l.style.setProperty('--mm-fx-y', `${light.y}px`); } };
  // the slot centre and width in layer pixels; the sprites position from these variables (zero sized in a test DOM: the CSS fallback applies)
  const place = (): void => {
    if (!metrics) {
      const s = spot.getBoundingClientRect(), r = overlay.getBoundingClientRect();
      if (s.width <= 0) { aim(back); aim(front); return; }
      const k = overlay.offsetWidth > 0 ? r.width / overlay.offsetWidth : 1; // the UI host scales the stage: convert on-screen pixels to layout pixels
      metrics = { x: (s.left - r.left + s.width / 2) / k, y: (s.top - r.top + s.height / 2) / k, s: s.width / k };
    }
    for (const l of [back, front]) {
      l?.style.setProperty('--mm-fx-x', `${metrics.x}px`);
      l?.style.setProperty('--mm-fx-y', `${metrics.y}px`);
      l?.style.setProperty('--mm-fx-s', `${metrics.s}px`);
      aim(l);
    }
  };
  let pocket: { x: number; y: number } | null = null; // MM-R62 the Mystery pocket centre; each layer gets it as --mm-pk-x / --mm-pk-y
  const origin = (p: { x: number; y: number } | null): void => { pocket = p; for (const l of [back, front]) setPocket(l); };
  const setPocket = (l: HTMLElement | null): void => { if (l && pocket) { l.style.setProperty('--mm-pk-x', `${pocket.x}px`); l.style.setProperty('--mm-pk-y', `${pocket.y}px`); } };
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
  const spawn = (count: number, mix: readonly (readonly Asset[])[], spread: number, spreadRange: number, o2: { kind?: 'ring' | 'confetti'; where?: 'back' | 'front'; life?: number } = {}): void => {
    const life = o2.life ?? cfg.particleLifeMs;
    for (let i = 0; i < count; i++) {
      const img = acquire();
      if (!img) return;
      const set = mix[i % mix.length] ?? STARS;
      const angle = o2.kind === 'confetti' ? -Math.PI * ((i + clock.random()) / count) : ((i + clock.random()) / count) * TAU; // confetti bursts up from the skin centre, then falls
      const dist = spread + clock.random() * spreadRange;
      img.className = `mm-fx-particle${o2.kind ? ` is-${o2.kind}` : ''}`;
      img.src = marbleAsset(set[Math.floor(clock.random() * set.length)] ?? set[0] ?? 'starParticle');
      img.style.setProperty('--mm-fx-dx', (Math.cos(angle) * dist).toFixed(3));
      img.style.setProperty('--mm-fx-dy', (Math.sin(angle) * dist).toFixed(3));
      img.style.setProperty('--mm-fx-rot', `${Math.round((clock.random() - 0.5) * 2 * SPIN_MAX)}deg`);
      img.style.setProperty('--mm-fx-size', (SIZE_MIN + clock.random() * SIZE_RANGE).toFixed(3));
      img.style.setProperty('--mm-fx-x0', `${(clock.random() * 100).toFixed(1)}%`); // confetti rains from a random column
      img.style.setProperty('--mm-fx-ms', `${life}ms`);
      add(o2.where ?? 'front', img, 0);
      later(() => { img.remove(); free.push(img); }, life); // back to the pool after its life
    }
  };
  // MM-R63 sparkle ring: sparks start on a ring >= RING_MIN slot-widths from the skin centre (never over the skin) and drift outward
  const ring = (count: number, life: number, where: 'back' | 'front' = 'front'): void => spawn(count, [SPARKS], RING_MIN, RING_RANGE, { kind: 'ring', where, life });
  const drop = (qa: string): void => { back?.querySelector(`[data-qa="${qa}"]`)?.remove(); };
  const ribbon = (): void => {
    if (o.rarity !== 'rare' || o.owned || o.ribbon === false || front?.querySelector('[data-qa="marble-fx-ribbon"]')) return;
    const wrap = fxEl('mm-fx-ribbon', 'marble-fx-ribbon', undefined, cfg.nameSlamMs + cfg.nameSlamMs); // the wrapper stays centred; only the art animates
    wrap.appendChild(el('img', 'mm-fx-ribbon-art', { src: marbleAsset('ribbonRare'), alt: '', draggable: 'false' }));
    add('front', wrap, 0); // MM-R65 clear of the skin and below the header band
  };
  const white = (): HTMLElement | null => front?.querySelector<HTMLElement>('[data-qa="marble-fx-white"]') ?? null;
  const rare = o.rarity === 'rare';
  const WAVE_RING = ['mm-fx-shockwave', 'marble-fx-shockwave', 'shockwave' as Asset] as const;
  const WAVE_CORE = ['mm-fx-shockcore', 'marble-fx-shockcore', undefined] as const;
  const wave = (delay: number, parts: readonly (readonly [string, string, Asset | undefined])[]): void => {
    for (const [cls, qa, src] of parts) {
      const n = fxEl(cls, qa, src, cfg.shockwaveMs);
      n.style.setProperty('--mm-fx-delay', `${delay}ms`);
      add('back', n, cfg.shockwaveMs + delay);
    }
  };
  return {
    relayout(p) { metrics = null; place(); if (p) origin(p); },
    landing(p) {
      origin(p);
      add('front', fxEl('mm-fx-pflash', 'marble-fx-pocket-flash', undefined, cfg.landFlashMs), cfg.landFlashMs);
      add('front', fxEl('mm-fx-pglow', 'marble-fx-pocket-glow', undefined, cfg.landFlashMs), cfg.landFlashMs);
      add('front', fxEl('mm-fx-marble', 'marble-fx-marble', 'marble', cfg.landMarbleMs), cfg.landMarbleMs); // MM-R68 the marble stays above the pocket flash for the first ~150 ms
      add('back', fxEl('mm-fx-beam', 'marble-fx-beam', undefined, cfg.landBeamMs), cfg.landBeamMs);
      add('back', fxEl('mm-fx-rays is-land', 'marble-fx-land-rays', 'raysPurple', cfg.landRaysMs), cfg.landRaysMs);
      shake(cfg.landShakePx, cfg.landShakeMs);
    },
    tap(n) {
      const step = Math.min(n, cfg.eggTaps);
      shake(cfg.tapShakePx * step, cfg.eggTapShakeMs);
      spawn(cfg.chipsPerTap, [CHIPS], 0.15, CHIP_SPREAD);
      if (rare) ring(cfg.rareTapSparks * step, cfg.eggTapShakeMs + cfg.eggTapShakeMs); // MM-R65 each tap adds sparks (and below, more gold rays)
      let dim = back?.querySelector<HTMLElement>('[data-qa="marble-fx-dim"]');
      if (!dim) { dim = fxEl('mm-fx-dim', 'marble-fx-dim'); add('back', dim, 0); }
      dim.dataset.step = String(step);
      let leak = back?.querySelector<HTMLElement>('[data-qa="marble-fx-leak"]');
      if (!leak) { leak = fxEl('mm-fx-leak', 'marble-fx-leak', 'raysGold'); add('back', leak, 0); }
      leak.dataset.step = String(step);
    },
    preBoom() {
      shake(cfg.boomShakePx, cfg.preBoomMs);
      if (rare && !white()) { // MM-R65 full-screen white-hot overlay: fades in over whiteHotMs at the end of the pre-BOOM, max .92
        const w = fxEl('mm-fx-white', 'marble-fx-white', undefined, cfg.whiteHotMs);
        w.style.setProperty('--mm-fx-delay', `${Math.max(0, cfg.preBoomMs - cfg.whiteHotMs)}ms`);
        add('front', w, 0);
      }
    },
    boom() {
      drop('marble-fx-dim'); drop('marble-fx-leak');
      const w = white();
      if (w) { w.classList.add('is-out'); w.style.setProperty('--mm-fx-ms', `${cfg.flashMs}ms`); later(() => w.remove(), cfg.flashMs); } // the white overlay fades out as the BOOM goes off
      else add('front', fxEl('mm-fx-flash', 'marble-fx-flash', undefined, cfg.flashMs), cfg.flashMs);
      wave(0, [WAVE_CORE, WAVE_RING]);
      if (rare) wave(cfg.doubleShockDelayMs, [WAVE_CORE, WAVE_RING]); // MM-R65 double shockwave
      if (!o.owned) add('back', fxEl(`mm-fx-rays is-spinning is-${o.rarity}`, 'marble-fx-rays', rare ? 'raysGold' : 'raysBlue', cfg.raysMs), 0); // the fan keeps turning behind the skin until the reveal closes (a duplicate: a soft halo only)
      if (rare && !o.owned) add('back', fxEl('mm-fx-rays is-spinning is-rare is-counter', 'marble-fx-rays', 'raysPurple', cfg.raysMs), 0); // counter-rotating second fan
      spawn(cfg.particleCount, MIX, BOOM_SPREAD_MIN, BOOM_SPREAD_RANGE);
      shake(rare ? cfg.rareBoomShakePx : cfg.boomShakePx * 2, cfg.boomShakeMs);
    },
    anchor(p) { light = p; aim(back); aim(front); },
    burst() {
      if (o.owned) return; // MM-R64 a duplicate has no sparkle ring, ribbon or confetti: the coins carry it
      ribbon();
      ring(cfg.sparkleCount, cfg.sparkleLifeMs, 'back'); // MM-R63 sparkle ring behind the skin
      if (rare) {
        spawn(cfg.rareParticleBonus, BURST_MIX, BOOM_SPREAD_MIN, BOOM_SPREAD_RANGE);
        spawn(cfg.confettiCount, [CONFETTI], 0.5, 0.7, { kind: 'confetti', where: 'back', life: cfg.confettiMs }); // MM-R65 confetti rain behind the skin
      }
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
