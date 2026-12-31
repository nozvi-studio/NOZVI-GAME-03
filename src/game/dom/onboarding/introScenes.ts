// ONB-R5 the three scenes of the intro: the mango drops, the chase, the bite. Each writes the actors it has on stage. No DOM.
import { arc, back, BASE, clamp, gone, inQ, INTRO_EGG, INTRO_S, io, lerp, outQ, seg, TIMES } from './introBase';
import { putMango, restEgg, type IntroFrame } from './introFrame';

const EGG_H = 158;
/** Where the egg is in the first two scenes. */
const EGG_X = 112;

/** Height in shares of a hop that repeats every `len` seconds. */
const hopY = (t: number, len: number): number => arc((t % len) / len);
/** The squash of that hop at the ground. */
const hopSq = (t: number, len: number): number => 1 - .16 * Math.max(0, 1 - hopY(t, len) * 4) + .07 * hopY(t, len);

/** Scene 1: the mango falls, the egg lifts its lid, sees it and hops while it gets away. */
export function meetScene(f: IntroFrame, t: number): void {
  const fall = seg(t, .45, .95), bounce = seg(t, .95, 1.3), away = seg(t, 2.3, 2.85), excited = seg(t, 1.8, 2.3);
  if (t > .45) {
    const height = fall < 1 ? (1 - inQ(fall)) * 560 : 34 * arc(bounce);
    const sq = fall >= 1 && bounce < 1 ? 1 - .2 * (1 - bounce) * Math.cos(bounce * 9) : 1;
    putMango(f, lerp(262, 420, away), BASE - height - 60 * arc(away), .12 * Math.sin(t * 5) + away * .8, sq);
  }
  const lid = .25 * back(seg(t, 1.12, 1.42)), hopping = excited > 0 && excited < 1;
  const e = restEgg(f, EGG_X, BASE, EGG_H);
  e.sx = 1 + .015 * Math.sin(t * 4);
  e.sy = hopping ? hopSq(t - 1.8, .25) : 1 - .015 * Math.sin(t * 4);
  e.r = t > .95 && t < 1.15 ? .05 * Math.sin(t * 60) : 0; // the mango hits the ground
  e.lid = Math.max(0, lid);
  e.lidR = -.1 * clamp(lid * 8);
  e.lookY = t < 1.62 ? -.2 : .1;
  e.eyes = t > 1.62 && t < 1.72 ? .1 : 1; // a blink
  e.lift = hopping ? hopY(t - 1.8, .25) * .14 : 0;
  if (t > 1.45 && t < 2.35) {
    f.spare.alert.scale = back(seg(t, 1.45, 1.65));
    f.alert = f.spare.alert;
  }
}

const BLOCK_X = 254, BLOCK_LANDS = 3.5;
/** The puff rolls at this speed and is under the egg at `PUFF_UNDER_S`. */
const PUFF_SPEED = 420, PUFF_UNDER_S = 5.36;

/** The block falls in front of the egg, then stays where it is while the ground moves. */
function chaseBlock(f: IntroFrame, t: number): void {
  const fall = seg(t, 3.22, BLOCK_LANDS), x = BLOCK_X - (gone(t) - gone(BLOCK_LANDS));
  if (t > 3.22 && x > -50) {
    const b = f.spare.block;
    b.x = fall < 1 ? BLOCK_X : x;
    b.y = BASE - (1 - inQ(fall)) * 620;
    b.sq = fall < 1 ? 1.12 : 1 - .24 * Math.max(0, 1 - seg(t, BLOCK_LANDS, 3.72));
    b.face = t > 4.03 ? 'wince' : 'angry';
    f.block = b;
  }
  const age = seg(t, BLOCK_LANDS, 3.95);
  if (age > 0 && age < 1) {
    f.spare.dust.x = x;
    f.spare.dust.k = age;
    f.dust = f.spare.dust;
  }
}

function chasePuff(f: IntroFrame, t: number): void {
  const x = 110 + (PUFF_UNDER_S - t) * PUFF_SPEED;
  if (x >= 420 || x <= -60) return;
  const p = f.spare.puff;
  p.x = x;
  p.roll = -(t - 4) * 7;
  p.face = t > 5.3 ? 'dazed' : 'shock';
  f.puff = p;
}

/** Runs behind the mango, starts at the block and jumps over it, then over the puff. */
function chaseEgg(f: IntroFrame, t: number): void {
  const first = seg(t, 3.66, 4.42), second = seg(t, 5.06, 5.66);
  /** 0..1 inside one of the two big jumps, else 0. */
  const jump = first > 0 && first < 1 ? first : second > 0 && second < 1 ? second : 0;
  const scare = t > BLOCK_LANDS && t < 3.66, runY = hopY(t - TIMES.run, .27), runSq = hopSq(t - TIMES.run, .27);
  const e = restEgg(f, EGG_X, BASE, EGG_H);
  if (jump) {
    const stretch = Math.sin(jump * 6.3);
    e.lift = arc(jump) * .92;
    e.sy = 1 + .1 * stretch;
    e.sx = 1 - .06 * stretch;
    e.r = lerp(-.24, .22, jump);
    e.lid = .25 + .11 * arc(jump);
    e.lidR = -.13;
    e.lookX = .5;
    e.lookY = 1;
    return;
  }
  e.lift = scare ? 0 : runY * .13;
  e.sy = scare ? .84 : runSq;
  e.sx = scare ? 1.12 : 2 - runSq;
  e.r = .07;
  e.lid = scare ? .28 : .24 + .02 * runY;
  e.lidR = -.1;
  e.lookY = scare ? -1 : 0;
}

/** Scene 2: the egg chases the mango. */
export function chaseScene(f: IntroFrame, t: number): void {
  const x = lerp(420, 290, outQ(seg(t, TIMES.run, TIMES.run + .6)));
  putMango(f, x, BASE - 30 * hopY(t + .1, .44), .2 * Math.sin(t * 9), hopSq(t + .1, .44));
  chaseBlock(f, t);
  chasePuff(f, t);
  chaseEgg(f, t);
}

/** The leap at the mango starts this long after the camera stops, just before the scene changes. */
const LEAP_AFTER_S = .28;

/** Scene 3: the egg jumps at the mango, eats it, then comes to the middle and grows. */
export function biteScene(f: IntroFrame, t: number): void {
  const { bite, big, stop } = TIMES;
  const jump = seg(t, stop + LEAP_AFTER_S, bite), chewing = seg(t, bite, bite + .5), grow = io(seg(t, bite + .2, big));
  const x = lerp(lerp(EGG_X, 218, io(jump)), INTRO_EGG.x, grow), h = lerp(EGG_H, INTRO_EGG.h, grow);
  const chew = chewing > 0 && chewing < 1 ? 1 - .3 * Math.exp(-chewing * 5) * Math.cos(chewing * 20) : 1;
  const open = outQ(clamp(jump * 1.6)), shut = seg(t, bite, bite + .16), eating = seg(t, bite - .24, bite);
  const lift = arc(jump * .92) * .72;
  if (eating <= 0) putMango(f, 258, BASE, .08 * Math.sin(t * 30), 1);
  const e = restEgg(f, x, lerp(BASE, INTRO_EGG.y, grow), h);
  e.lift = jump < 1 ? lift : 0;
  e.r = jump < 1 ? lerp(-.2, .2, jump) : .05 * Math.sin(t * 34) * seg(t, big - .1, big) * (1 - .7 * seg(t, INTRO_S - .2, INTRO_S));
  e.sy = jump < 1 ? 1.05 : chew;
  e.sx = jump < 1 ? .97 : 2 - chew;
  e.lid = jump < 1 ? lerp(.25, .5, open) : .5 * (1 - inQ(shut));
  e.lidR = -.5 * open * (1 - shut);
  e.lookY = .5;
  if (eating > 0 && eating < 1) {
    const m = f.spare.flying;
    m.x = lerp(258, x, eating);
    m.y = lerp(BASE - 29, BASE - EGG_H * .78 - lift * EGG_H, outQ(eating));
    m.scale = 1 - .55 * eating;
    m.r = eating * 2;
    f.flying = m;
  }
  if (chewing > .2 && chewing < .9) {
    const b = f.spare.burst;
    b.x = x;
    b.scale = .6 + .7 * outQ(chewing);
    b.alpha = 1 - (chewing - .2) / .7;
    f.burst = b;
  }
}
