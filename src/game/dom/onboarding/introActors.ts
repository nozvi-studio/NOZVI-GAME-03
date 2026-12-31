// ONB-R5 what else is on stage in the intro: the mango, the block, the puff, the dust, the mango in flight, the burst and the "!".
import { FONT_UI } from '../../uiTokens';
import { BASE, outQ } from './introBase';
import type { AlertPose, BlockPose, BurstPose, DustPose, FlyingPose, MangoPose, PuffPose } from './introFrame';
import { oval } from './introWorld';
import type { IntroPictures } from './introDraw';

/** Crops of the rig atlases: x, y, width, height. */
const FENCE_BODY = [6, 6, 84, 112] as const;
const FENCE_FACE = { angry: [75, 124, 65, 54], wince: [361, 187, 65, 54] } as const;
const ROCK_BODY = [575, 6, 138, 140] as const;
const ROCK_FACE = { shock: [775, 193, 90, 78], dazed: [583, 193, 90, 78] } as const;
type Crop = readonly [number, number, number, number];

const DUST_SIDES = [-1, 1] as const;
const DUST_BALLS = [0, 1, 2] as const;

/** A picture or a crop of it, `w` x `h`, around the origin. */
function centred(g: CanvasRenderingContext2D, image: CanvasImageSource, w: number, h: number, crop?: Crop): void {
  if (crop) g.drawImage(image, crop[0], crop[1], crop[2], crop[3], -w / 2, -h / 2, w, h);
  else g.drawImage(image, -w / 2, -h / 2, w, h);
}

export function drawMango(g: CanvasRenderingContext2D, pictures: IntroPictures, { x, y, r, sq }: MangoPose): void {
  oval(g, x, BASE + 1, 26, 5, 'rgba(2, 34, 36, .3)');
  const shine = g.createRadialGradient(x, y - 28, 4, x, y - 28, 62);
  shine.addColorStop(0, 'rgba(255, 222, 110, .6)');
  shine.addColorStop(1, 'rgba(255, 222, 110, 0)');
  g.fillStyle = shine;
  g.fillRect(x - 70, y - 98, 140, 140);
  g.save();
  g.translate(x, y - 29);
  g.rotate(r);
  g.scale(1 / sq, sq);
  centred(g, pictures.mango, 84, 63);
  g.restore();
}

export function drawBlock(g: CanvasRenderingContext2D, pictures: IntroPictures, { x, y, sq, face }: BlockPose): void {
  oval(g, x, BASE + 1, 34, 6, 'rgba(2, 34, 36, .35)');
  g.save();
  g.translate(x, y);
  g.scale(1 / Math.sqrt(sq), sq);
  const [bx, by, bw, bh] = FENCE_BODY, [fx, fy, fw, fh] = FENCE_FACE[face];
  g.drawImage(pictures.fence, bx, by, bw, bh, -30, -80, 60, 80);
  g.drawImage(pictures.fence, fx, fy, fw, fh, -25, -57, 50, 42);
  g.restore();
}

export function drawPuff(g: CanvasRenderingContext2D, pictures: IntroPictures, { x, roll, face }: PuffPose): void {
  const y = BASE - 42;
  const haze = g.createRadialGradient(x, y, 20, x, y, 78);
  haze.addColorStop(0, 'rgba(232, 214, 255, .5)');
  haze.addColorStop(1, 'rgba(232, 214, 255, 0)');
  g.fillStyle = haze;
  g.fillRect(x - 80, y - 80, 160, 160);
  oval(g, x, BASE + 1, 36, 6, 'rgba(2, 34, 36, .35)');
  g.save();
  g.translate(x, y);
  g.rotate(roll);
  centred(g, pictures.rock, 92, 93, ROCK_BODY);
  g.restore();
  g.save();
  g.translate(x, y);
  g.rotate(Math.sin(roll) * .2); // the face only rocks, it does not roll
  centred(g, pictures.rock, 61, 53, ROCK_FACE[face]);
  g.restore();
}

/** Three balls of dust to each side of what has just landed. */
export function drawDust(g: CanvasRenderingContext2D, { x, k }: DustPose): void {
  const colour = `rgba(226, 246, 226, ${.75 * (1 - k)})`, shrink = 1 - k * .6;
  for (const side of DUST_SIDES) {
    for (const n of DUST_BALLS) {
      oval(g, x + side * (24 + n * 9 + 34 * outQ(k)), BASE - 5 - n * 5 - 9 * k, (9 - n * 2) * shrink, (8 - n * 2) * shrink, colour);
    }
  }
}

/** A sign, not a text to translate. */
export function drawAlert(g: CanvasRenderingContext2D, { scale }: AlertPose): void {
  g.save();
  g.translate(166, BASE - 198);
  g.scale(scale, scale);
  g.font = `900 58px ${FONT_UI}`;
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.lineWidth = 10;
  g.strokeStyle = '#0a3e44';
  g.strokeText('!', 0, 0);
  g.fillStyle = '#ffd83d';
  g.fillText('!', 0, 0);
  g.restore();
}

export function drawFlying(g: CanvasRenderingContext2D, pictures: IntroPictures, { x, y, scale, r }: FlyingPose): void {
  g.save();
  g.translate(x, y);
  g.rotate(r);
  centred(g, pictures.mango, 84 * scale, 63 * scale);
  g.restore();
}

export function drawBurst(g: CanvasRenderingContext2D, pictures: IntroPictures, { x, scale, alpha }: BurstPose): void {
  g.save();
  g.translate(x, BASE - 140);
  g.globalAlpha *= alpha;
  centred(g, pictures.burst, 219 * scale, 172 * scale);
  g.restore();
}
