// @vitest-environment happy-dom
import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDoubleTapPages } from '../../../../src/game/dom/onboarding/doubleTapPages';
import type { PagesOpts } from '../../../../src/game/dom/onboarding/guideTypes';
import { setLocale, t } from '../../../../src/game/i18n';

afterEach(() => { document.body.innerHTML = ''; setLocale('en'); });

function setup(tr: PagesOpts['t'] = t) {
  const play = vi.fn(), onDone = vi.fn();
  const pages = createDoubleTapPages({ t: tr, synth: { play }, onDone });
  document.body.appendChild(pages.el);
  const all = (sel: string) => [...pages.el.querySelectorAll<HTMLElement>(sel)];
  const q = (sel: string) => pages.el.querySelector<HTMLElement>(sel);
  const button = () => q('button')!;
  const text = () => q('.d4-taps-text')!;
  const words = () => all('.d4-taps-text b').map(b => [b.textContent, b.className]);
  const srcs = () => all('img').map(i => i.getAttribute('src')!);
  return { pages, play, onDone, all, q, button, text, words, srcs };
}

describe('ONB-R17 the two pages about the double tap', () => {
  it('ONB-R17 page 1 is a labelled modal card with one skill, one lit half and two dots', () => {
    const s = setup();
    const { el } = s.pages;
    expect(el.getAttribute('role')).toBe('dialog');
    expect(el.getAttribute('aria-modal')).toBe('true');
    expect(el.getAttribute('data-qa')).toBe('guide-pages');
    expect(el.getAttribute('data-page')).toBe('1');
    const title = s.q('h2')!;
    expect(el.getAttribute('aria-labelledby')).toBe(title.id);
    expect(title.getAttribute('aria-live')).toBe('polite');
    expect(title.textContent).toBe('You have 1 skill');
    expect(s.text().textContent).toBe('Double-tap the left half of the screen while you play');
    expect(s.words()).toEqual([['left half', 'd4-taps-left']]);
    expect(s.button().textContent).toBe('Next');
    expect(s.button().getAttribute('data-qa')).toBe('guide-pages-next');
    expect(s.q('.d4-taps-phone')!.getAttribute('aria-hidden')).toBe('true');
    expect(s.q('.d4-taps-phone')!.classList.contains('d4-taps-one')).toBe(true);
    expect(s.all('.d4-taps-half')).toHaveLength(1);
    expect(s.srcs()).toEqual(['/skins/snake/thumb.webp', '/skills/slowmo.webp', '/ui/swipe-hand.webp']);
    expect(s.all('.d4-taps-dots i').map(d => d.className)).toEqual(['is-on', '']);
  });

  it('ONB-R17 Next shows page 2 in the same card, with the second skill and half; focus moves to the new button', () => {
    const s = setup();
    const { el } = s.pages, title = s.q('h2'), first = s.button();
    s.pages.focus();
    expect(document.activeElement).toBe(first);
    first.click();
    expect(s.play).toHaveBeenCalledWith('uiTap');
    expect(s.onDone).not.toHaveBeenCalled();
    expect(s.pages.el).toBe(el);
    expect(el.isConnected).toBe(true);
    expect(el.getAttribute('data-page')).toBe('2');
    expect(s.q('h2')).toBe(title);
    expect(title!.textContent).toBe('You have 2 skills');
    expect(s.words()).toEqual([['left half', 'd4-taps-left'], ['right half', 'd4-taps-right']]);
    expect(s.all('button')).toHaveLength(1);
    expect(s.button().textContent).toBe('Got it');
    expect(s.button().getAttribute('data-qa')).toBe('guide-pages-done');
    expect(document.activeElement).toBe(s.button());
    expect(s.q('.d4-taps-phone')!.classList.contains('d4-taps-two')).toBe(true);
    expect(s.all('.d4-taps-half')).toHaveLength(2);
    expect(s.srcs()).toContain('/skills/tailSnip.webp');
    expect(s.all('.d4-taps-dots i').map(d => d.className)).toEqual(['', 'is-on']);
    s.pages.focus();
    expect(document.activeElement).toBe(s.button());
  });

  it('ONB-R17 Got it calls onDone once for two clicks, with one sound each page', () => {
    const s = setup();
    s.button().click();
    s.button().click();
    s.button().click();
    expect(s.onDone).toHaveBeenCalledTimes(1);
    expect(s.play.mock.calls).toEqual([['uiTap'], ['uiTap']]);
  });

  it('ONB-R17 the second tap of a double tap on Next does not close page 2', () => {
    const s = setup();
    s.button().click();
    const click = (at: number) => Object.defineProperty(new MouseEvent('click', { bubbles: true, detail: 1 }), 'timeStamp', { value: at });
    const from = performance.now();
    s.button().dispatchEvent(click(from + 200));
    expect(s.onDone).not.toHaveBeenCalled();
    s.button().dispatchEvent(click(from + 900));
    expect(s.onDone).toHaveBeenCalledTimes(1);
  });

  it('ONB-R17 Vietnamese: title, sentence and the two coloured words', () => {
    setLocale('vi');
    const s = setup();
    expect(s.q('h2')!.textContent).toBe('Có 1 kỹ năng');
    expect(s.text().textContent).toBe('Chạm đúp nửa trái màn hình khi đang chơi');
    expect(s.button().textContent).toBe('Tiếp');
    s.button().click();
    expect(s.text().textContent).toBe('Chạm đúp nửa trái hoặc nửa phải để dùng kỹ năng bên đó');
    expect(s.words()).toEqual([['nửa trái', 'd4-taps-left'], ['nửa phải', 'd4-taps-right']]);
  });

  const fake = (table: Record<string, string>): PagesOpts['t'] => (key, params) =>
    (table[key] ?? key).replace(/\{(\w+)\}/g, (m, name: string) => String(params?.[name] ?? m));

  it('ONB-R17 a language may name the right half first', () => {
    const s = setup(fake({ 'guide.twoText': '{right} or {left}.', 'guide.leftHalf': 'L', 'guide.rightHalf': 'R' }));
    s.button().click();
    expect(s.text().textContent).toBe('R or L.');
    expect(s.words()).toEqual([['R', 'd4-taps-right'], ['L', 'd4-taps-left']]);
  });

  it('ONB-R17 a translation is shown as text, never as markup', () => {
    const s = setup(() => '<img src=x>');
    expect(s.q('h2')!.textContent).toBe('<img src=x>');
    expect(s.text().textContent).toBe('<img src=x>');
    expect(s.button().textContent).toBe('<img src=x>');
    expect(s.srcs()).not.toContain('x');
  });

  it('ONB-R17 every picture of both pages exists in public/', () => {
    const s = setup();
    const seen = s.srcs();
    s.button().click();
    for (const src of [...seen, ...s.srcs()]) expect(existsSync(`public${src}`), src).toBe(true);
  });
});
