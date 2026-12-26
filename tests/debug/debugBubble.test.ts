// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installBubble } from '../../src/debug/bubble';

const ROOT_W = 360, ROOT_H = 640, SIZE = 44;
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

function setup() {
  const root = document.createElement('div');
  root.id = 'ui-root';
  document.body.appendChild(root);
  const onOpen = vi.fn(), onClose = vi.fn();
  const sections = vi.fn(() => [document.createElement('section')]);
  const made = installBubble({ root, sections, onOpen, onClose });
  const q = <T extends HTMLElement = HTMLButtonElement>(qa: string) => root.querySelector<T>(`[data-qa="${qa}"]`)!;
  const bubble = q('debug-bubble');
  root.getBoundingClientRect = () => rect(0, 0, ROOT_W, ROOT_H);
  // the bubble sits where --dbg-x / --dbg-y put it, else at its bottom-right default
  bubble.getBoundingClientRect = () => rect(parseFloat(bubble.style.getPropertyValue('--dbg-x') || '300'),
    parseFloat(bubble.style.getPropertyValue('--dbg-y') || '500'), SIZE, SIZE);
  return { root, q, bubble, made, onOpen, onClose, sections, isOpen: () => !q<HTMLElement>('debug-cover').hidden };
}
const pointer = (node: EventTarget, type: string, x: number, y: number) =>
  node.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0 }));
const at = (n: HTMLElement) => [n.style.getPropertyValue('--dbg-x'), n.style.getPropertyValue('--dbg-y')];

afterEach(() => { document.body.innerHTML = ''; });

describe('DBG-R5 DBG-R10 debug bubble', () => {
  it('DBG-R10 a tap opens the panel with fresh sections; Close, the dim around it and Escape close it once', () => {
    const m = setup();
    expect([m.bubble.tagName, m.isOpen(), m.sections.mock.calls.length]).toEqual(['BUTTON', false, 0]);
    const ways = [
      () => m.q('debug-close').click(),
      () => m.q('debug-cover').click(),
      () => m.q('debug-body').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    ];
    ways.forEach((close, i) => {
      m.bubble.click();
      expect([m.isOpen(), m.sections.mock.calls.length, m.q('debug-body').children.length]).toEqual([true, i + 1, 1]);
      m.q('debug-panel').click();
      expect(m.isOpen()).toBe(true);
      close();
      expect([m.isOpen(), m.onOpen.mock.calls.length, m.onClose.mock.calls.length]).toEqual([false, i + 1, i + 1]);
    });
    m.made.dispose();
    expect(m.root.children).toHaveLength(0);
  });

  it('DBG-R10 keys pressed in the panel do not reach the game', () => {
    const m = setup(), onKey = vi.fn();
    window.addEventListener('keydown', onKey);
    m.bubble.click();
    m.q('debug-body').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    window.removeEventListener('keydown', onKey);
    expect(onKey).not.toHaveBeenCalled();
  });

  it('DBG-R5 dragging moves the bubble, keeps it inside the viewport and does not open the panel', () => {
    const m = setup();
    pointer(m.bubble, 'pointerdown', 310, 510);
    pointer(m.bubble, 'pointermove', 110, 210);
    expect(at(m.bubble)).toEqual(['100px', '200px']);
    pointer(m.bubble, 'pointermove', -500, -500);
    expect(at(m.bubble)).toEqual(['0px', '0px']);
    pointer(m.bubble, 'pointermove', 5000, 5000);
    expect(at(m.bubble)).toEqual([`${ROOT_W - SIZE}px`, `${ROOT_H - SIZE}px`]);
    pointer(m.bubble, 'pointerup', 5000, 5000);
    m.bubble.click(); // the click that ends a drag
    expect(m.isOpen()).toBe(false);
    m.bubble.click();
    expect(m.isOpen()).toBe(true);
  });

  it('DBG-R5 a small jitter stays a tap', () => {
    const m = setup();
    pointer(m.bubble, 'pointerdown', 310, 510);
    pointer(m.bubble, 'pointermove', 312, 511);
    pointer(m.bubble, 'pointerup', 312, 511);
    m.bubble.click();
    expect(at(m.bubble)).toEqual(['', '']);
    expect(m.isOpen()).toBe(true);
  });
});
