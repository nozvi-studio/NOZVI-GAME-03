// NAV-R1 / NAV-R14 the persistent bottom dock: static DOM built once, then updated in place. No per-frame work (NAV-R16).
import type { NavState } from '../flow/navModel';
import type { MotionClock } from './clock';
import { icon } from './icons';
import { NAV_ICONS } from './navIcons';
import { el } from './screens/screenParts';

export type NavSlot = 'shop' | 'skin' | 'centre' | 'skill' | 'settings';
export type NavText = (key: string, vars?: Record<string, string | number>) => string;

export interface NavDock {
  readonly el: HTMLElement;
  update(s: NavState, t: NavText): void;
  onTap(h: ((slot: NavSlot) => void) | null): void;
  /** Shows a status line above the dock; ms undefined keeps it until the next update() or toast(). */
  toast(message: string, ms?: number, clock?: MotionClock): void;
  dispose(): void;
}

type TabSlot = Exclude<NavSlot, 'centre'>;

// NAV-R14 creates the dock once; UiHost appends it to #ui-root and never re-mounts it.
export function createNavDock(root: HTMLElement): NavDock {
  let handler: ((slot: NavSlot) => void) | null = null;
  let toastTimer: { clock: MotionClock; id: number } | null = null;
  let centreMode: 'play' | 'home' | null = null;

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
  const tab = (slot: TabSlot, iconHtml: string) => {
    const btn = el('button', 'd4-nav-tab', { type: 'button', 'data-qa': `nav-${slot}` });
    const ico = el('span', 'd4-nav-ico');
    ico.innerHTML = iconHtml;
    const lbl = el('span', 'd4-nav-lbl');
    btn.append(ico, lbl);
    btn.addEventListener('click', () => handler?.(slot));
    return { btn, ico, lbl };
  };
  const shop = tab('shop', NAV_ICONS.cart);
  const shopBadge = el('span', 'd4-nav-badge', { 'data-qa': 'nav-shop-badge', 'aria-hidden': 'true' });
  const shopLock = el('span', 'd4-nav-lock', { 'data-qa': 'nav-shop-lock', 'aria-hidden': 'true' });
  shopLock.innerHTML = icon('lock', { size: 16 });
  shopBadge.hidden = true;
  shopLock.hidden = true;
  shop.ico.append(shopBadge, shopLock);
  const skin = tab('skin', NAV_ICONS.crown);
  const skinDot = el('span', 'd4-nav-dot', { 'data-qa': 'nav-skin-dot', 'aria-hidden': 'true' });
  skinDot.hidden = true;
  skin.ico.appendChild(skinDot);
  const skill = tab('skill', `<span class="d4-nav-chip">${NAV_ICONS.bolt}</span>`);
  const settings = tab('settings', NAV_ICONS.gear);

  const centre = el('div', 'd4-nav-center');
  const play = el('button', 'd4-nav-play', { type: 'button', 'data-qa': 'nav-centre' });
  play.addEventListener('click', () => handler?.('centre'));
  centre.appendChild(play);

  dock.append(shop.btn, skin.btn, centre, skill.btn, settings.btn);
  const toastEl = el('div', 'd4-nav-toast', { 'data-qa': 'nav-toast', role: 'status' });
  layer.append(pills, toastEl, dock);
  root.appendChild(layer);

  const setText = (node: HTMLElement, text: string): void => { if (node.textContent !== text) node.textContent = text; };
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
      shop.btn.classList.toggle('is-locked', s.shopLocked);
      if (s.shopLocked) shop.btn.setAttribute('aria-disabled', 'true'); else shop.btn.removeAttribute('aria-disabled');
      shop.btn.setAttribute('aria-label', s.shopLocked ? `${t('nav.shop')}, ${t('nav.shopLocked')}` : s.shopBadge === null ? t('nav.shop') : marbleAria);
      shopLock.hidden = !s.shopLocked;
      shopBadge.hidden = s.shopBadge === null;
      setText(shopBadge, s.shopBadge ?? '');
      skinDot.hidden = !s.skinDot;
      const active: Record<TabSlot, boolean> = {
        shop: s.activeTab === 'shop', skin: s.activeTab === 'skin', skill: s.activeTab === 'skill', settings: s.activeTab === 'settings',
      };
      for (const [slot, t2] of [['shop', shop], ['skin', skin], ['skill', skill], ['settings', settings]] as const) {
        t2.btn.classList.toggle('is-on', active[slot]);
        if (active[slot]) t2.btn.setAttribute('aria-current', 'page'); else t2.btn.removeAttribute('aria-current');
      }
      if (centreMode !== s.centre) {
        centreMode = s.centre;
        play.innerHTML = s.centre === 'play' ? NAV_ICONS.play : NAV_ICONS.home;
        play.dataset.mode = s.centre;
        play.classList.toggle('is-home', s.centre === 'home');
      }
      play.setAttribute('aria-label', s.centre === 'play' ? t('home.playBig') : t('nav.home'));
      const pillMarbles = s.marbles === 1 ? t('nav.marblesAria.one') : t('nav.marblesAria', { n: s.marbles });
      pills.setAttribute('aria-label', `${t('marble.odds.coins', { n: s.coins })}, ${pillMarbles}`); // coins stay announced on Skin, where the screen chip is hidden
      setText(coinsNum, String(s.coins));
      setText(marblesNum, String(s.marbles));
    },
    onTap(h): void { handler = h; },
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
