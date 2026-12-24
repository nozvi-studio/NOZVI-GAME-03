import type Phaser from 'phaser';

// D3-R23 the press rule and button shape shared by every canvas button (HUD, widgets, debug page).
export interface Button { c: Phaser.GameObjects.Container; g: Phaser.GameObjects.Graphics | Phaser.GameObjects.Image;
  text: Phaser.GameObjects.Text; w: number; h: number; lip?: Phaser.GameObjects.Image }

type PressEvent = Phaser.Types.Input.EventData | undefined;
type PressArgs = [pointer: Phaser.Input.Pointer, localX: number, localY: number, event?: Phaser.Types.Input.EventData];
/**
 * Shared press rule: `action` fires on pointerup only if the pointerdown started on this target.
 * Handlers receive the Phaser event data; `stop` calls stopPropagation on down and up so objects below do not react.
 */
export function bindPress(c: Phaser.GameObjects.Container, onPress: (event?: PressEvent) => void,
  onRelease: (event?: PressEvent) => void, action: (event?: PressEvent) => void, stop = false): void {
  let pressed = false;
  c.on('pointerdown', (...[, , , event]: PressArgs) => { if (stop) event?.stopPropagation(); pressed = true; onPress(event); });
  c.on('pointerup', (...[, , , event]: PressArgs) => {
    if (stop) event?.stopPropagation();
    const go = pressed; pressed = false; onRelease(event); if (go) action(event);
  });
  c.on('pointerout', () => { pressed = false; onRelease(); });
}
