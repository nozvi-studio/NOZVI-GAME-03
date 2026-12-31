// ONB-R16 a page made like uiHost's (a root with a screen and a dock) for the tests of the guide layer.
import { vi } from 'vitest';
import { createGuideLayer } from '../../../../src/game/dom/onboarding/guideLayer';
import type { LightSpec } from '../../../../src/game/dom/onboarding/guideTypes';
import { FakeClock } from '../fakeClock';

export const add = <K extends keyof HTMLElementTagNameMap>(parent: Element, tag: K, qa: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.dataset.qa = qa;
  parent.appendChild(node);
  return node;
};

export const stubRect = (node: Element, x: number, y: number, w: number, h: number): void => {
  node.getBoundingClientRect = () => ({ x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h }) as DOMRect;
};

export const q = <T extends HTMLElement = HTMLElement>(qa: string): T => document.querySelector<T>(`[data-qa="${qa}"]`)!;

export function makePage() {
  document.body.replaceChildren();
  const root = add(document.body, 'div', 'root');
  const screen = add(root, 'div', 'screen');
  const target = add(screen, 'button', 'target');
  const inner = add(target, 'span', 'inner');
  const other = add(screen, 'button', 'other');
  const dock = add(root, 'div', 'dock');
  const tab = add(dock, 'button', 'tab');
  stubRect(target, 100, 400, 80, 40);
  const clock = new FakeClock();
  const synth = { play: vi.fn() };
  const onSkip = vi.fn();
  const layer = createGuideLayer({ root, clock, synth, onSkip, skipNote: 'NOTE', t: key => key });
  const spec = (over: Partial<LightSpec> = {}): LightSpec => ({
    target: () => q('target'), shape: 'round', size: 74, text: 'Tap it', delayMs: 300, narrowMs: 500, ...over,
  });
  /** A light that already stands. */
  const lit = (over: Partial<LightSpec> = {}): void => {
    layer.light(spec(over));
    clock.advance(900);
  };
  return { root, screen, target, inner, other, dock, tab, clock, synth, onSkip, layer, spec, lit };
}

export const PRESS = ['pointerdown', 'mousedown', 'touchstart', 'pointerup', 'mouseup', 'touchend', 'click', 'dblclick'] as const;

export function fire(node: EventTarget, type: string, init: Record<string, unknown> = {}): Event {
  const opts = { bubbles: true, cancelable: true, ...init };
  const e = type.startsWith('pointer') ? new PointerEvent(type, { pointerId: 1, ...opts })
    : type.startsWith('key') ? new KeyboardEvent(type, opts) : new MouseEvent(type, opts);
  node.dispatchEvent(e);
  return e;
}

export const key = (k: string, init: Record<string, unknown> = {}): Event =>
  fire(document.activeElement ?? document.body, 'keydown', { key: k, ...init });
