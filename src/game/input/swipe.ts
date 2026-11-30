import Phaser from 'phaser';
import { BOARD } from '../layout';
import type { GameScene } from '../scenes/GameScene';
import { createDoubleTap, type DoubleTap } from './doubleTap';
import { swipeDir, swipePoint, swipeThreshold } from './swipeMath';

/** PAD-R1/R2 prototype options: extra zones that may start a swipe (the swipe pad) and the double-tap skill hook. */
export interface SwipeOptions {
  extraZones?: readonly Phaser.GameObjects.Zone[];
  onDoubleTap?: (slot: 0 | 1) => void;
}

type Pt = { x: number; y: number };

// GDD-13 one board-started pointer drives chained swipes in CSS pixels.
// PAD-R1 with `extraZones` a swipe may also start on the swipe pad; PAD-R2 a double-tap on either zone fires a skill by screen half.
export function bindSwipe(scene: GameScene, boardZone: Phaser.GameObjects.Zone, opts: SwipeOptions = {}): void {
  let anchor: Pt | null = null;
  let pointerId: number | null = null;
  let touchId: number | null = null;
  let lastTurnAt = -Infinity;
  const pad = scene.balance.ui.pad;
  const taps: DoubleTap | null = opts.onDoubleTap ? createDoubleTap(pad) : null;
  const now = (): number => performance.now();
  const midX = (): number => { const r = scene.game.canvas.getBoundingClientRect(); return r.left + r.width / 2; };
  const zones = [boardZone, ...(opts.extraZones ?? [])];

  const down = (pointer: Phaser.Input.Pointer): void => {
    if (pointerId !== null) return;
    anchor = swipePoint(pointer.event, pointer.identifier);
    if (anchor) {
      pointerId = pointer.id;
      touchId = 'changedTouches' in pointer.event ? pointer.identifier : null;
      taps?.down(anchor.x, anchor.y, now());
    }
  };
  const move = (pointer: Phaser.Input.Pointer): void => {
    if (!anchor || pointer.id !== pointerId) return;
    scene.trailPoint(pointer.x, pointer.y); // D3-R25
    const point = swipePoint(pointer.event, pointer.identifier);
    if (!point) return;
    const b = scene.balance;
    const threshold = swipeThreshold(BOARD.size / scene.scale.displayScale.x, b.ui.swipeMinPx, b.ui.swipeBoardFactor);
    const dir = swipeDir(point.x - anchor.x, point.y - anchor.y, threshold);
    if (!dir) return;
    scene.turn(...dir);
    anchor = point;
    lastTurnAt = now();
    taps?.cancel(); // PAD-R2 a swipe never completes a double-tap
  };
  // PAD-R2 releases feed the double-tap detector; a release right after a turn is ignored (fast steering never fires a skill).
  const finish = (at: Pt | null): void => {
    if (pointerId === null) return;
    scene.trailEnd();
    if (taps && at) {
      const t = now(), slot = taps.up(at.x, at.y, t, midX());
      if (slot !== null && t - lastTurnAt >= pad.turnGuardMs) opts.onDoubleTap?.(slot);
    }
    anchor = null; pointerId = null; touchId = null;
  };
  const cancel = (): void => { taps?.cancel(); finish(null); };
  const up = (pointer: Phaser.Input.Pointer): void => { if (pointer.id === pointerId) finish(swipePoint(pointer.event, pointer.identifier)); };
  // GDD-13 HUD scene capture may swallow Phaser pointerup; native releases still end the board swipe.
  const mouseUp = (e: MouseEvent): void => { if (touchId === null) finish({ x: e.clientX, y: e.clientY }); };
  const touchEnd = (event: TouchEvent): void => {
    for (let i = 0; i < event.changedTouches.length; i++) {
      const tch = event.changedTouches[i]!;
      if (tch.identifier === touchId) { finish(event.type === 'touchcancel' ? null : { x: tch.clientX, y: tch.clientY }); break; }
    }
  };
  for (const z of zones) z.on('pointerdown', down);
  scene.input.on('pointermove', move);
  scene.input.on('pointerup', up);
  scene.input.on('pointerupoutside', up);
  scene.game.canvas.addEventListener('pointercancel', cancel);
  window.addEventListener('mouseup', mouseUp, true);
  window.addEventListener('touchend', touchEnd, true);
  window.addEventListener('touchcancel', touchEnd, true);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    cancel();
    for (const z of zones) z.off('pointerdown', down);
    scene.input.off('pointermove', move);
    scene.input.off('pointerup', up);
    scene.input.off('pointerupoutside', up);
    scene.game.canvas.removeEventListener('pointercancel', cancel);
    window.removeEventListener('mouseup', mouseUp, true);
    window.removeEventListener('touchend', touchEnd, true);
    window.removeEventListener('touchcancel', touchEnd, true);
  });
}
