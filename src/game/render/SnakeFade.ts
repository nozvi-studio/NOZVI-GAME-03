// MEC-019-R7 the invulnerable blink of the snake.
/** A part of the snake on the board: its body layer, the head, a prop of the head. */
export interface FadePart { visible: boolean; alpha: number; setAlpha(alpha: number): unknown }
/** The texture the parts are drawn into (a Phaser RenderTexture). */
export interface FadeTarget {
  clear(): unknown;
  draw(parts: readonly FadePart[]): unknown;
  setAlpha(alpha: number): unknown;
  setVisible(visible: boolean): unknown;
}

/**
 * The snake is many overlapping shapes (beads, outlines, the head over the body). Alpha on each of them shows every
 * overlap as a round dot, so a faded frame draws the opaque parts once into one composite and fades that picture.
 */
export class SnakeFade {
  private target: FadeTarget | null = null;

  /** `create` makes the composite, hidden or not; it runs when the snake first fades, which most runs never do. */
  constructor(private readonly create: () => FadeTarget) {}

  /** Call it after the parts were drawn for this frame at alpha 1; on a faded frame they end at alpha 0. */
  apply(alpha: number, parts: readonly FadePart[]): void {
    if (alpha >= 1) {
      this.target?.setVisible(false);
      return;
    }
    const target = this.target ??= this.create();
    const shown = parts.filter(p => p.visible);
    target.clear();
    target.draw(shown);
    for (const p of shown) p.setAlpha(0);
    target.setAlpha(alpha);
    target.setVisible(true);
  }
}
