// DBG-R10 the few controls the debug panel is made of.
import { el } from '../game/dom/screens/screenParts';

export function button(qa: string, label: string, onTap: () => void): HTMLButtonElement {
  const b = el('button', 'dbg-item', { type: 'button', 'data-qa': `debug-${qa}` });
  b.textContent = label;
  b.addEventListener('click', onTap);
  return b;
}

/** A button that shows whether its choice is on; `paint` reads it again. */
export interface Choice { el: HTMLButtonElement; paint(): void }
export function choice(qa: string, label: string, isOn: () => boolean, onTap: () => void): Choice {
  const b = button(qa, label, onTap);
  const paint = (): void => { b.setAttribute('aria-pressed', String(isOn())); };
  paint();
  return { el: b, paint };
}

export function row(...items: readonly HTMLElement[]): HTMLElement {
  const r = el('div', 'dbg-row');
  r.append(...items);
  return r;
}

export function note(text: string, qa?: string): HTMLElement {
  const p = el('p', 'dbg-note', qa ? { 'data-qa': `debug-${qa}` } : undefined);
  p.textContent = text;
  return p;
}

export function section(title: string, ...parts: readonly HTMLElement[]): HTMLElement {
  const s = el('section', 'dbg-section');
  const h = el('h3');
  h.textContent = title;
  s.append(h, ...parts);
  return s;
}
