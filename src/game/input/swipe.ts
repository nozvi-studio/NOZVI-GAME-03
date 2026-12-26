import Phaser from 'phaser';
import { BOARD, RENDER_SCALE } from '../layout';
import type { RunScene } from './runScene';
import { createDoubleTap } from './doubleTap';
import { swipeDir, swipePoint, swipeThreshold } from './swipeMath';

/** HUD-SKILL-R4 extra zones: `swipeZones` start swipes and feed double-taps (e.g. below-board area); `tapZones` feed taps only. */
export interface SwipeOptions {
  swipeZones?: readonly Phaser.GameObjects.Zone[];
  tapZones?: readonly Phaser.GameObjects.Zone[];
  onDoubleTap?: (side: 0 | 1) => void;
}
type Pt = { x: number; y: number };

// GDD-13 one board-started pointer drives chained swipes in CSS pixels; HUD-SKILL-R4 releases also feed the double-tap detector.
export function bindSwipe(scene: RunScene, boardZone: Phaser.GameObjects.Zone, opts: SwipeOptions = {}): void {
  let anchor: Pt | null = null;
  let pointerId: number | null = null;
  let touchId: number | null = null;
  let tapId: number | null = null; let tapTouch: number | null = null;
  let lastTurnAt = -Infinity;
  const cfg = scene.balance.ui.doubleTap;
  const taps = opts.onDoubleTap ? createDoubleTap(cfg) : null;
  const now = (): number => performance.now();
  const midX = (): number => { const r = scene.game.canvas.getBoundingClientRect(); return r.left + r.width / 2; };
  const tapDown = (pointer: Phaser.Input.Pointer): void => {
    if (!taps || tapId !== null) return;
    const p = swipePoint(pointer.event, pointer.identifier); if (!p) return;
    tapId = pointer.id; tapTouch = 'changedTouches' in pointer.event ? pointer.identifier : null;
    taps.down(p.x, p.y, now());
  };
  const tapUp = (at: Pt | null): void => {
    if (tapId === null) return;
    tapId = null; tapTouch = null;
    if (!taps) return;
    if (!at) { taps.cancel(); return; }
    const t = now(), side = taps.up(at.x, at.y, t, midX());
    if (side !== null && t - lastTurnAt >= cfg.turnGuardMs) opts.onDoubleTap?.(side);
  };
  const down = (pointer: Phaser.Input.Pointer): void => {
    tapDown(pointer);
    if (pointerId !== null) return;
    anchor = swipePoint(pointer.event, pointer.identifier);
    if (anchor) { pointerId = pointer.id; touchId = 'changedTouches' in pointer.event ? pointer.identifier : null; }
  };
  const move = (pointer: Phaser.Input.Pointer): void => {
    if (!anchor || pointer.id !== pointerId) return;
    scene.trailPoint(pointer.x / RENDER_SCALE, pointer.y / RENDER_SCALE); // D3-R25
    const point = swipePoint(pointer.event, pointer.identifier);
    if (!point) return;
    const b = scene.balance;
    const threshold = swipeThreshold(BOARD.size * RENDER_SCALE / scene.scale.displayScale.x, b.ui.swipeMinPx, b.ui.swipeBoardFactor);
    const dir = swipeDir(point.x - anchor.x, point.y - anchor.y, threshold);
    if (!dir) return;
    scene.turn(...dir);
    anchor = point; lastTurnAt = now();
    // HUD-SKILL-R4 a swiping pointer is never a tap: drop its press and free the tap slot for another finger.
    if (pointer.id === tapId) { taps?.cancel(); tapId = null; tapTouch = null; }
  };
  const clear = (): void => { if (pointerId !== null) scene.trailEnd(); anchor = null; pointerId = null; touchId = null; };
  const up = (pointer: Phaser.Input.Pointer): void => {
    if (pointer.id === tapId) tapUp(swipePoint(pointer.event, pointer.identifier));
    if (pointer.id === pointerId) clear();
  };
  // GDD-13 HUD scene capture may swallow Phaser pointerup; native releases still end the board swipe and the tap.
  const mouseUp = (e: MouseEvent): void => { if (tapTouch === null) tapUp({ x: e.clientX, y: e.clientY }); if (touchId === null) clear(); };
  const touchEnd = (event: TouchEvent): void => {
    for (let i = 0; i < event.changedTouches.length; i++) {
      const tch = event.changedTouches[i]!;
      if (tch.identifier === tapTouch) tapUp(event.type === 'touchcancel' ? null : { x: tch.clientX, y: tch.clientY });
      if (tch.identifier === touchId) clear();
    }
  };
  const cancel = (): void => { tapUp(null); clear(); };
  boardZone.on('pointerdown', down);
  for (const z of opts.swipeZones ?? []) z.on('pointerdown', down);
  for (const z of opts.tapZones ?? []) z.on('pointerdown', tapDown);
  scene.input.on('pointermove', move);
  scene.input.on('pointerup', up);
  scene.input.on('pointerupoutside', up);
  scene.game.canvas.addEventListener('pointercancel', cancel);
  window.addEventListener('mouseup', mouseUp, true);
  window.addEventListener('touchend', touchEnd, true);
  window.addEventListener('touchcancel', touchEnd, true);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    cancel();
    boardZone.off('pointerdown', down);
    for (const z of opts.swipeZones ?? []) z.off('pointerdown', down);
    for (const z of opts.tapZones ?? []) z.off('pointerdown', tapDown);
    scene.input.off('pointermove', move);
    scene.input.off('pointerup', up);
    scene.input.off('pointerupoutside', up);
    scene.game.canvas.removeEventListener('pointercancel', cancel);
    window.removeEventListener('mouseup', mouseUp, true);
    window.removeEventListener('touchend', touchEnd, true);
    window.removeEventListener('touchcancel', touchEnd, true);
  });
}
