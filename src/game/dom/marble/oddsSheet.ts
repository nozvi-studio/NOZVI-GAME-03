// MM-R6 / ECO-R25 the odds sheet: the pockets, the guarantee, and what is in the mystery egg with its real odds. The list scrolls, the
// button stays in sight.
import { eggOddsRows, oddsSheetRows, type EggOddsRow, type OddsSheetRow } from '../../flow/marbleView';
import { eggArt } from '../../marble/marbleAssets';
import { scrim, sheet } from '../overlays/overlayParts';
import type { DialogRequest } from './dialogSlot';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import { coinArt, image, type MarbleModel } from './marbleDom';

type OddsBridge = Pick<UiBridge, 'session' | 'synth' | 't' | 'balance'>;
const PILE = 3; // MM-R7 the big coin pocket shows three

const textEl = (tag: 'span' | 'p' | 'h3', cls: string, text: string): HTMLElement => {
  const node = el(tag, cls);
  node.textContent = text;
  return node;
};

/** Picture, name and percent; a smaller line under the name. */
function oddsRow(qa: string, picture: HTMLElement, name: string, percent: string, line?: string): HTMLElement {
  const row = el('div', 'mm-odds-row', { 'data-qa': qa });
  const art = el('span', 'mm-odds-art', { 'aria-hidden': 'true' });
  art.appendChild(picture);
  row.append(art, textEl('span', 'mm-odds-name', name), textEl('span', 'mm-odds-percent d4-num', percent));
  if (line) {
    row.classList.add('has-line');
    row.appendChild(textEl('span', 'mm-odds-line', line));
  }
  return row;
}

function coinPicture(big: boolean): HTMLElement {
  if (!big) return coinArt();
  const pile = el('span', 'mm-odds-pile');
  pile.append(...Array.from({ length: PILE }, () => coinArt()));
  return pile;
}

function pocketRow(row: OddsSheetRow, m: MarbleModel, t: UiBridge['t']): HTMLElement {
  const qa = `marble-odds-row-${row.slot}`;
  if (row.kind !== 'coins') {
    return oddsRow(qa, image('eggMystery', ''), t('marble.odds.mystery'), row.percent, t('marble.odds.pity', { n: m.pityLimit }));
  }
  const big = row.amount === Math.max(...m.odds.map(o => o.amount));
  return oddsRow(qa, coinPicture(big), t('marble.odds.coins', { n: row.amount }), row.percent);
}

/** One bar cut by the odds of the colours; the rows under it say the same in numbers. */
function meter(rows: readonly EggOddsRow[]): HTMLElement {
  const bar = el('div', 'mm-odds-meter', { 'aria-hidden': 'true', 'data-qa': 'marble-odds-meter' });
  for (const { tier, share } of rows) {
    const part = el('i', `is-tier-${tier}`);
    part.style.flexGrow = String(share);
    bar.appendChild(part);
  }
  return bar;
}

/** ECO-R6 a full stock is said as well: then the egg pays coins. */
function givesText({ gives, full }: EggOddsRow, t: UiBridge['t']): string {
  const text = t(gives.key, gives.params);
  return full === null ? text : `${text}. ${t('marble.reveal.wildFull')}: ${t('marble.odds.coins', { n: full })}`;
}

function oddsList({ session, balance, t }: OddsBridge): HTMLElement {
  const m = session.marbleModel(), eggs = eggOddsRows(m, balance!.economy.shards);
  const list = el('div', 'mm-odds-list', {
    tabindex: '0', role: 'group', 'aria-label': t('marble.odds.title'), 'data-qa': 'marble-odds-list',
  });
  list.append(
    ...oddsSheetRows(m).map(row => pocketRow(row, m, t)),
    textEl('h3', 'mm-odds-inside', t('marble.odds.inside')), meter(eggs),
    ...eggs.map(row => oddsRow(
      `marble-odds-egg-${row.tier}`, image(eggArt(row.tier, 'whole'), ''), t(`marble.egg.${row.tier}`), row.percent, givesText(row, t),
    )),
  );
  return list;
}

export function buildOddsSheet(bridge: OddsBridge): DialogRequest['build'] {
  const { synth, t } = bridge;
  return closeDialog => {
    const overlay = scrim('is-frost');
    overlay.classList.add('mm-odds');
    const card = sheet('marble-odds-sheet'), list = oddsList(bridge);
    card.classList.add('d4-mystic-sheet');
    card.setAttribute('aria-label', t('marble.odds.title'));
    const title = el('h2');
    title.textContent = t('marble.odds.title');
    const close = el('button', 'd4-btn d4-btn--green', { type: 'button', 'data-qa': 'marble-odds-close' });
    close.textContent = t('marble.odds.close');
    close.addEventListener('click', () => {
      synth.play('uiTap');
      closeDialog();
    });
    card.append(title, list, close);
    overlay.appendChild(card);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeDialog(); });
    overlay.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeDialog();
      }
      if (e.key === 'Tab') { // the list is a stop, so the arrow keys can scroll it
        e.preventDefault();
        (document.activeElement === close ? list : close).focus();
      }
    });
    return { overlay, first: close };
  };
}
