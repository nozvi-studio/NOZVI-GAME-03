// P3a-R2 plays orbPullModel with the pictures of the orb's own rig page; nothing is drawn while that page is missing.
import type Phaser from 'phaser';
import { rigFilePrefix } from '../assets/rigCache';
import { cubicOut } from '../motion/curves';
import { WIDTH } from '../layout';
import { d3 } from '../ui/layout';
import { pullFrame, PULL_TRAIL, type OrbPullTiming } from './orbPullModel';
import type { Pt } from './types';

const PAGE = `${rigFilePrefix('rig/orb')}page:orb.webp`;
/** Regions of public/rigs/orb/orb.atlas: x, y, width, height. */
const REGION = { glow: [2, 2, 497, 497], pulse_ring: [501, 2, 465, 465], body: [524, 501, 129, 129], star: [655, 501, 101, 102] } as const;
type Region = keyof typeof REGION;
/** Sizes in D3 px. */
const SIZE = { orb: 20, halo: 44, trail: 28, ringFrom: 20, ringTo: 66, land: 70, star: 13, starsX: 26, starsY: 22 } as const;
const ALPHA = { halo: 0.7, land: 0.8 } as const;
const STARS = 4, STAR_TURN = 0.6, RING_MS_PER_LIFT = 3;

export function playOrbPull(scene: Phaser.Scene, from: Pt, to: Pt, t: OrbPullTiming, depth: number, onLand: () => void): void {
  if (!scene.textures.exists(PAGE)) { onLand(); return; }
  const page = scene.textures.get(PAGE);
  for (const [name, [x, y, w, h]] of Object.entries(REGION)) if (!page.has(name)) page.add(name, 0, x, y, w, h);
  const make = (r: Region, at: Pt): Phaser.GameObjects.Image => scene.add.image(at.x, at.y, PAGE, r).setDepth(depth).setVisible(false);
  const size = (o: Phaser.GameObjects.Image, px: number, alpha: number): void => { o.setVisible(true).setDisplaySize(d3(px), d3(px)).setAlpha(alpha); };
  const tail = Array.from({ length: PULL_TRAIL }, () => make('glow', from));
  const ring = make('pulse_ring', from), halo = make('glow', from), orb = make('body', from), land = make('glow', to);
  const stars = Array.from({ length: STARS }, () => make('star', to));
  const flying = [...tail, halo, orb], all = [...flying, ring, land, ...stars];
  let landed = false;
  const draw = (ms: number): void => {
    const f = pullFrame(ms, from, to, WIDTH, t), r = Math.min(1, ms / (t.liftMs * RING_MS_PER_LIFT));
    size(ring, SIZE.ringFrom + (SIZE.ringTo - SIZE.ringFrom) * cubicOut(r), 1 - r);
    f.trail.forEach((d, i) => size(tail[i]!.setPosition(d.x, d.y), SIZE.trail * d.scale, d.alpha));
    if (f.orb) {
      size(halo.setPosition(f.orb.x, f.orb.y), SIZE.halo, ALPHA.halo);
      size(orb.setPosition(f.orb.x, f.orb.y), SIZE.orb * f.orb.scale, 1);
    }
    if (f.land === null) return;
    if (!landed) {
      landed = true;
      for (const o of flying) o.setVisible(false);
      onLand();
    }
    const k = f.land, out = cubicOut(k);
    size(land, SIZE.land, ALPHA.land * (1 - k));
    stars.forEach((s, i) => {
      const a = i * 2 * Math.PI / STARS + STAR_TURN;
      size(s.setPosition(to.x + Math.cos(a) * d3(SIZE.starsX) * out, to.y + Math.sin(a) * d3(SIZE.starsY) * out).setRotation(k), SIZE.star * (1 - k), 1 - k * k);
    });
  };
  const total = t.pullMs + t.landMs;
  draw(0);
  scene.tweens.addCounter({ from: 0, to: total, duration: total, onUpdate: tween => { draw(tween.getValue() ?? total); },
    onComplete: () => { for (const o of all) o.destroy(); } });
}
