// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installBubble as installDebug } from '../../src/debug/bubble';
import { activeSkin, setActiveSkin } from '../../src/game/art/skins';
import { memoryStore, SAVE_KEY } from '../../src/meta';
import { createSession } from '../../src/session';
import { loadBalance } from '../support/balance';

const ROOT_W = 360, ROOT_H = 640, SIZE = 44;
const rect = (left: number, top: number, width: number, height: number) =>
  ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) }) as DOMRect;

function setup(withSession = true) {
  const root = document.createElement('div');
  root.id = 'ui-root';
  document.body.appendChild(root);
  const balance = loadBalance();
  const store = memoryStore();
  const session = createSession({ balance, store, newSeed: () => 1, now: () => 0 });
  const refresh = vi.fn();
  const dispose = installDebug({ root, store, balance, session: () => (withSession ? session : undefined), refresh });
  const q = <T extends HTMLElement = HTMLButtonElement>(qa: string) => root.querySelector<T>(`[data-qa="${qa}"]`)!;
  const bubble = q('debug-bubble');
  root.getBoundingClientRect = () => rect(0, 0, ROOT_W, ROOT_H);
  // the bubble sits where --dbg-x / --dbg-y put it, else at its bottom-right default
  bubble.getBoundingClientRect = () => rect(parseFloat(bubble.style.getPropertyValue('--dbg-x') || '300'),
    parseFloat(bubble.style.getPropertyValue('--dbg-y') || '500'), SIZE, SIZE);
  const stored = () => JSON.parse(store.get(SAVE_KEY)!).data;
  return { root, balance, store, session, refresh, dispose, q, bubble, stored };
}
const pointer = (node: EventTarget, type: string, x: number, y: number) =>
  node.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0 }));
const at = (n: HTMLElement) => [n.style.getPropertyValue('--dbg-x'), n.style.getPropertyValue('--dbg-y')];

afterEach(() => { document.body.innerHTML = ''; setActiveSkin('snake'); });

describe('DBG-R9 debug bubble', () => {
  it('DBG-R2 installing mounts the bubble with the menu closed; tap toggles the menu; dispose removes it', () => {
    const m = setup();
    const menu = m.q<HTMLElement>('debug-menu');
    expect(m.bubble.tagName).toBe('BUTTON');
    expect(menu.hidden).toBe(true);
    m.bubble.click();
    expect(menu.hidden).toBe(false);
    expect([...menu.querySelectorAll('button')].map(b => b.textContent)).toEqual(['+500 coins', 'Unlock all skins', 'Reset skins']);
    m.bubble.click();
    expect(menu.hidden).toBe(true);
    m.dispose();
    expect(m.root.querySelector('[data-qa="debug-bubble"]')).toBeNull();
  });

  it('DBG-R3 +500 coins edits the save, reloads the session and refreshes', () => {
    const m = setup();
    m.bubble.click();
    m.q('debug-coins').click();
    expect(m.session.skinsModel().coins).toBe(500);
    expect(m.stored().coins).toBe(500);
    expect(m.refresh).toHaveBeenCalledTimes(1);
    expect(m.q<HTMLElement>('debug-menu').hidden).toBe(true);
  });

  it('DBG-R9 unlock all owns every catalogue skin, keeping the equipped one and the coins', () => {
    const m = setup();
    m.q('debug-coins').click();
    m.session.buySkin('pup');
    m.q('debug-unlock').click();
    expect(m.session.skinsModel().skins.every(s => s.owned)).toBe(true);
    expect(m.session.skinsModel()).toMatchObject({ equipped: 'pup', coins: 200 });
    expect(m.stored().ownedSkins).toEqual(m.balance.skins.list.map(s => s.id));
    expect(m.refresh).toHaveBeenCalledTimes(2);
  });

  it('DBG-R9 reset skins owns and equips only the default skin, keeping the coins', () => {
    const m = setup();
    m.q('debug-coins').click();
    m.session.buySkin('pup');
    setActiveSkin('pup');
    m.q('debug-reset').click();
    expect(m.session.skinsModel().skins.filter(s => s.owned).map(s => s.id)).toEqual(['snake']);
    expect(m.session.skinsModel()).toMatchObject({ equipped: 'snake', coins: 200 });
    expect(activeSkin()).toBe('snake');
    expect(m.refresh).toHaveBeenCalledTimes(2);
  });

  it('DBG-R9 an action before the session exists changes nothing', () => {
    const m = setup(false);
    m.q('debug-coins').click();
    expect(m.store.get(SAVE_KEY)).toBeNull();
    expect(m.refresh).not.toHaveBeenCalled();
  });

  it('DBG-R5 dragging moves the bubble, keeps it inside the viewport and does not open the menu', () => {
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
    expect(m.q<HTMLElement>('debug-menu').hidden).toBe(true);
    m.bubble.click();
    expect(m.q<HTMLElement>('debug-menu').hidden).toBe(false);
  });

  it('DBG-R5 a small jitter stays a tap', () => {
    const m = setup();
    pointer(m.bubble, 'pointerdown', 310, 510);
    pointer(m.bubble, 'pointermove', 312, 511);
    pointer(m.bubble, 'pointerup', 312, 511);
    m.bubble.click();
    expect(at(m.bubble)).toEqual(['', '']);
    expect(m.q<HTMLElement>('debug-menu').hidden).toBe(false);
  });
});
