// META3-R22 custom language dropdown (pure DOM): a button plus a listbox card styled like the Settings frames.
export interface LangPickerOptions {
  id: string;
  qa: string;
  label: string;
  options: { id: string; endonym: string }[];
  value: string;
  onChange(id: string): void;
  /** AUD-R18 the button or a language was pressed. */
  onTap(): void;
}
export interface LangPicker {
  el: HTMLElement;
  button: HTMLButtonElement;
  set(value: string): void;
  dispose(): void;
}

const CHEVRON = '<svg viewBox="0 0 12 8" width="12" height="8" aria-hidden="true" focusable="false"><path d="M1.5 1.5 6 6l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHECK = '<svg viewBox="0 0 14 10" width="14" height="10" aria-hidden="true" focusable="false"><path d="M1.5 5.2 5 8.5l7.5-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const LIST_GAP = 6; // the margin of .d4-lang-list, kept free at its other end too

interface Box { left: number; top: number; width: number; height: number }
// META3-R22 pure placement: button rect + containing-block rect + list height -> offsets inside that block; flips up when there is less room below (`floor`: where the free space ends).
export function placeList(btn: Box, block: Box, listH: number, floor = block.top + block.height): { left: number; width: number; top: number | null; bottom: number | null; up: boolean } {
  const left = btn.left - block.left;
  const below = floor - (btn.top + btn.height);
  const above = btn.top - block.top;
  const up = listH > 0 && below < listH && above > below;
  return up
    ? { left, width: btn.width, top: null, bottom: block.height - (btn.top - block.top), up }
    : { left, width: btn.width, top: btn.top - block.top + btn.height, bottom: null, up };
}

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
    li.addEventListener('click', () => { opts.onTap(); pick(i); });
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
  // the bottom dock lies over the screen: the list ends above it
  const floor = (): number => {
    const dock = document.querySelector('[data-qa="nav-dock"]')?.getBoundingClientRect();
    return dock && dock.height > 0 ? Math.min(window.innerHeight, dock.top) : window.innerHeight;
  };
  // not scrollIntoView: it also scrolls the screen around the list, and a scroll outside closes the list
  const showActive = (): void => {
    const li = items[active], end = li.offsetTop + li.offsetHeight;
    if (li.offsetTop < list.scrollTop) list.scrollTop = li.offsetTop;
    else if (end > list.scrollTop + list.clientHeight) list.scrollTop = end - list.clientHeight;
  };
  // META3-R22 the list is position: fixed; coordinates are relative to its real containing block (a filtered scrim is not the viewport).
  const place = (): void => {
    // Probe: a fixed box at left/top 0 reports its containing block's origin (viewport, or a filtered/transformed ancestor).
    // The block size is taken as the window minus that origin (offsetParent is null for fixed elements, so it cannot be used).
    list.style.margin = '0'; list.style.maxHeight = ''; list.style.left = '0px'; list.style.top = '0px'; list.style.bottom = 'auto';
    const o = list.getBoundingClientRect();
    list.style.margin = '';
    // Rects are drawn pixels, styles are pixels of the stage, which stageSync scales: everything goes to stage pixels first.
    const b = button.getBoundingClientRect(), scale = b.width > 0 && button.offsetWidth > 0 ? b.width / button.offsetWidth : 1;
    const btn = { left: (b.left - o.left) / scale, top: (b.top - o.top) / scale, width: b.width / scale, height: b.height / scale };
    const block = { left: 0, top: 0, width: (window.innerWidth - o.left) / scale, height: (window.innerHeight - o.top) / scale };
    const listH = list.offsetHeight, end = (floor() - o.top) / scale, pos = placeList(btn, block, listH, end);
    const room = (pos.up ? btn.top : end - btn.top - btn.height) - 2 * LIST_GAP;
    if (room > 0 && listH > room) list.style.maxHeight = `${room}px`;
    list.classList.toggle('is-up', pos.up);
    list.style.left = `${pos.left}px`; list.style.width = `${pos.width}px`;
    list.style.top = pos.top === null ? 'auto' : `${pos.top}px`;
    list.style.bottom = pos.bottom === null ? 'auto' : `${pos.bottom}px`;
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
    showActive();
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
  button.addEventListener('click', () => { opts.onTap(); if (open) close(false); else show(); });
  button.addEventListener('keydown', e => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); show(); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); paint(); showActive(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); paint(); showActive(); }
    else if (e.key === 'Home') { e.preventDefault(); active = 0; paint(); showActive(); }
    else if (e.key === 'End') { e.preventDefault(); active = items.length - 1; paint(); showActive(); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(active); }
    else if (e.key === ' ') e.preventDefault(); // picked on keyup so the native click does not toggle twice
    else if (e.key === 'Tab') close(false);
  });
  button.addEventListener('keyup', e => { if (e.key === ' ' && open) { e.preventDefault(); pick(active); } });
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
