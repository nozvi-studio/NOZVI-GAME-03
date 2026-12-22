// FRAME-R1 the portrait column the game canvas occupies (Phaser Scale.FIT of WIDTH x viewHeight), so the boot shell matches it.
import { WIDTH } from '../layout';
import { viewHeight } from '../viewHeight';

/** FRAME-R1 column width in CSS px: the full width on a portrait phone, the canvas column on a landscape window. */
export function frameWidth(w: number, h: number): number {
  return Math.min(w, h * WIDTH / viewHeight(w, h));
}
