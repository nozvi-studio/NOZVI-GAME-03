// ONB-R17 two pages that show the double tap: one skill, two skills. No Phaser.
import { ctaButton, el } from '../screens/screenParts';
import type { Pages, PagesOpts } from './guideTypes';

type Page = 1 | 2;

// Stand in for {left} and {right}, so the sentence can be split whatever order a language puts them in.
const LEFT = '\u0001';
const RIGHT = '\u0002';
/** The button of page 2 stands where that of page 1 stood: the second tap of a quick double tap must not press it. */
const GUARD_MS = 400;

const picture = (cls: string, src: string): HTMLImageElement => el('img', cls, { src, alt: '', draggable: 'false' });

function skillIcon(side: 'l' | 'r', skill: string): HTMLElement {
  const icon = el('div', `d4-taps-icon d4-taps-${side}`);
  icon.append(picture('d4-taps-icon-img', `/skills/${skill}.webp`));
  return icon;
}

/** ONB-R17 the small moving picture: decoration only, all motion is in guidePages.css. */
function phone(page: Page): HTMLElement {
  const box = el('div', `d4-taps-phone ${page === 1 ? 'd4-taps-one' : 'd4-taps-two'}`, { 'aria-hidden': 'true' });
  box.append(el('div', 'd4-taps-half d4-taps-l'));
  if (page === 2) box.append(el('div', 'd4-taps-half d4-taps-r'));
  const board = el('div', 'd4-taps-board');
  board.append(picture('d4-taps-snake', '/skins/snake/thumb.webp'));
  box.append(board, el('div', 'd4-taps-line'), skillIcon('l', 'slowmo'));
  if (page === 2) box.append(skillIcon('r', 'tailSnip'));
  box.append(picture('d4-taps-hand', '/ui/swipe-hand.webp'));
  return box;
}

/** ONB-R17 the sentence with its two words in bold; text nodes only, a translation is never markup. */
function sentence(t: PagesOpts['t'], page: Page): HTMLElement {
  const p = el('p', 'd4-taps-text');
  const parts = t(page === 1 ? 'guide.oneText' : 'guide.twoText', { left: LEFT, right: RIGHT }).split(new RegExp(`(${LEFT}|${RIGHT})`));
  for (const part of parts) {
    if (part !== LEFT && part !== RIGHT) {
      p.append(part);
      continue;
    }
    const side = part === LEFT ? 'left' : 'right';
    const word = el('b', `d4-taps-${side}`);
    word.textContent = t(`guide.${side}Half`);
    p.append(word);
  }
  return p;
}

function dots(page: Page): HTMLElement {
  const row = el('div', 'd4-taps-dots', { 'aria-hidden': 'true' });
  row.append(el('i', page === 1 ? 'is-on' : ''), el('i', page === 2 ? 'is-on' : ''));
  return row;
}

/** ONB-R17 one dialog for both pages; the heading stays in place so that its change is announced. */
export function createDoubleTapPages(o: PagesOpts): Pages {
  const card = el('div', 'd4-taps-pages d4-mystic', {
    role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'd4-taps-title', 'data-qa': 'guide-pages',
  });
  const title = el('h2', 'd4-taps-title', { id: 'd4-taps-title', 'aria-live': 'polite' });
  card.append(title);
  let button: HTMLButtonElement;
  let done = false;
  let turnedAt = -Infinity;

  const press = (page: Page, e: Event): void => {
    const byPointer = (e as MouseEvent).detail > 0; // 0: a key
    if (done || (byPointer && e.timeStamp - turnedAt < GUARD_MS)) return;
    o.synth.play('uiTap');
    if (page === 1) {
      turnedAt = e.timeStamp;
      show(2);
      button.focus();
      return;
    }
    done = true;
    o.onDone();
  };

  const show = (page: Page): void => {
    while (title.nextSibling) title.nextSibling.remove();
    card.setAttribute('data-page', String(page));
    title.textContent = o.t(page === 1 ? 'guide.oneTitle' : 'guide.twoTitle');
    const next = page === 1;
    button = ctaButton(next ? 'guide-pages-next' : 'guide-pages-done', o.t(next ? 'guide.next' : 'guide.gotIt'), 'green', () => {});
    button.classList.add('d4-taps-btn');
    button.addEventListener('click', e => press(page, e));
    card.append(phone(page), sentence(o.t, page), button, dots(page));
  };

  show(1);
  return { el: card, focus: () => button.focus() };
}
