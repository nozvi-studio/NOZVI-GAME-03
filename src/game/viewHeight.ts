// D3-R7 adaptive canvas height maths: pure, imports only ./layout so the boot shell can use it without the game.
import { VIEW, WIDTH } from './layout';

export function viewHeight(vw: number, vh: number): number {
  if (!(vw > 0) || !(vh > 0)) return VIEW.minH;
  return Math.min(VIEW.maxH, Math.max(VIEW.minH, Math.round(WIDTH * vh / vw)));
}
