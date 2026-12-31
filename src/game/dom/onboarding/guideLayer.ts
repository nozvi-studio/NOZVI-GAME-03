// ONB-R16 ONB-R19 the layer of the guide: what is shown (light, a node, nothing) and who may react. No Phaser.
import { el } from '../screens/screenParts';
import { attachGuideInput } from './guideInput';
import { createGuideLight } from './guideLight';
import { createGuideSkip } from './guideSkip';
import type { GuideLayer, GuideLayerOpts } from './guideTypes';

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]';

const canStop = (n: Element): boolean => n.matches(FOCUSABLE) && !n.matches(':disabled, [tabindex="-1"]') && !n.closest('[hidden]');

const stopsIn = (box: Element): HTMLElement[] => [box, ...box.querySelectorAll(FOCUSABLE)].filter(
  (n): n is HTMLElement => n instanceof HTMLElement && canStop(n),
);

export function createGuideLayer(o: GuideLayerOpts): GuideLayer {
  const { root } = o;
  const layer = el('div', 'd4-guide', { 'data-qa': 'guide' });
  const stage = el('div', 'd4-guide-stage', { 'data-qa': 'guide-stage' });
  stage.hidden = true;
  layer.appendChild(stage);
  root.appendChild(layer);

  let mode: 'idle' | 'light' | 'show' | 'wait' = 'idle';
  let selector = '';
  let middle: HTMLElement | null = null; // the holder of a shown node
  let disposed = false;
  const skip = createGuideSkip(stage, o);
  const light = createGuideLight({ stage, clock: o.clock, mayFocus: () => !skip.veil() });

  const matching = (node: Node): boolean => (node instanceof Element ? node : node.parentElement)?.closest(selector) != null;

  // ONB-R16 the open sheet alone; else the layer itself, the lit target or what wait() names
  const allowed = (node: EventTarget | null): boolean => {
    if (!(node instanceof Node)) return false;
    const veil = skip.veil();
    if (veil) return veil.contains(node);
    if (layer.contains(node)) return true;
    if (mode === 'light') return light.target()?.contains(node) ?? false;
    return mode === 'wait' && matching(node);
  };
  const scrollable = (node: EventTarget | null): boolean => node instanceof Node
    && (layer.contains(node) || (mode === 'wait' && matching(node)));
  const stops = (): HTMLElement[] => {
    if (skip.veil()) return skip.stops();
    if (mode === 'wait') return [...new Set([...root.querySelectorAll(selector)].flatMap(stopsIn))];
    const box = mode === 'light' ? light.target() : middle;
    const own = box ? stopsIn(box) : [];
    return mode === 'idle' ? own : [...own, skip.button];
  };
  const detach = attachGuideInput({ root, allowed, scrollable, stops, onEscape: () => skip.goOn() });

  const clear = (): void => {
    light.stop();
    middle?.remove();
    middle = null;
  };
  // screens mounted since the last call stand before the layer again
  const enter = (next: 'light' | 'show' | 'wait'): void => {
    clear();
    mode = next;
    if (root.lastElementChild !== layer) root.appendChild(layer);
    stage.hidden = next === 'wait';
  };

  return {
    light(spec): void {
      if (disposed) return;
      const dimmed = mode === 'show' || stage.classList.contains('is-dim');
      enter('light');
      light.start(spec, dimmed);
    },
    show(node): void {
      if (disposed) return;
      enter('show');
      stage.classList.add('is-dim');
      middle = el('div', 'd4-guide-middle');
      middle.appendChild(node);
      stage.insertBefore(middle, skip.button);
    },
    wait(allowedSelector): void {
      if (disposed) return;
      selector = allowedSelector;
      skip.close();
      enter('wait');
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      detach();
      clear();
      layer.remove();
    },
  };
}
