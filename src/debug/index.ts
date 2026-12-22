// DBG-R2 entry of the debug build: a floating, draggable bubble with a small feature menu.
import { ACTIONS, runAction, type DebugDeps } from './actions';
import { DRAG_SLOP_PX } from './config';
import './debug.css';

export type { DebugDeps } from './actions';

// DBG-R5 DBG-R9 floats over every screen; returns a dispose function.
export function installDebug(deps: DebugDeps): () => void {
  const { root } = deps;
  const doc = root.ownerDocument;
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, qa: string): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    node.className = cls;
    node.dataset.qa = qa;
    return node;
  };

  const layer = make('div', 'dbg-layer', 'debug-layer');
  const bubble = make('button', 'dbg-bubble', 'debug-bubble');
  bubble.type = 'button';
  bubble.setAttribute('aria-label', 'Debug menu');
  bubble.setAttribute('aria-expanded', 'false');
  bubble.textContent = 'DBG';
  const menu = make('div', 'dbg-menu', 'debug-menu');
  menu.hidden = true;

  const setOpen = (open: boolean): void => {
    menu.hidden = !open;
    bubble.setAttribute('aria-expanded', String(open));
    if (!open) return;
    // open towards the middle of the screen
    const r = root.getBoundingClientRect();
    const b = bubble.getBoundingClientRect();
    layer.classList.toggle('is-below', b.top - r.top < r.height / 2);
    layer.classList.toggle('is-right', b.left - r.left < r.width / 2);
  };

  for (const action of ACTIONS) {
    const item = make('button', 'dbg-item', `debug-${action.id}`);
    item.type = 'button';
    item.textContent = action.label;
    item.addEventListener('click', () => {
      setOpen(false);
      runAction(action, deps);
    });
    menu.appendChild(item);
  }

  // The position lives in two CSS variables on the layer's children; CSS clamps it again when the viewport resizes.
  const moveTo = (x: number, y: number): void => {
    for (const node of [bubble, menu]) {
      node.style.setProperty('--dbg-x', `${x}px`);
      node.style.setProperty('--dbg-y', `${y}px`);
    }
    layer.classList.add('is-moved');
  };
  let drag: { id: number; fromX: number; fromY: number; offX: number; offY: number; moved: boolean } | null = null;
  let swallowClick = false;
  bubble.addEventListener('pointerdown', e => {
    const b = bubble.getBoundingClientRect();
    drag = { id: e.pointerId, fromX: e.clientX, fromY: e.clientY, offX: e.clientX - b.left, offY: e.clientY - b.top, moved: false };
    swallowClick = false;
    bubble.setPointerCapture?.(e.pointerId);
  });
  bubble.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.fromX, e.clientY - drag.fromY) <= DRAG_SLOP_PX) return;
    drag.moved = true;
    setOpen(false);
    const r = root.getBoundingClientRect();
    const b = bubble.getBoundingClientRect();
    const clamp = (v: number, max: number): number => Math.max(0, Math.min(max, v));
    moveTo(clamp(e.clientX - drag.offX - r.left, r.width - b.width), clamp(e.clientY - drag.offY - r.top, r.height - b.height));
  });
  const endDrag = (e: PointerEvent): void => {
    if (!drag || e.pointerId !== drag.id) return;
    swallowClick = drag.moved && e.type === 'pointerup';
    drag = null;
  };
  bubble.addEventListener('pointerup', endDrag);
  bubble.addEventListener('pointercancel', endDrag);
  bubble.addEventListener('click', () => {
    if (swallowClick) { swallowClick = false; return; }
    setOpen(menu.hidden === true);
  });

  layer.append(menu, bubble);
  root.appendChild(layer);
  return () => layer.remove();
}
