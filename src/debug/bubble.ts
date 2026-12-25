// DBG-R5 DBG-R10 a floating, draggable bubble: the one door to every debug tool, which all live in the panel it opens.
import { DRAG_SLOP_PX } from './config';

export interface BubbleDeps {
  root: HTMLElement;
  /** Made again at each opening, so it always shows the present state. */
  sections(close: () => void): readonly HTMLElement[];
  onOpen(): void;
  onClose(): void;
}

export interface Bubble {
  /** A tool changes the game for every shot: the bubble says so. */
  mark(on: boolean): void;
  dispose(): void;
}

// DBG-R5 floats over every screen.
export function installBubble(deps: BubbleDeps): Bubble {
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
  bubble.setAttribute('aria-label', 'Debug tools');
  bubble.setAttribute('aria-expanded', 'false');
  bubble.textContent = 'DBG';
  const cover = make('div', 'dbg-cover', 'debug-cover');
  cover.hidden = true;
  const panel = make('div', 'dbg-panel', 'debug-panel');
  panel.tabIndex = -1; // a tap on a gap keeps the keys in the panel
  const head = make('div', 'dbg-head', 'debug-head');
  const title = doc.createElement('h2');
  title.textContent = 'Debug';
  const x = make('button', 'dbg-item dbg-close', 'debug-close');
  x.type = 'button';
  x.textContent = 'Close';
  head.append(title, x);
  const body = make('div', 'dbg-body', 'debug-body');
  panel.append(head, body);
  cover.appendChild(panel);

  const close = (): void => {
    if (cover.hidden) return;
    cover.hidden = true;
    body.replaceChildren();
    bubble.setAttribute('aria-expanded', 'false');
    deps.onClose();
  };
  const open = (): void => {
    deps.onOpen();
    body.replaceChildren(...deps.sections(close));
    cover.hidden = false;
    bubble.setAttribute('aria-expanded', 'true');
    x.focus();
  };
  x.addEventListener('click', close);
  cover.addEventListener('click', e => { if (e.target === cover) close(); });
  cover.addEventListener('keydown', e => {
    e.stopPropagation(); // the arrows move a slider, not the snake
    if (e.key === 'Escape') close();
  });

  // The position lives in two CSS variables; CSS clamps it again when the viewport resizes.
  const moveTo = (left: number, top: number): void => {
    bubble.style.setProperty('--dbg-x', `${left}px`);
    bubble.style.setProperty('--dbg-y', `${top}px`);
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
    open();
  });

  layer.append(bubble, cover);
  root.appendChild(layer);
  return {
    mark: on => { bubble.classList.toggle('is-changed', on); },
    dispose: () => { layer.remove(); },
  };
}
