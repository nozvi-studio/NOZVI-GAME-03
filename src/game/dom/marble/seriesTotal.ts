// MM-R80..R91 the total of a series: a running number in the bar under the machine; a big series ends with the banner.
import { icon } from '../icons';
import { NAV_ICON_URL } from '../navIcons';
import { el } from '../screens/screenParts';
import type { SeriesTally } from './seriesModel';
import { createSeriesBanner, type SeriesBannerOpts } from './seriesBanner';

export interface SeriesTotal {
  /** The number in the running bar. */
  readonly el: HTMLElement;
  /** MM-R90 the banner covers the screen. */
  readonly bannerOpen: boolean;
  /** MM-R81 a marble or an egg is on screen: the running total counts what has landed. */
  update(tally: SeriesTally): void;
  /** MM-R82 / MM-R90 the series is over: the final line or the banner. */
  finish(tally: SeriesTally): void;
  /** MM-R84 the "no marbles" notice has the space: a finished total goes, a running one waits. */
  setAside(aside: boolean): void;
  /** Everything goes at once. */
  clear(): void;
  /** Safe to call twice. */
  dispose(): void;
}

export interface SeriesTotalOpts extends Omit<SeriesBannerOpts, 'onClosed'> {
  /** MM-R88 the number appeared or went. */
  onShown(on: boolean): void;
  /** MM-R90 the banner opened late or went: the dock follows it. */
  onBanner(): void;
}

function createLabel(fadeMs: number) {
  const root = el('div', 'mm-total', { 'data-qa': 'marble-total', 'aria-hidden': 'true' });
  root.style.setProperty('--mm-sum-fade-ms', `${fadeMs}ms`);
  const sum = el('span', 'mm-total-sum', { 'data-qa': 'marble-total-value' });
  sum.innerHTML = icon('coin', { size: 18 });
  const value = el('span', 'd4-num');
  sum.appendChild(value);
  // pictures instead of words, so nothing has to be translated
  const skins = el('span', 'mm-total-skins', { 'data-qa': 'marble-total-skins' });
  const number = el('span', 'd4-num');
  skins.append(el('img', 'mm-total-picture', { src: NAV_ICON_URL.skins, alt: '', draggable: 'false' }), number);
  root.append(sum, skins);
  root.hidden = true;
  return { root, sum, value, skins, number };
}

export function createSeriesTotal(o: SeriesTotalOpts): SeriesTotal {
  const { clock, cfg, reduced, t } = o;
  const label = createLabel(cfg.sumFadeMs);
  const { root } = label;
  const banner = createSeriesBanner({ ...o, onClosed: () => { clear(); o.onBanner(); } });
  let timer: number | null = null;
  let finished = false;
  let waiting: SeriesTally | null = null; // the final line that the notice holds back
  let aside = false;
  const tell = (): void => o.onShown(!root.hidden && !aside);
  const draw = (coins: number, skins: number): void => {
    label.sum.hidden = coins <= 0;
    label.value.textContent = coins > 0 ? t('marble.reveal.plus', { n: coins }) : '';
    label.skins.hidden = skins <= 0;
    label.number.textContent = `×${skins}`;
    root.hidden = false;
    tell();
  };
  function clear(): void {
    if (timer !== null) clock.clearTimeout(timer);
    timer = null;
    finished = false;
    waiting = null;
    banner.clear();
    root.hidden = true;
    root.classList.remove('is-out', 'is-final', 'is-bump-a', 'is-bump-b');
    tell();
  }
  // two animation names, so the bounce starts again without a layout read
  const bump = (): void => {
    const again = root.classList.contains('is-bump-a');
    root.classList.toggle('is-bump-a', !again);
    root.classList.toggle('is-bump-b', again);
  };
  const present = (s: SeriesTally): void => {
    if (s.count >= cfg.sumBigFromMarbles) { // MM-R90
      root.hidden = true;
      tell();
      banner.open(s);
      return;
    }
    draw(s.shown, s.skins);
    root.classList.add('is-final');
    // MM-R84 it stays for a moment after the last landing, then fades
    timer = clock.setTimeout(() => {
      root.classList.add('is-out');
      timer = clock.setTimeout(clear, cfg.sumFadeMs);
    }, cfg.sumStayMs);
  };
  return {
    el: root,
    get bannerOpen() { return banner.isOpen; },
    update: s => {
      if (finished || s.landed < cfg.sumFromMarbles || s.shown <= 0) return;
      draw(s.shown, 0);
      if (!reduced()) bump();
    },
    finish: s => {
      if (s.count < cfg.sumFromMarbles) return clear(); // MM-R80
      finished = true;
      // a copy: the series closes right after this
      if (aside) waiting = { count: s.count, landed: s.landed, shown: s.shown, skins: s.skins, eggs: s.eggs };
      else present(s);
    },
    setAside: on => {
      if (on === aside) return;
      aside = on;
      root.classList.toggle('is-aside', on);
      if (on && finished && !waiting) {
        const wasOpen = banner.isOpen;
        clear();
        if (wasOpen) o.onBanner();
      } else if (!on && waiting) {
        const late = waiting;
        waiting = null;
        present(late);
        if (banner.isOpen) o.onBanner();
      }
      tell();
    },
    clear,
    dispose: clear,
  };
}
