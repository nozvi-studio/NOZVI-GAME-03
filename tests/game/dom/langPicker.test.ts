// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLangPicker, placeList } from '../../../src/game/dom/screens/langPicker';

const options = [{ id: 'en', endonym: 'English' }, { id: 'vi', endonym: 'Tiếng Việt' }, { id: 'ja', endonym: '日本語' }];
afterEach(() => { document.body.replaceChildren(); });

function mount(value = 'en') {
  const onChange = vi.fn();
  const onTap = vi.fn();
  const picker = createLangPicker({ id: 'settings-language', qa: 'settings-language', label: 'Language', options, value, onChange, onTap });
  document.body.append(picker.el);
  const list = (): HTMLElement => picker.el.querySelector<HTMLElement>('[role="listbox"]')!;
  const opt = (id: string): HTMLElement => picker.el.querySelector<HTMLElement>(`[role="option"][data-value="${id}"]`)!;
  return { picker, onChange, onTap, list, opt };
}

describe('META3-R22 custom language picker', () => {
  it('META3-R22 renders a collapsed button with the current endonym', () => {
    const { picker } = mount('vi');
    expect(picker.button.getAttribute('aria-haspopup')).toBe('listbox');
    expect(picker.button.getAttribute('aria-expanded')).toBe('false');
    expect(picker.button.getAttribute('data-qa')).toBe('settings-language');
    expect(picker.button.id).toBe('settings-language');
    expect(picker.button.textContent).toContain('Tiếng Việt');
  });
  it('AUD-R18 opening the list and picking a language each answer once; a tap outside does not', () => {
    const { picker, onTap, opt } = mount();
    picker.button.click();
    expect(onTap).toHaveBeenCalledTimes(1);
    opt('ja').click();
    expect(onTap).toHaveBeenCalledTimes(2);
    picker.button.click();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(onTap).toHaveBeenCalledTimes(3);
  });
  it('META3-R22 click opens a listbox with one option per language and marks the current one', () => {
    const { picker, list } = mount('vi');
    picker.button.click();
    expect(picker.button.getAttribute('aria-expanded')).toBe('true');
    expect(list().hidden).toBe(false);
    const items = list().querySelectorAll('[role="option"]');
    expect(items.length).toBe(3);
    expect([...items].map(i => i.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
    expect((items[2] as HTMLElement).lang).toBe('ja');
  });
  it('META3-R22 picking an option calls onChange once, closes and updates the button', () => {
    const { picker, onChange, opt } = mount();
    picker.button.click();
    opt('ja').click();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('ja');
    expect(picker.button.getAttribute('aria-expanded')).toBe('false');
    expect(picker.button.textContent).toContain('日本語');
  });
  it('META3-R22 picking the current option closes without onChange', () => {
    const { picker, onChange, opt } = mount();
    picker.button.click();
    opt('en').click();
    expect(onChange).not.toHaveBeenCalled();
    expect(picker.button.getAttribute('aria-expanded')).toBe('false');
  });
  it('META3-R22 Escape closes and returns focus to the button', () => {
    const { picker } = mount();
    picker.button.click();
    picker.button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(picker.button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(picker.button);
  });
  it('META3-R22 arrow keys move the active option and Enter picks it', () => {
    const { picker, onChange, opt } = mount();
    picker.button.click();
    const key = (k: string): void => { picker.button.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); };
    expect(picker.button.getAttribute('aria-activedescendant')).toBe(opt('en').id);
    key('ArrowDown');
    expect(picker.button.getAttribute('aria-activedescendant')).toBe(opt('vi').id);
    key('ArrowDown'); key('ArrowUp');
    expect(picker.button.getAttribute('aria-activedescendant')).toBe(opt('vi').id);
    key('Enter');
    expect(onChange).toHaveBeenCalledWith('vi');
    expect(picker.button.getAttribute('aria-expanded')).toBe('false');
  });
  it('META3-R22 a pointerdown outside closes the list', () => {
    const { picker } = mount();
    picker.button.click();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(picker.button.getAttribute('aria-expanded')).toBe('false');
  });
  it('META3-R22 dispose removes the document listeners', () => {
    const { picker, onChange } = mount();
    picker.button.click();
    picker.dispose();
    expect(() => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))).not.toThrow();
    expect(onChange).not.toHaveBeenCalled();
  });
  it('META3-R22 set() updates the shown value', () => {
    const { picker } = mount();
    picker.set('ja');
    expect(picker.button.textContent).toContain('日本語');
  });
});

describe('META3-R22 list placement', () => {
  const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
  it('META3-R22 offsets are relative to the containing block and open below', () => {
    expect(placeList(box(120, 150, 100, 36), box(20, 100, 360, 640), 200)).toEqual({ left: 100, width: 100, top: 86, bottom: null, up: false });
  });
  it('META3-R22 flips up using the block height, not the window', () => {
    const p = placeList(box(120, 600, 100, 36), box(20, 100, 360, 560), 200);
    expect(p).toEqual({ left: 100, width: 100, top: null, bottom: 560 - 500, up: true });
  });
  it('META3-R22 Home/End jump and Space picks once on keyup', () => {
    const { picker, onChange } = mount();
    picker.button.click();
    const k = (type: string, key: string): void => { picker.button.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true })); };
    k('keydown', 'End'); k('keydown', ' '); expect(onChange).not.toHaveBeenCalled();
    k('keyup', ' ');
    expect(onChange).toHaveBeenCalledTimes(1); expect(onChange).toHaveBeenCalledWith('ja');
  });
});

it('META3-R22 the probe origin of the containing block offsets the final left/top', () => {
  const { picker, list } = mount();
  const ul = picker.el.querySelector<HTMLElement>('[role="listbox"]')!;
  vi.spyOn(picker.button, 'getBoundingClientRect').mockReturnValue({ left: 150, top: 100, width: 120, height: 36, right: 270, bottom: 136, x: 150, y: 100, toJSON: () => ({}) });
  vi.spyOn(ul, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 40, width: 0, height: 0, right: 100, bottom: 40, x: 100, y: 40, toJSON: () => ({}) });
  picker.button.click();
  expect(list().style.left).toBe('50px');
  expect(list().style.top).toBe('96px');
  expect(list().style.width).toBe('120px');
});

describe('META3-R22 the list on a scaled stage (stageSync: transform scale)', () => {
  /** The stage starts at x 100 and is drawn 1.25 times as large; the button is 128 x 36 inside it. */
  function scaled(btnTop = 300) {
    const m = mount();
    const rect = (x: number, y: number, w: number, h: number) => (): DOMRect => new DOMRect(x, y, w, h);
    Object.defineProperty(m.picker.button, 'offsetWidth', { value: 128 });
    m.picker.button.getBoundingClientRect = rect(350, btnTop, 160, 45);
    Object.defineProperty(m.list(), 'offsetHeight', { value: 200 });
    m.list().getBoundingClientRect = rect(100, 0, 160, 250); // the probe at 0, 0: the origin of the stage
    return m;
  }
  it('META3-R22 stands under its button, as wide as it, in the units of the stage', () => {
    const { picker, list } = scaled();
    picker.button.click();
    expect([list().style.left, list().style.top, list().style.width]).toEqual(['200px', '276px', '128px']); // (350-100)/1.25, (300+45)/1.25
  });
  it('META3-R22 opens upwards when the drawn list has no room below', () => {
    const { picker, list } = scaled(window.innerHeight - 100);
    picker.button.click();
    expect(list().classList.contains('is-up')).toBe(true);
    expect(list().style.bottom).toBe('80px'); // 100 / 1.25
  });
  it('META3-R22 ends above the dock: a list that is too long gets shorter and scrolls', () => {
    const dock = document.createElement('nav');
    dock.dataset.qa = 'nav-dock';
    dock.getBoundingClientRect = () => new DOMRect(0, 500, 400, 100);
    document.body.append(dock);
    const { picker, list } = scaled();
    picker.button.click();
    expect(list().classList.contains('is-up')).toBe(true); // 124 below (500 - 345 = 155 drawn), 240 above
    expect(list().style.bottom).toBe(`${(window.innerHeight - 300) / 1.25}px`); // still measured from the stage, not from the dock
    picker.button.click();
    dock.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0); // no dock (the Pause sheet): down to the edge of the window
    picker.button.click();
    expect(list().classList.contains('is-up')).toBe(false);
    picker.button.click();
    dock.getBoundingClientRect = () => new DOMRect(0, 270, 400, 100);
    const low = scaled(100);
    low.picker.button.click();
    expect(low.list().classList.contains('is-up')).toBe(false);
    expect(low.list().style.maxHeight).toBe('88px'); // (270 - 145) / 1.25 = 100, less the gaps
  });
  it('META3-R22 showing the chosen language scrolls the list only, never the screen around it', () => {
    const { picker, list, opt } = scaled();
    const into = vi.fn();
    for (const id of ['en', 'vi', 'ja']) opt(id).scrollIntoView = into;
    Object.defineProperty(list(), 'clientHeight', { value: 100 });
    Object.defineProperty(opt('ja'), 'offsetTop', { value: 96 });
    Object.defineProperty(opt('ja'), 'offsetHeight', { value: 48 });
    picker.set('ja');
    picker.button.click();
    expect(into).not.toHaveBeenCalled();
    expect(list().scrollTop).toBe(44); // its end is in view: 96 + 48 - 100
  });
});
