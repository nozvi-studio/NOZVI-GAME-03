// ONB-R5 draws the intro at one moment. Pure drawing: the canvas is scaled to INTRO_SIZE before, nothing is kept between two calls.
import type { IntroPicture } from '../../assets/introArt';
import { drawAlert, drawBlock, drawBurst, drawDust, drawFlying, drawMango, drawPuff } from './introActors';
import { drawEgg } from './introEgg';
import { createIntroFrame, INTRO_S, INTRO_SIZE, introFrame } from './introTime';
import { drawWorld } from './introWorld';

export type IntroPictures = Readonly<Record<IntroPicture, CanvasImageSource>>;

/** The point the camera zooms on. */
const PIVOT = { x: 168, y: 520 } as const;
/** Filled anew by every call, so a frame of the running intro builds no poses. */
const frame = createIntroFrame();

/** ONB-R6 the last picture without the egg: what stands behind the egg that the player taps. */
export function drawMarsh(g: CanvasRenderingContext2D, pictures: IntroPictures): void {
  const f = introFrame(INTRO_S, frame);
  drawWorld(g, pictures.bg, f.gone, f.glow);
}

/** `t` in seconds, 0 to INTRO_S; later moments show the last one. */
export function drawIntro(g: CanvasRenderingContext2D, pictures: IntroPictures, t: number): void {
  const f = introFrame(t, frame);
  g.save();
  g.translate(f.quakeX, f.quakeY);
  g.translate(PIVOT.x, PIVOT.y);
  g.scale(f.zoom, f.zoom);
  g.translate(-PIVOT.x, -PIVOT.y);
  drawWorld(g, pictures.bg, f.gone, f.glow);
  // Back to front; a scene only fills the ones it has.
  if (f.mango) drawMango(g, pictures, f.mango);
  if (f.block) drawBlock(g, pictures, f.block);
  if (f.dust) drawDust(g, f.dust);
  if (f.puff) drawPuff(g, pictures, f.puff);
  drawEgg(g, pictures, f.egg);
  if (f.alert) drawAlert(g, f.alert);
  if (f.flying) drawFlying(g, pictures, f.flying);
  if (f.burst) drawBurst(g, pictures, f.burst);
  g.restore();
  if (f.fade <= 0) return;
  g.save();
  g.fillStyle = `rgba(4, 27, 32, ${f.fade})`;
  g.fillRect(0, 0, INTRO_SIZE.w, INTRO_SIZE.h);
  g.restore();
}
