// ONB-R5 the poses of one moment of the intro. One frame can be filled again and again, so a running intro builds nothing new. No DOM.

/** The egg stands on (x, y). `lid` and `lift` in shares of its height `h`, look -1..1, `eyes` 0 closed .. 1 open. */
export interface EggPose {
  x: number; y: number; h: number; sx: number; sy: number; r: number;
  lid: number; lidR: number; lookX: number; lookY: number; eyes: number; lift: number;
}
/** `y` is the foot of the mango, `sq` its squash. */
export interface MangoPose { x: number; y: number; r: number; sq: number }
export interface AlertPose { scale: number }
export interface BlockPose { x: number; y: number; sq: number; face: 'angry' | 'wince' }
export interface PuffPose { x: number; roll: number; face: 'shock' | 'dazed' }
/** `k` 0..1 is the age of the cloud. */
export interface DustPose { x: number; k: number }
/** The mango on its way into the mouth: its middle, size and turn. */
export interface FlyingPose { x: number; y: number; scale: number; r: number }
export interface BurstPose { x: number; scale: number; alpha: number }

interface Actors {
  mango: MangoPose; alert: AlertPose; block: BlockPose; puff: PuffPose; dust: DustPose; flying: FlyingPose; burst: BurstPose;
}

/** An actor that is not on stage is null. */
export type IntroFrame = {
  /** How far the camera has gone, the shake of the ground, its zoom, the green light and the black over everything. */
  gone: number; quakeX: number; quakeY: number; zoom: number; glow: number; fade: number;
  readonly egg: EggPose;
  /** The objects the actors are written into. */
  readonly spare: Actors;
} & { [K in keyof Actors]: Actors[K] | null };

export function createIntroFrame(): IntroFrame {
  return {
    gone: 0, quakeX: 0, quakeY: 0, zoom: 1, glow: 0, fade: 0,
    egg: { x: 0, y: 0, h: 0, sx: 1, sy: 1, r: 0, lid: 0, lidR: 0, lookX: 1, lookY: 0, eyes: 1, lift: 0 },
    spare: {
      mango: { x: 0, y: 0, r: 0, sq: 1 }, alert: { scale: 0 }, block: { x: 0, y: 0, sq: 1, face: 'angry' },
      puff: { x: 0, roll: 0, face: 'shock' }, dust: { x: 0, k: 0 },
      flying: { x: 0, y: 0, scale: 1, r: 0 }, burst: { x: 0, scale: 1, alpha: 1 },
    },
    mango: null, alert: null, block: null, puff: null, dust: null, flying: null, burst: null,
  };
}

export function clearActors(f: IntroFrame): void {
  f.mango = f.alert = f.block = f.puff = f.dust = f.flying = f.burst = null;
}

export function putMango(f: IntroFrame, x: number, y: number, r: number, sq: number): void {
  const m = f.spare.mango;
  m.x = x;
  m.y = y;
  m.r = r;
  m.sq = sq;
  f.mango = m;
}

/** The egg at rest on (x, y): every scene starts from this and changes what moves. */
export function restEgg(f: IntroFrame, x: number, y: number, h: number): EggPose {
  const e = f.egg;
  e.x = x;
  e.y = y;
  e.h = h;
  e.sx = 1;
  e.sy = 1;
  e.r = 0;
  e.lid = 0;
  e.lidR = 0;
  e.lookX = 1;
  e.lookY = 0;
  e.eyes = 1;
  e.lift = 0;
  return e;
}
