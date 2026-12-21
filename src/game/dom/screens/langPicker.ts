// META3-R22 custom language dropdown (pure DOM): a button plus a listbox card styled like the Settings frames.
export interface LangPickerOptions {
  id: string;
  qa: string;
  label: string;
  options: { id: string; endonym: string }[];
  value: string;
  onChange(id: string): void;
}
export interface LangPicker {
  el: HTMLElement;
  button: HTMLButtonElement;
  set(value: string): void;
  dispose(): void;
}

const CHEVRON = '<svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true" focusable="false"><path d="M1.5 1.5 6 6l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHECK = '<svg viewBox="0 0 14 10" width="14" height="10" aria-hidden="true" focusable="false"><path d="M1.5 5.2 5 8.5l7.5-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function createLangPicker(opts: LangPickerOptions): LangPicker {
  let value = opts.value;
  let open = false;
  let active = 0;
  const root = document.createElement('div');
  root.className = 'd4-lang';
  const button = document.createElement('button');
  button.type = 'button'; button.className = 'd4-lang-btn'; button.id = opts.id;
  button.setAttribute('data-qa', opts.qa);
  button.setAttribute('aria-haspopup', 'listbox'); button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-label', opts.label);
  const text = document.createElement('span'); text.className = 'd4-lang-text';
  const chev = document.createElement('span'); chev.className = 'd4-lang-chev'; chev.setAttribute('aria-hidden', 'true'); chev.innerHTML = CHEVRON;
  button.append(text, chev);
  const list = document.createElement('ul');
  list.className = 'd4-lang-list'; list.setAttribute('role', 'listbox'); list.id = `${opts.id}-list`; list.hidden = true;
  list.setAttribute('aria-label', opts.label);
  const items = opts.options.map((o, i) => {
    const li = document.createElement('li');
    li.className = 'd4-lang-option'; li.setAttribute('role', 'option'); li.id = `${opts.id}-opt-${o.id}`;
    li.setAttribute('data-value', o.id); li.lang = o.id; li.tabIndex = -1;
    const name = document.createElement('span'); name.textContent = o.endonym;
    const check = document.createElement('span'); check.className = 'd4-lang-check'; check.setAttribute('aria-hidden', 'true'); check.innerHTML = CHECK;
    li.append(name, check);
    li.addEventListener('click', () => pick(i));
    return li;
  });
  list.append(...items);
  root.append(button, list);

  const index = (): number => Math.max(0, opts.options.findIndex(o => o.id === value));
  const paint = (): void => {
    text.textContent = opts.options[index()]?.endonym ?? '';
    items.forEach((li, i) => { li.setAttribute('aria-selected', String(opts.options[i].id === value)); li.classList.toggle('is-active', open && i === active); });
    if (open) button.setAttribute('aria-activedescendant', items[active].id); else button.removeAttribute('aria-activedescendant');
  };
  // META3-R22 the list is position: fixed from the button rect so the scrolling Settings card never clips it.
  const place = (): void => {
    const r = button.getBoundingClientRect();
    const h = list.offsetHeight;
    const room = (window.innerHeight || document.documentElement.clientHeight) - r.bottom;
    const up = h > 0 && room < h && r.top > room;
    list.classList.toggle('is-up', up);
    list.style.left = `${r.left}px`; list.style.width = `${r.width}px`;
    if (up) { list.style.top = 'auto'; list.style.bottom = `${(window.innerHeight || document.documentElement.clientHeight) - r.top}px`; }
    else { list.style.bottom = 'auto'; list.style.top = `${r.bottom}px`; }
  };
  const onOutside = (e: Event): void => { if (!root.contains(e.target as Node)) close(false); };
  const onAway = (e: Event): void => { if (!list.contains(e.target as Node)) close(false); };
  const close = (refocus: boolean): void => {
    if (!open) return;
    open = false; list.hidden = true; button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onOutside, true);
    window.removeEventListener('resize', onAway);
    document.removeEventListener('scroll', onAway, true);
    paint();
    if (refocus) button.focus();
  };
  const show = (): void => {
    open = true; active = index(); list.hidden = false; button.setAttribute('aria-expanded', 'true');
    place(); paint();
    items[active].scrollIntoView?.({ block: 'nearest' });
    document.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('resize', onAway);
    document.addEventListener('scroll', onAway, true);
  };
  function pick(i: number): void {
    const id = opts.options[i].id;
    const changed = id !== value;
    if (changed) value = id;
    close(true);
    paint();
    if (changed) opts.onChange(id);
  }
  button.addEventListener('click', () => { if (open) close(false); else show(); });
  button.addEventListener('keydown', e => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show(); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); paint(); items[active].scrollIntoView?.({ block: 'nearest' }); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); paint(); items[active].scrollIntoView?.({ block: 'nearest' }); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(active); }
    else if (e.key === 'Tab') close(false);
  });
  paint();
  return {
    el: root, button,
    set(v: string): void { value = v; paint(); },
    dispose(): void {
      document.removeEventListener('pointerdown', onOutside, true);
      window.removeEventListener('resize', onAway);
      document.removeEventListener('scroll', onAway, true);
      open = false;
    },
  };
}
