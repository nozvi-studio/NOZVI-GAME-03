// ONB-R5 the egg of the intro: whole while closed; else its bottom, the eyes in the gap and the lid above.
import type { EggPose } from './introFrame';
import { oval } from './introWorld';
import type { IntroPictures } from './introDraw';

const DARK = '#0c2b3e';
const SIDES = [-1, 1] as const;

/** One eye at (x, y) with radius `er`; a closed one is a line. */
function eye(g: CanvasRenderingContext2D, pose: EggPose, x: number, y: number, er: number): void {
  const { eyes, lookX, lookY, h } = pose;
  if (eyes < .2) {
    g.strokeStyle = '#fff';
    g.lineWidth = h * .018;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - er * .8, y);
    g.lineTo(x + er * .8, y);
    g.stroke();
    return;
  }
  const px = x + lookX * er * .3, py = y + lookY * er * .3;
  oval(g, x, y, er, er * eyes, '#fff');
  oval(g, px, py, er * .66, er * .7 * eyes, '#2b2a72');
  oval(g, px - er * .2, py - er * .26 * eyes, er * .24, er * .24 * eyes, '#fff');
  oval(g, px + er * .22, py + er * .2 * eyes, er * .12, er * .12, '#fff');
}

/** The open egg, around its foot: `w` x `F` is the size of its picture, `top` the upper edge. */
function openEgg(g: CanvasRenderingContext2D, pictures: IntroPictures, pose: EggPose, w: number, F: number, top: number): void {
  const { lid } = pose, rim = top + F * .362;
  g.fillStyle = DARK;
  g.beginPath();
  g.ellipse(0, rim, w * .335, F * .03 + lid * F * .8, 0, Math.PI, 0);
  g.fill();
  g.drawImage(pictures.bottom, -w / 2, top, w, F);
  oval(g, 0, rim, w * .325, F * .036, DARK);
  const y = rim + F * .012 - Math.min(lid, .3) * F * .36, er = Math.min(F * .062, lid * F * .5);
  for (const side of SIDES) eye(g, pose, side * w * .155, y, er);
  g.save();
  g.translate(w * .3, top + F * .44 - lid * F); // the lid turns on its right edge
  g.rotate(pose.lidR);
  g.drawImage(pictures.top, -w * .8, -F * .44, w, F);
  g.restore();
}

export function drawEgg(g: CanvasRenderingContext2D, pictures: IntroPictures, pose: EggPose): void {
  const { x, y, h, lift } = pose, shade = 1 - lift * .4;
  oval(g, x, y + 1, h * .3 * shade, h * .045 * shade, 'rgba(2, 34, 36, 0.4)');
  g.save();
  g.translate(x, y - lift * h);
  g.rotate(pose.r);
  g.scale(pose.sx, pose.sy);
  const F = h / .769, w = F * .8, top = -F * .884; // the picture has a margin around the egg
  if (pose.lid <= .004) g.drawImage(pictures.whole, -w / 2, top, w, F);
  else openEgg(g, pictures, pose, w, F, top);
  g.restore();
}
