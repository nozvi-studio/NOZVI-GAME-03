// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { createNavDock } from '../../../src/game/dom/navDock';
import { navState, type NavInput } from '../../../src/game/flow/navModel';
import { t } from '../../../src/game/text';
import { FakeClock } from './fakeClock';

const base: NavInput = {
  screen: 'home', loadoutMode: 'tab', marbleBusy: false, marbleUnlocked: true,
  marbles: 46, coins: 1250, skinAffordable: true, firstRunOpen: false, skillNew: false, guideAtSkill: false,
};
const state = (o: Partial<NavInput> = {}) => navState({ ...base, ...o });
const mount = () => {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const dock = createNavDock(root);
  return { root, dock, q: (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)! };
};

describe('NAV-R1 NAV-R14 dock layout and hooks', () => {
  it('NAV-R14 builds five slots with stable hooks, hidden until the first update', () => {
    const { q, root } = mount();
    for (const qa of ['nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings']) expect(q(qa), qa).not.toBeNull();
    expect(q('nav-layer').hidden).toBe(true);
    expect(root.classList.contains('d4-nav-on')).toBe(false);
  });

  it('NAV-R1 the active tab carries the gold highlight and aria-current', () => {
    const { dock, q } = mount();
    dock.update(state({ screen: 'characters' }), t);
    expect(q('nav-skin').classList.contains('is-on')).toBe(true);
    expect(q('nav-skin').getAttribute('aria-current')).toBe('page');
    for (const qa of ['nav-shop', 'nav-skill', 'nav-settings']) expect(q(qa).classList.contains('is-on'), qa).toBe(false);
    dock.update(state({ screen: 'home' }), t);
    expect(q('nav-skin').classList.contains('is-on')).toBe(false);
    expect(q('nav-skin').hasAttribute('aria-current')).toBe(false);
  });
});

describe('NAV-R2 NAV-R16 centre tab', () => {
  it('NAV-R16 the centre label is PLAY on Home and Home elsewhere', () => {
    const { dock, q } = mount();
    dock.update(state({ screen: 'home' }), t);
    expect([q('nav-centre').dataset.mode, q('nav-centre').getAttribute('aria-label')]).toEqual(['play', 'PLAY']);
    dock.update(state({ screen: 'settings' }), t);
    expect([q('nav-centre').dataset.mode, q('nav-centre').getAttribute('aria-label')]).toEqual(['home', 'Home']);
  });
});

describe('META3-R1..R4 dock r3', () => {
  it('META3-R1 five equal tabs in order, centre is a tab', () => {
    const { dock, root } = mount(); dock.update(state({ screen: 'characters' }), t);
    const tabs = [...root.querySelectorAll<HTMLElement>('.d4-nav > .d4-nav-tab')].map(b => b.dataset.qa);
    expect(tabs).toEqual(['nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings']);
  });
  it('META3-R2 icons are images; labels exist for every tab', () => {
    const { dock, q } = mount(); dock.update(state({ screen: 'settings' }), t);
    for (const qa of ['nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings']) {
      expect(q(qa).querySelector('img.d4-nav-img'), qa).not.toBeNull();
      expect(q(qa).getAttribute('aria-label'), qa).toBeTruthy();
    }
  });
  it('META3-R3 only the active tab is is-on; labels are plural', () => {
    const { dock, q } = mount(); dock.update(state({ screen: 'loadout' }), t);
    expect(q('nav-skill').classList.contains('is-on')).toBe(true);
    expect(['nav-shop', 'nav-skin', 'nav-centre', 'nav-settings'].some(k => q(k).classList.contains('is-on'))).toBe(false);
    expect(q('nav-skill').querySelector('.d4-nav-lbl')!.textContent).toBe('Skills');
    expect(q('nav-skin').querySelector('.d4-nav-lbl')!.textContent).toBe('Skins');
  });
  it('META3-R4 on Home the centre tab is the active PLAY state', () => {
    const { dock, q } = mount(); dock.update(state({ screen: 'home' }), t);
    const c = q('nav-centre');
    expect(c.dataset.mode).toBe('play');
    expect(c.classList.contains('is-on')).toBe(true);
    expect(c.querySelector<HTMLImageElement>('img.d4-nav-img')!.src).toMatch(/play\.webp$/);
    expect(c.querySelector('.d4-nav-lbl')!.textContent).toBe(t('home.playBig'));
    dock.update(state({ screen: 'characters' }), t);
    expect(c.dataset.mode).toBe('home');
    expect(c.classList.contains('is-on')).toBe(false);
    expect(c.querySelector<HTMLImageElement>('img.d4-nav-img')!.src).toMatch(/home\.webp$/);
  });
  it('META3-R4 taps still route: centre -> "centre", tabs -> their slot', () => {
    const { dock, q } = mount(); const h = vi.fn(); dock.onTap(h); dock.update(state(), t);
    q('nav-centre').click(); q('nav-skin').click();
    expect(h.mock.calls.map(c => c[0])).toEqual(['centre', 'skin']);
  });
  it('META3-R3 the capsule follows the active index and hides when none is active', () => {
    const { dock, q } = mount();
    const nav = q('nav-dock');
    dock.update(state({ screen: 'settings' }), t);
    expect([nav.style.getPropertyValue('--nav-i'), nav.dataset.home, nav.dataset.cap]).toEqual(['4', '0', '1']);
    dock.update(state({ screen: 'home' }), t);
    expect([nav.style.getPropertyValue('--nav-i'), nav.dataset.home, nav.dataset.cap]).toEqual(['2', '1', '1']);
    dock.update(state({ screen: 'characters' }), t);
    expect(nav.style.getPropertyValue('--nav-i')).toBe('1');
  });
});

describe('NAV-R5 NAV-R6 NAV-R7 badges, lock, dot', () => {
  it.each([[46, '46', 'Shop, 46 marbles'], [1, '1', 'Shop, 1 marble'], [150, '99+', 'Shop, 150 marbles']] as const)(
    'NAV-R5 %i marbles -> badge %s and label "%s"', (marbles, text, label) => {
      const { dock, q } = mount();
      dock.update(state({ marbles }), t);
      expect(q('nav-shop-badge').textContent).toBe(text);
      expect(q('nav-shop-badge').hidden).toBe(false);
      expect(q('nav-shop').getAttribute('aria-label')).toBe(label);
    });

  it('NAV-R5 no marbles: badge hidden and the label is just Shop', () => {
    const { dock, q } = mount();
    dock.update(state({ marbles: 0 }), t);
    expect(q('nav-shop-badge').hidden).toBe(true);
    expect(q('nav-shop').getAttribute('aria-label')).toBe('Shop');
  });

  it('NAV-R3 the pill row has an accessible name with the coins and marbles', () => {
    const { dock, q } = mount();
    dock.update(state({ screen: 'characters' }), t);
    expect(q('nav-pills').getAttribute('aria-label')).toBe('1250 coins, 46 marbles');
  });

  it('NAV-R6 a locked Shop is greyed with a lock, aria-disabled, and no badge', () => {
    const { dock, q } = mount();
    dock.update(state({ marbleUnlocked: false, marbles: 5 }), t);
    const shop = q('nav-shop');
    expect(shop.classList.contains('is-locked')).toBe(true);
    expect(shop.getAttribute('aria-disabled')).toBe('true');
    expect(shop.getAttribute('aria-label')).toBe('Shop, Play 1 run to unlock'); // NAV-R6 the tab name stays in the accessible name
    expect(q('nav-shop-lock').hidden).toBe(false);
    expect(q('nav-shop-badge').hidden).toBe(true);
    dock.update(state({ marbleUnlocked: true }), t);
    expect(shop.classList.contains('is-locked')).toBe(false);
    expect(shop.hasAttribute('aria-disabled')).toBe(false);
    expect(q('nav-shop-lock').hidden).toBe(true);
  });

  it('NAV-R7 the red dot shows only while a skin is affordable', () => {
    const { dock, q } = mount();
    dock.update(state({ skinAffordable: true }), t);
    expect(q('nav-skin-dot').hidden).toBe(false);
    dock.update(state({ skinAffordable: false }), t);
    expect(q('nav-skin-dot').hidden).toBe(true);
  });
});

describe('ONB-R17 R18 a lock that springs open', () => {
  it.each(['shop', 'skill'] as const)('ONB-R17 %s stays locked while held, then its chip opens and goes', slot => {
    const { dock, q } = mount();
    dock.holdLock(slot, true);
    dock.update(state(), t);
    const btn = q(`nav-${slot}`), chip = q(`nav-${slot}-lock`);
    expect([btn.classList.contains('is-locked'), chip.hidden]).toEqual([true, false]);
    dock.holdLock(slot, false);
    dock.update(state(), t);
    expect([btn.classList.contains('is-locked'), chip.hidden, chip.classList.contains('is-opening')]).toEqual([false, false, true]);
    dock.update(state(), t);
    expect(chip.hidden).toBe(false);
    chip.dispatchEvent(new Event('animationend'));
    expect([chip.hidden, chip.classList.contains('is-opening')]).toEqual([true, false]);
  });
  it('ONB-R17 a lock that was never held goes at once', () => {
    const { dock, q } = mount();
    dock.holdLock('shop', false);
    dock.update(state(), t);
    expect(q('nav-shop-lock').hidden).toBe(true);
  });
});

describe('NAV-R3 pills, NAV-R14 persistence, NAV-R10 hide', () => {
  it('NAV-R3 the pill row shows coins and marbles', () => {
    const { dock, q } = mount();
    dock.update(state({ coins: 1250, marbles: 46 }), t);
    expect([q('nav-coins').textContent, q('nav-marbles').textContent]).toEqual(['1250', '46']);
  });

  it('NAV-R14 update mutates in place: every slot node stays the same element', () => {
    const { dock, q } = mount();
    const before = ['nav-dock', 'nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings'].map(qa => q(qa));
    dock.update(state({ screen: 'home' }), t);
    dock.update(state({ screen: 'marble' }), t);
    dock.update(state({ screen: 'settings' }), t);
    expect(['nav-dock', 'nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings'].map(qa => q(qa))).toEqual(before);
    before.forEach((node, i) => expect(node).toBe(['nav-dock', 'nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings'].map(qa => q(qa))[i]));
  });

  it('NAV-R10 a hidden state hides the layer and clears the root class', () => {
    const { dock, q, root } = mount();
    dock.update(state(), t);
    expect(root.classList.contains('d4-nav-on')).toBe(true);
    dock.update(state({ screen: 'results' }), t);
    expect(q('nav-layer').hidden).toBe(true);
    expect(root.classList.contains('d4-nav-on')).toBe(false);
  });

  it('NAV-R16 the dock sets no inline sizes (sizes come from --nav-* tokens)', () => {
    const { dock, q } = mount();
    dock.update(state(), t);
    expect(q('nav-dock').getAttribute('style') ?? '').toMatch(/^(--nav-i: \d;?)?$/);
  });
});

describe('NAV-R6 taps and toast', () => {
  it('NAV-R15 a tap reports its slot to the handler', () => {
    const { dock, q } = mount();
    const h = vi.fn();
    dock.onTap(h);
    dock.update(state(), t);
    for (const qa of ['nav-shop', 'nav-skin', 'nav-centre', 'nav-skill', 'nav-settings']) q(qa).click();
    expect(h.mock.calls.map(c => c[0])).toEqual(['shop', 'skin', 'centre', 'skill', 'settings']);
  });

  it('NAV-R6 the toast clears itself after its time', () => {
    const { dock, q } = mount();
    const clock = new FakeClock();
    dock.toast('Play 1 run to unlock', 1600, clock);
    expect(q('nav-toast').textContent).toBe('Play 1 run to unlock');
    clock.advance(1600);
    expect(q('nav-toast').textContent).toBe('');
    expect(clock.pending()).toBe(0);
  });

  it('NAV-R6 a second toast restarts the timer; update() clears a sticky toast', () => {
    const { dock, q } = mount();
    const clock = new FakeClock();
    dock.toast('a', 1000, clock);
    clock.advance(600);
    dock.toast('b', 1000, clock);
    clock.advance(600);
    expect(q('nav-toast').textContent).toBe('b');
    dock.toast('sticky');
    dock.update(state({ screen: 'characters' }), t);
    expect(q('nav-toast').textContent).toBe('');
  });
});

describe('META3-R3 the capsule always slides', () => {
  const cap = (root: HTMLElement) => root.querySelector<HTMLElement>('.d4-nav-cap')!;
  it('META3-R3 the capsule stays in the DOM, never display:none, and --nav-i follows each slot', () => {
    const { root, dock } = mount();
    const c = cap(root);
    const order: [Partial<NavInput>, string][] = [
      [{ screen: 'characters' }, '1'], [{ screen: 'marble' }, '0'], [{ screen: 'settings' }, '4'], [{ screen: 'loadout' }, '3'], [{ screen: 'home' }, '2'],
    ];
    for (const [o, i] of order) {
      dock.update(state(o), t);
      expect(cap(root)).toBe(c);
      expect(c.style.display).toBe('');
      expect(root.querySelector<HTMLElement>('.d4-nav')!.style.getPropertyValue('--nav-i')).toBe(i);
    }
  });
  it('META3-R3 no active slot keeps the capsule rendered (data-cap 0, last --nav-i kept); a return snaps then fades in', () => {
    const { root, dock } = mount();
    const nav = root.querySelector<HTMLElement>('.d4-nav')!;
    dock.update(state({ screen: 'settings' }), t);
    dock.update({ ...state({ screen: 'settings' }), activeTab: null, centre: 'home' }, t);
    expect(nav.dataset.cap).toBe('0');
    expect(nav.style.getPropertyValue('--nav-i')).toBe('4');
    expect(cap(root).isConnected).toBe(true);
    dock.update(state({ screen: 'characters' }), t);
    expect(nav.dataset.cap).toBe('1');
    expect(nav.style.getPropertyValue('--nav-i')).toBe('1');
    expect(nav.classList.contains('is-snap')).toBe(false);
  });
  it('META3-R3 a hidden dock keeps the capsule slot; META3-R4 the centre carries the play mode class hook', () => {
    const { root, dock, q } = mount();
    dock.update(state({ screen: 'characters' }), t);
    dock.update(state({ screen: 'marble', marbleBusy: true }), t);
    expect(q('nav-layer').hidden).toBe(true);
    expect(root.querySelector<HTMLElement>('.d4-nav')!.style.getPropertyValue('--nav-i')).toBe('1');
    dock.update(state({ screen: 'home' }), t);
    expect(q('nav-centre').dataset.mode).toBe('play');
  });
});

describe('META3-R3 tap feedback', () => {
  const down = (n: HTMLElement, type: string) => n.dispatchEvent(new Event(type, { bubbles: true }));
  it('META3-R3 the select pop restarts only when the active slot changes', () => {
    const { dock, q } = mount();
    dock.update(state({ screen: 'home' }), t);
    expect(q('nav-centre').classList.contains('is-pop')).toBe(false); // first update just lands
    dock.update(state({ screen: 'characters' }), t);
    expect(q('nav-skin').classList.contains('is-pop')).toBe(true);
    q('nav-skin').classList.remove('is-pop'); // as animationend would
    dock.update(state({ screen: 'characters', coins: 5 }), t);
    expect(q('nav-skin').classList.contains('is-pop')).toBe(false);
    dock.update(state({ screen: 'home' }), t);
    expect(q('nav-centre').classList.contains('is-pop')).toBe(true);
  });
  it('META3-R3 pointerdown adds is-pressed, pointerup / cancel / leave remove it', () => {
    const { dock, q } = mount();
    dock.update(state(), t);
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
      down(q('nav-skill'), 'pointerdown');
      expect(q('nav-skill').classList.contains('is-pressed')).toBe(true);
      down(q('nav-skill'), ev);
      expect(q('nav-skill').classList.contains('is-pressed')).toBe(false);
    }
  });
  it('META3-R3 the PLAY breathe class is on the centre only in play mode', () => {
    const { dock, q } = mount();
    dock.update(state({ screen: 'home' }), t);
    expect(q('nav-centre').classList.contains('is-breathe')).toBe(true);
    dock.update(state({ screen: 'characters' }), t);
    expect(q('nav-centre').classList.contains('is-breathe')).toBe(false);
  });
  it('META3-R3 a locked Shop tap shakes the icon', () => {
    const { dock, q } = mount();
    dock.update(state({ marbleUnlocked: false }), t);
    q('nav-shop').click();
    expect(q('nav-shop').querySelector('.d4-nav-ico')!.classList.contains('is-shake')).toBe(true);
  });
});
