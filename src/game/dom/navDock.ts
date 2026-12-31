// NAV-R1 / NAV-R14 the persistent bottom dock: static DOM built once, then updated in place. No per-frame work (NAV-R16).
import type { NavState } from '../flow/navModel';
import type { MotionClock } from './clock';
import { icon } from './icons';
import { NAV_ICON_URL, type NavIconName } from './navIcons';
import { el } from './screens/screenParts';

/** ASSET-R7 element timing name of the PLAY label: the last part of Home to be drawn (see bootCover.ts). */
export const DOCK_PAINT_MARK = 'dock-play';

/** The tabs that can be locked. */
export type LockSlot = 'shop' | 'skill';
export type NavSlot = 'shop' | 'skin' | 'centre' | 'skill' | 'settings';
export type NavText = (key: string, vars?: Record<string, string | number>) => string;

export interface NavDock {
  readonly el: HTMLElement;
  update(s: NavState, t: NavText): void;
  onTap(h: ((slot: NavSlot) => void) | null): void;
  /** ONB-R17 R18 the tab stays locked from the next update on; let go, its lock springs open with the next update. */
  holdLock(slot: LockSlot, on: boolean): void;
  /** Shows a status line above the dock; ms undefined keeps it until the next update() or toast(). */
  toast(message: string, ms?: number, clock?: MotionClock): void;
  dispose(): void;
}

const SLOT_INDEX: Record<NavSlot, number> = { shop: 0, skin: 1, centre: 2, skill: 3, settings: 4 };

// NAV-R14 creates the dock once; UiHost appends it to #ui-root and never re-mounts it.
export function createNavDock(root: HTMLElement): NavDock {
  let handler: ((slot: NavSlot) => void) | null = null;
  let toastTimer: { clock: MotionClock; id: number } | null = null;
  let centreMode: 'play' | 'home' | null = null;

  // restart a one-shot CSS animation class (removed again when it ends)
  const restart = (node: HTMLElement, cls: string): void => {
    node.classList.remove(cls);
    void node.offsetWidth;
    node.classList.add(cls);
    node.addEventListener('animationend', () => node.classList.remove(cls), { once: true });
  };
  const held = new Set<LockSlot>();
  const opening = new Set<LockSlot>();
  let lastActive: NavSlot | null | undefined; // undefined: no update yet
  const slotBtn: Record<NavSlot, HTMLElement> = {} as Record<NavSlot, HTMLElement>;

  const layer = el('div', 'd4-nav-layer', { 'data-qa': 'nav-layer' });
  layer.hidden = true;

  // NAV-R3 one shared pill row (coins + marbles) on every dock screen.
  const pills = el('div', 'd4-nav-pills', { 'data-qa': 'nav-pills', role: 'group' });
  const pill = (kind: 'coin' | 'mrb', qa: string): HTMLElement => {
    const num = el('span', 'd4-nav-pill-num', { 'data-qa': qa });
    const p = el('span', 'd4-nav-pill');
    p.append(el('i', `d4-nav-pill-ico is-${kind}`, { 'aria-hidden': 'true' }), num);
    pills.appendChild(p);
    return num;
  };
  const coinsNum = pill('coin', 'nav-coins');
  const marblesNum = pill('mrb', 'nav-marbles');

  const dock = el('nav', 'd4-nav', { 'data-qa': 'nav-dock' });
  // META3-R1 / META3-R2 every slot is the same icon tab (raster icon + label shown only while active).
  const tab = (slot: NavSlot, iconKey: NavIconName) => {
    const btn = el('button', 'd4-nav-tab', { type: 'button', 'data-qa': `nav-${slot}` });
    const ico = el('span', 'd4-nav-ico');
    const img = el('img', 'd4-nav-img', { src: NAV_ICON_URL[iconKey], alt: '', draggable: 'false', decoding: 'async' });
    ico.appendChild(img);
    const lbl = el('span', 'd4-nav-lbl');
    btn.append(ico, lbl);
    btn.addEventListener('click', () => {
      if (btn.classList.contains('is-locked')) restart(ico, 'is-shake'); // META3-R3 ONB-R20 a locked tab shakes
      handler?.(slot);
    });
    // META3-R3 press feedback: class while the pointer is down on the slot.
    btn.addEventListener('pointerdown', () => { btn.classList.add('is-pressed'); });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, () => btn.classList.remove('is-pressed'));
    return { btn, ico, lbl, img };
  };
  // ONB-R8 ONB-R20 the lock chip and the red dot a tab can carry.
  const lockChip = (ico: HTMLElement, qa: string): HTMLElement => {
    const lock = el('span', 'd4-nav-lock', { 'data-qa': qa, 'aria-hidden': 'true' });
    lock.innerHTML = icon('lock', { size: 16 });
    lock.hidden = true;
    lock.addEventListener('animationend', () => {
      lock.classList.remove('is-opening');
      lock.hidden = true;
    });
    ico.appendChild(lock);
    return lock;
  };
  const redDot = (ico: HTMLElement, qa: string): HTMLElement => {
    const dot = el('span', 'd4-nav-dot', { 'data-qa': qa, 'aria-hidden': 'true' });
    dot.hidden = true;
    ico.appendChild(dot);
    return dot;
  };
  const shop = tab('shop', 'shop');
  const shopBadge = el('span', 'd4-nav-badge', { 'data-qa': 'nav-shop-badge', 'aria-hidden': 'true' });
  shopBadge.hidden = true;
  shop.ico.appendChild(shopBadge);
  const shopLock = lockChip(shop.ico, 'nav-shop-lock');
  const skin = tab('skin', 'skins');
  const skinDot = redDot(skin.ico, 'nav-skin-dot');
  const skill = tab('skill', 'skills');
  const skillLock = lockChip(skill.ico, 'nav-skill-lock');
  const skillDot = redDot(skill.ico, 'nav-skill-dot');
  const settings = tab('settings', 'settings');
  const centre = tab('centre', 'home');
  centre.btn.classList.add('is-home-slot');
  centre.lbl.setAttribute('elementtiming', DOCK_PAINT_MARK);

  Object.assign(slotBtn, { shop: shop.btn, skin: skin.btn, centre: centre.btn, skill: skill.btn, settings: settings.btn });
  const cap = el('span', 'd4-nav-cap', { 'aria-hidden': 'true' });
  dock.append(cap, shop.btn, skin.btn, centre.btn, skill.btn, settings.btn);
  const toastEl = el('div', 'd4-nav-toast', { 'data-qa': 'nav-toast', role: 'status' });
  layer.append(pills, toastEl, dock);
  root.appendChild(layer);

  const setText = (node: HTMLElement, text: string): void => { if (node.textContent !== text) node.textContent = text; };
  // NAV-R6 ONB-R20 a locked tab says in its name what opens it.
  const setLock = (slot: LockSlot, chip: HTMLElement, locked: boolean, label: string): void => {
    const btn = slotBtn[slot];
    btn.classList.toggle('is-locked', locked);
    if (locked) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled');
    btn.setAttribute('aria-label', label);
    if (locked) chip.classList.remove('is-opening');
    else if (opening.delete(slot)) chip.classList.add('is-opening'); // it goes when its animation ends
    chip.hidden = !locked && !chip.classList.contains('is-opening');
  };
  const clearToast = (): void => {
    if (toastTimer) toastTimer.clock.clearTimeout(toastTimer.id);
    toastTimer = null;
    toastEl.textContent = '';
  };

  return {
    el: layer,
    // NAV-R15 applies one NavState in place: visibility, active tab, centre coin, Shop lock / badge, Skin dot, pills, labels.
    update(s: NavState, t: NavText): void {
      clearToast();
      layer.hidden = !s.visible;
      root.classList.toggle('d4-nav-on', s.visible); // layer + pills shown
      root.classList.toggle('d4-nav-screen', s.dockScreen); // NAV-R10 layout reserves: stay on while the layer hides during a Marble shot
      if (!s.visible) return;
      setText(shop.lbl, t('nav.shop'));
      setText(skin.lbl, t('nav.skin'));
      setText(skill.lbl, t('nav.skill'));
      setText(settings.lbl, t('nav.settings'));
      const marbleAria = s.marbles === 1 ? t('nav.shopAria.one') : t('nav.shopAria', { n: s.marbles });
      const locked = (name: string): string => `${name}, ${t('nav.shopLocked')}`;
      const shopAria = s.shopBadge === null ? t('nav.shop') : marbleAria;
      const shopShut = s.shopLocked || held.has('shop'), skillShut = s.skillLocked || held.has('skill');
      setLock('shop', shopLock, shopShut, shopShut ? locked(t('nav.shop')) : shopAria);
      setLock('skill', skillLock, skillShut, skillShut ? locked(t('nav.skill')) : t('nav.skill'));
      skillDot.hidden = !s.skillDot;
      shopBadge.hidden = s.shopBadge === null || shopShut;
      setText(shopBadge, s.shopBadge ?? '');
      skinDot.hidden = !s.skinDot;
      const active: Record<NavSlot, boolean> = {
        shop: s.activeTab === 'shop', skin: s.activeTab === 'skin', centre: s.centre === 'play', skill: s.activeTab === 'skill', settings: s.activeTab === 'settings',
      };
      for (const [slot, t2] of [['shop', shop], ['skin', skin], ['skill', skill], ['settings', settings]] as const) {
        t2.btn.classList.toggle('is-on', active[slot]);
        if (slot === 'skin' || slot === 'settings') t2.btn.setAttribute('aria-label', t2.lbl.textContent ?? ''); // the others: setLock
        if (active[slot]) t2.btn.setAttribute('aria-current', 'page'); else t2.btn.removeAttribute('aria-current');
      }
      // NAV-R16 swap the centre icon only when the mode changes (no per-update DOM churn).
      if (centreMode !== s.centre) {
        centreMode = s.centre;
        centre.img.src = NAV_ICON_URL[s.centre === 'play' ? 'play' : 'home'];
        centre.btn.dataset.mode = s.centre;
      }
      centre.btn.classList.toggle('is-on', active.centre);
      const centreLabel = s.centre === 'play' ? t('home.playBig') : t('nav.home');
      setText(centre.lbl, centreLabel);
      centre.btn.setAttribute('aria-label', centreLabel);
      // META3-R3 the capsule sits under the active slot (Home = centre, green). It stays rendered (opacity 0 when nothing is active) and moves by --nav-i, so every slot pair slides.
      const activeSlot = (Object.keys(active) as NavSlot[]).find(k => active[k]);
      // META3-R3 the select pop runs only when the active slot changes (never on a repeat update()); the first update just lands.
      if (lastActive !== undefined && activeSlot !== lastActive && activeSlot !== undefined) restart(slotBtn[activeSlot], 'is-pop');
      lastActive = activeSlot ?? null;
      centre.btn.classList.toggle('is-breathe', s.centre === 'play'); // META3-R3 PLAY breathe (the only idle loop)
      const capWas = dock.dataset.cap;
      dock.dataset.home = s.centre === 'play' ? '1' : '0';
      if (activeSlot === undefined) {
        dock.dataset.cap = '0'; // keep --nav-i: the capsule fades out where it is
      } else {
        const appearing = capWas !== '1';
        if (appearing) dock.classList.add('is-snap'); // fade in on the target slot instead of sliding from a stale index
        dock.style.setProperty('--nav-i', String(SLOT_INDEX[activeSlot]));
        dock.dataset.cap = '1';
        if (appearing) {
          void cap.offsetWidth; // flush so the snapped position is the transition's start; later --nav-i changes slide
          dock.classList.remove('is-snap');
        }
      }
      const pillMarbles = s.marbles === 1 ? t('nav.marblesAria.one') : t('nav.marblesAria', { n: s.marbles });
      pills.setAttribute('aria-label', `${t('marble.odds.coins', { n: s.coins })}, ${pillMarbles}`); // coins stay announced on Skin, where the screen chip is hidden
      setText(coinsNum, String(s.coins));
      setText(marblesNum, String(s.marbles));
    },
    onTap(h): void { handler = h; },
    holdLock(slot, on): void {
      if (on) held.add(slot);
      else if (held.delete(slot)) opening.add(slot);
    },
    // NAV-R6 the locked-Shop line; self-clears after `ms` on the injected clock.
    toast(message: string, ms?: number, clock?: MotionClock): void {
      clearToast();
      toastEl.textContent = message;
      if (ms !== undefined && clock) toastTimer = { clock, id: clock.setTimeout(() => { toastTimer = null; toastEl.textContent = ''; }, ms) };
    },
    dispose(): void {
      clearToast();
      handler = null;
      layer.remove();
      root.classList.remove('d4-nav-on', 'd4-nav-screen');
    },
  };
}
