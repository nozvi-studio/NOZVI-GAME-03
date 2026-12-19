// MM-R44 one activation path per PUSH gesture: tap on pointerup, hold at holdMs, a click fires one tap unless it directly follows a pointer gesture handled here.
import type { MotionClock } from '../clock';

export interface PushGestureOpts { clock: MotionClock; holdMs: number; onTap(): void; onHold(): void; onRelease(): void }
export interface PushGesture { readonly held: boolean; cancel(): void; dispose(): void }

export function attachPushGesture(button: HTMLElement, o: PushGestureOpts): PushGesture {
  let state: 'idle' | 'armed' | 'held' = 'idle';
  let pointerId: number | null = null;
  let holdTimer: number | null = null;
  let bounds: DOMRect | null = null;
  let pointerHandled = false; // the next click is the synthesized twin of a pointer gesture already handled
  const clearHold = (): void => { if (holdTimer !== null) o.clock.clearTimeout(holdTimer); holdTimer = null; };
  // A zero rect (happy-dom, hidden layout) counts as inside.
  const inside = (e: PointerEvent): boolean => !bounds || (bounds.width === 0 && bounds.height === 0)
    || (e.clientX >= bounds.left && e.clientX <= bounds.right && e.clientY >= bounds.top && e.clientY <= bounds.bottom);
  const end = (tap: boolean): void => {
    const was = state;
    clearHold();
    if (pointerId !== null) { try { if (button.hasPointerCapture?.(pointerId)) button.releasePointerCapture(pointerId); } catch { /* capture is best effort */ } }
    state = 'idle'; pointerId = null; bounds = null;
    if (was !== 'idle') pointerHandled = true;
    if (was === 'armed' && tap) o.onTap();
    if (was !== 'idle') o.onRelease();
  };
  const down = (e: PointerEvent): void => {
    pointerHandled = false;
    if (e.isPrimary === false || state !== 'idle' || e.button > 0) return;
    pointerId = e.pointerId; bounds = button.getBoundingClientRect(); state = 'armed';
    try { button.setPointerCapture?.(e.pointerId); } catch { /* capture is best effort */ }
    holdTimer = o.clock.setTimeout(() => { holdTimer = null; if (state === 'armed') { state = 'held'; o.onHold(); } }, o.holdMs);
  };
  const up = (e: PointerEvent): void => { if (e.pointerId === pointerId) end(inside(e)); };
  const move = (e: PointerEvent): void => { if (e.pointerId === pointerId && !inside(e)) end(false); };
  const lost = (e: PointerEvent): void => { if (e.pointerId === pointerId) end(false); };
  const click = (): void => { if (pointerHandled) { pointerHandled = false; return; } if (state === 'idle') o.onTap(); };
  const key = (): void => { pointerHandled = false; };
  const menu = (e: Event): void => e.preventDefault();
  const listeners: [string, EventListener][] = [
    ['pointerdown', down as EventListener], ['pointerup', up as EventListener], ['pointermove', move as EventListener],
    ['pointercancel', lost as EventListener], ['lostpointercapture', lost as EventListener], ['click', click as EventListener], ['keydown', key],
    ['contextmenu', menu],
  ];
  for (const [type, fn] of listeners) button.addEventListener(type, fn);
  return {
    get held() { return state === 'held'; },
    cancel: () => end(false),
    dispose: () => { clearHold(); state = 'idle'; pointerId = null; for (const [type, fn] of listeners) button.removeEventListener(type, fn); },
  };
}
