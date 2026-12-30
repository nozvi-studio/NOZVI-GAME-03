// @vitest-environment happy-dom
// The Skins screen as a contract: the order of the outside calls, swipe against tap, and what leaving stops.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { activeSkin, setActiveSkin } from '../../../src/game/art/skins';
import { charactersScreen } from '../../../src/game/dom/screens/charactersScreen';
import type { MetaHeroPort, MetaHeroSlot, UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { grantCoins } from '../../support/grantCoins';
import { FakeClock } from './fakeClock';

afterEach(() => {
  setActiveSkin('snake');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  document.body.className = '';
});

interface Options { coins?: number; reduced?: boolean; owned?: string[] }

function mount({ coins = 0, reduced = false, owned = [] }: Options = {}) {
  const log: string[] = [];
  const frames = new Map<number, FrameRequestCallback>();
  let frame = 0;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.set(++frame, cb); return frame; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => { frames.delete(id); });
  const balance = loadBalance();
  const store = memoryStore();
  const session = createSession({ balance, store, newSeed: () => 1, today: () => 20_000, now: () => 0 });
  for (let i = 0; i < 5; i++) grantCoins(session, store);
  for (const id of owned) session.buySkin(id);
  if (owned.length) session.equipSkin('snake');
  const real = session.skinsModel.bind(session);
  if (coins === 0 && !owned.length) vi.spyOn(session, 'skinsModel').mockImplementation(() => ({ ...real(), coins: 0 }));
  const buy = session.buySkin.bind(session), equip = session.equipSkin.bind(session);
  const buySpy = vi.spyOn(session, 'buySkin').mockImplementation(id => { log.push(`buy:${id}`); return buy(id); });
  const equipSpy = vi.spyOn(session, 'equipSkin').mockImplementation(id => { log.push(`equip:${id}`); return equip(id); });
  const synth = {
    unlock: vi.fn(), setOn: vi.fn(), buzz: vi.fn(), stop: vi.fn(),
    play: vi.fn((cue: string) => { log.push(`sound:${cue}(${activeSkin()})`); }),
  };
  const port = {
    setSlot: vi.fn((s: MetaHeroSlot | null) => { log.push(`slot:${s ? s.skin : 'none'}`); return s !== null; }),
    play: vi.fn((a: string) => { log.push(`play:${a}`); }),
    load: vi.fn((id: string) => { log.push(`load:${id}`); }),
    isLive: () => true,
  };
  const clock = new FakeClock();
  const root = document.createElement('div');
  if (reduced) root.classList.add('reduced-motion');
  document.body.appendChild(root);
  let modal = false;
  const bridge = {
    session, synth, t, balance, metaHero: port as unknown as MetaHeroPort,
    overlays: { isModalOpen: () => modal },
    refreshNav: () => { log.push('nav'); },
    setNavBusy: (on: boolean) => { log.push(`busy:${on}`); },
  } as unknown as UiBridge;
  const cleanup = charactersScreen(root, { bridge, clock }) as () => void;
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`)!;
  const tile = (id: string) => q(`chars-token-${id}`);
  const act = () => q('chars-action');
  const selected = () => root.querySelector<HTMLElement>('.d4-tile.is-selected')!.dataset.qa!.replace('chars-token-', '');
  const takeLog = () => log.splice(0);
  const runFrames = () => { const batch = [...frames.values()]; frames.clear(); for (const cb of batch) cb(0); };
  takeLog();
  return {
    root, session, clock, balance, synth, port, cleanup, q, tile, act, selected, takeLog, frames, runFrames, buySpy, equipSpy,
    setModal: (on: boolean) => { modal = on; },
  };
}
const ptr = (el: Element, type: string, x: number, y: number) =>
  el.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }));
const key = (k: string, target: EventTarget = document) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
const dblclick = (el: Element) => el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
const hero = (root: HTMLElement) => root.querySelector<HTMLElement>('[data-qa^="hero-"]')!;

describe('order of the outside calls', () => {
  it('META3-R28 selecting an owned skin: sound, slot, pills; the rig loads after the pause', () => {
    const m = mount({ owned: ['ginger'] });
    m.tile('ginger').click();
    expect(m.takeLog()).toEqual(['sound:uiTap(snake)', 'slot:ginger', 'nav']);
    m.clock.advance(m.balance.skinAnim.load.previewDebounceMs);
    expect(m.takeLog()).toEqual(['load:ginger']);
    m.clock.advance(m.balance.ui.doubleTap.windowMs + 1);
    m.tile('ginger').click(); // the same skin again, too late for a double tap: nothing
    expect(m.takeLog()).toEqual([]);
  });

  it('META3-R11 selecting a locked skin: sound, empty slot, pills; no rig load', () => {
    const m = mount();
    m.tile('capy').click();
    expect(m.takeLog()).toEqual(['sound:uiTap(snake)', 'slot:none', 'nav']);
    m.clock.advance(m.balance.skinAnim.load.previewDebounceMs * 2);
    expect(m.takeLog()).toEqual([]);
  });

  it('META3-R8 EQUIP saves, switches the skin, then sounds and redraws', () => {
    const m = mount({ owned: ['ginger'] });
    m.tile('ginger').click();
    m.takeLog();
    m.act().click();
    expect(m.takeLog()).toEqual(['equip:ginger', 'sound:uiTap(ginger)', 'nav']);
    expect(m.act().classList.contains('is-equipped-badge')).toBe(true);
  });

  it('META3-R8 a refused equip does nothing more', () => {
    const m = mount({ owned: ['ginger'] });
    m.tile('ginger').click();
    m.takeLog();
    m.equipSpy.mockReturnValue(false);
    m.act().click();
    dblclick(m.tile('ginger'));
    expect(m.takeLog()).toEqual([]);
    expect(activeSkin()).toBe('snake');
  });

  it('META3-R37 a double click selects, then equips', () => {
    const m = mount({ owned: ['ginger'] });
    dblclick(m.tile('ginger'));
    expect(m.takeLog()).toEqual(['sound:uiTap(snake)', 'slot:ginger', 'nav', 'equip:ginger', 'sound:uiTap(ginger)', 'nav']);
  });

  it('META3-R37 a double tap needs the same tile and the same place', () => {
    const m = mount({ owned: ['ginger', 'pup'] });
    const tap = (id: string, x: number) => { ptr(m.tile(id), 'pointerup', x, 0); m.tile(id).click(); };
    const far = m.balance.ui.doubleTap.tapMaxMovePx + 1;
    tap('ginger', 0);
    tap('pup', 0);
    tap('ginger', 0);
    tap('ginger', far);
    expect(m.session.skinsModel().equipped).toBe('snake');
    tap('ginger', far);
    expect(m.session.skinsModel().equipped).toBe('ginger');
    m.takeLog();
    dblclick(m.tile('ginger')); // already equipped: nothing
    expect(m.takeLog()).toEqual([]);
  });

  it('META3-R41 buy: save, slot, celebrate, redraw, then the reveal takes the stage; closing gives it back', () => {
    const m = mount({ coins: 1 });
    m.tile('duck').click();
    m.takeLog();
    m.act().click();
    expect(m.takeLog()).toEqual(['buy:duck', 'slot:duck', 'play:celebrate', 'nav', 'busy:true', 'slot:none']);
    expect(activeSkin()).toBe('duck');
    expect(hero(m.root).dataset.reaction).toBe('celebrate');
    const parts = ['.d4-chars-top', '.d4-chars-stage', '.d4-chars-identity', '.d4-chars-footer', '.d4-chars-tray'];
    const inert = () => parts.map(p => !!m.root.querySelector<HTMLElement>(p)!.inert);
    expect(inert()).toEqual([true, true, true, true, true]);
    m.clock.advance(10000);
    expect(m.takeLog().filter(l => l === 'load:duck')).toEqual(['load:duck']);
    m.q('marble-reveal').click();
    m.clock.advance(m.balance.ui.marble.closeFadeMs);
    expect(m.takeLog().slice(-3)).toEqual(['slot:duck', 'busy:false', 'nav']); // ECO-R19 then the model is read again
    expect(inert()).toEqual([false, false, false, false, false]);
    expect(document.activeElement).toBe(m.act());
    key('ArrowRight');
    expect(m.selected()).not.toBe('duck'); // the keys work again
  });

  it('a refused buy changes nothing', () => {
    const m = mount({ coins: 1 });
    m.tile('duck').click();
    m.takeLog();
    m.buySpy.mockReturnValue({ ok: false, reason: 'coins' });
    m.act().click();
    expect(m.takeLog()).toEqual([]);
    expect(m.root.querySelector('[data-qa="marble-reveal"]')).toBeNull();
    expect(activeSkin()).toBe('snake');
  });

  it('META3-R31 NEED: sound, the button shakes, the hero and the rig deny', () => {
    const m = mount();
    m.tile('duck').click();
    m.takeLog();
    const button = m.act();
    button.animate = undefined as unknown as HTMLElement['animate']; // the clock fallback of the shake
    button.click();
    expect(m.takeLog()).toEqual(['sound:nope(snake)', 'play:denied']);
    expect(hero(m.root).dataset.reaction).toBe('denied');
    m.clock.advance(1);
    expect(button.style.transform).toContain('translateX');
  });
});

describe('swipe against tap', () => {
  it('META3-R28 a cancelled touch neither selects nor pokes, and an up without a down is ignored', () => {
    const m = mount();
    const stage = m.q('chars-stage');
    ptr(hero(m.root), 'pointerdown', 200, 200);
    ptr(stage, 'pointercancel', 200, 200);
    ptr(hero(m.root), 'pointerup', 50, 200);
    ptr(hero(m.root), 'pointerup', 200, 200);
    expect(m.takeLog()).toEqual([]);
    ptr(stage, 'pointerdown', 200, 200);
    ptr(hero(m.root), 'pointerup', 200, 200); // the touch began beside the hero: no poke
    ptr(hero(m.root), 'pointerdown', 200, 200);
    ptr(stage, 'pointercancel', 200, 200);
    ptr(stage, 'pointerdown', 200, 200);
    ptr(stage, 'pointerup', 200, 200); // the cancelled touch is forgotten
    expect(m.takeLog()).toEqual([]);
  });

  it('META3-R28 keys: other keys, a listbox and an open dialog are ignored', () => {
    const m = mount();
    key('Enter');
    const list = document.createElement('div');
    list.setAttribute('role', 'listbox');
    document.body.appendChild(list);
    key('ArrowRight', list);
    m.setModal(true);
    key('ArrowRight');
    expect(m.selected()).toBe('snake');
    m.setModal(false);
    key('ArrowRight');
    expect(m.selected()).not.toBe('snake');
  });
  it('META3-R28 a long vertical drag from the hero is no tap', () => {
    const m = mount();
    ptr(hero(m.root), 'pointerdown', 200, 200);
    ptr(hero(m.root), 'pointerup', 205, 200 + m.balance.ui.chars.swipeMinPx);
    expect(m.takeLog()).toEqual([]);
    expect(m.selected()).toBe('snake');
  });
});

describe('motion and layout', () => {
  it('a selection animates the stage and the tile, and centres it smoothly; Reduce Motion does neither', () => {
    for (const reduced of [false, true]) {
      const m = mount({ reduced });
      const scroller = m.q('chars-scroll');
      const scrollTo = vi.fn();
      Object.assign(scroller, { scrollTo });
      m.tile('ginger').click();
      expect(m.root.querySelector('.d4-chars-hero-wrap')!.classList.contains('is-swap')).toBe(!reduced);
      expect(m.tile('ginger').classList.contains('is-pop')).toBe(!reduced);
      expect(scrollTo.mock.calls.at(-1)![0].behavior).toBe(reduced ? 'auto' : 'smooth');
      Object.defineProperty(scroller, 'clientWidth', { value: 300, configurable: true });
      Object.defineProperty(scroller, 'scrollWidth', { value: 900, configurable: true });
      m.tile('snake').getBoundingClientRect = () => ({ left: 0, width: 70 }) as DOMRect;
      m.q('chars-next').click();
      expect(scrollTo.mock.calls.at(-1)![0]).toEqual({ left: 210, behavior: reduced ? 'auto' : 'smooth' }); // one column: its width
      m.cleanup();
    }
  });

  it('AUD-R18 the arrows under the skins answer with the tap', () => {
    const m = mount();
    m.takeLog();
    m.q('chars-next').click();
    m.q('chars-prev').click();
    expect(m.takeLog().filter(l => l.startsWith('sound:'))).toEqual(['sound:uiTap(snake)', 'sound:uiTap(snake)']);
    m.cleanup();
  });

  it('the arrows are set after the first layout and the parts enter in turn', () => {
    const m = mount();
    const next = m.q('chars-next');
    next.removeAttribute('aria-disabled');
    m.runFrames();
    expect(next.getAttribute('aria-disabled')).toBe('true');
    m.clock.advance(32);
    expect([...m.root.querySelector('.d4-chars')!.children].every(c => c.classList.contains('is-in'))).toBe(true);
  });

  it('META3-R11 the silhouette of a locked skin is that skin, sized like the head', () => {
    const m = mount();
    m.tile('capy').click();
    const img = m.q('chars-silhouette') as HTMLImageElement;
    expect(img.getAttribute('src')).toContain('capy');
    expect(img.style.transform).toContain('translate(-50%, -50%)');
    expect(m.q('chars-stage').style.getPropertyValue('--halo')).not.toBe('');
  });
});

describe('leaving', () => {
  const documentKeys = () => {
    const add = vi.spyOn(document, 'addEventListener'), remove = vi.spyOn(document, 'removeEventListener');
    return () => {
      const left = new Set(add.mock.calls.map(c => c[1]));
      for (const c of remove.mock.calls) left.delete(c[1]);
      return left.size;
    };
  };

  it('at rest: no timer, frame or document listener is left, and a waiting rig load is dropped', () => {
    const listeners = documentKeys();
    const m = mount({ owned: ['ginger'] });
    m.tile('ginger').click();
    m.takeLog();
    m.cleanup();
    expect(m.takeLog()).toEqual(['slot:none']);
    expect([m.clock.pending(), m.frames.size, listeners()]).toEqual([0, 0, 0]);
    expect(m.root.children.length).toBe(0);
    expect(document.body.classList.contains('d4-mystic-band')).toBe(false);
    m.clock.advance(10000);
    expect(m.takeLog()).toEqual([]);
  });

  it('META3-R41 in mid-reveal: the reveal goes, the dock comes back, nothing runs on', () => {
    const listeners = documentKeys();
    const m = mount({ coins: 1 });
    m.tile('duck').click();
    m.act().click();
    m.clock.advance(100);
    m.takeLog();
    m.cleanup();
    expect(m.takeLog()).toEqual(['slot:none', 'slot:none', 'busy:false']);
    expect([m.clock.pending(), m.frames.size, listeners()]).toEqual([0, 0, 0]);
    expect(document.querySelector('[data-qa="marble-reveal"]')).toBeNull();
    m.clock.advance(10000);
    expect(m.takeLog()).toEqual([]);
  });

  it('the second dispose is silent: the next screen keeps its slot and its backdrop class', () => {
    const m = mount({ coins: 1 });
    m.tile('duck').click();
    m.act().click();
    m.cleanup();
    m.takeLog();
    document.body.classList.add('d4-mystic-band'); // the next screen's
    m.cleanup();
    expect(m.takeLog()).toEqual([]);
    expect(document.body.classList.contains('d4-mystic-band')).toBe(true);
  });
});
