// MM-R6 / ECO-R25 the odds sheet: the five pockets, the colours of the egg and the guarantee.
import { SKIN_TIERS } from '../../../meta';
import { fmtPercent, oddsSheetRows } from '../../flow/marbleView';
import { scrim, sheet } from '../overlays/overlayParts';
import type { DialogRequest } from './dialogSlot';
import { el } from '../screens/screenParts';
import type { UiBridge } from '../uiBridge';
import type { MarbleModel } from './marbleDom';

function paragraph(text: string): HTMLParagraphElement {
  const p = el('p');
  p.textContent = text;
  return p;
}

function oddsCard(m: MarbleModel, t: UiBridge['t']): HTMLElement {
  const card = sheet('marble-odds-sheet');
  card.classList.add('d4-mystic-sheet');
  card.setAttribute('aria-label', t('marble.odds.title'));
  const title = el('h2');
  title.textContent = t('marble.odds.title');
  card.appendChild(title);
  for (const row of oddsSheetRows(m)) {
    const line = el('div', 'mm-odds-row', { 'data-qa': `marble-odds-row-${row.slot}` });
    const label = el('span');
    label.textContent = row.kind === 'coins' ? t('marble.odds.coins', { n: row.amount }) : t('marble.odds.mystery');
    const percent = el('span', 'd4-num');
    percent.textContent = row.percent;
    line.append(label, percent);
    card.appendChild(line);
  }
  return card;
}

export function buildOddsSheet(bridge: Pick<UiBridge, 'session' | 'synth' | 't'>): DialogRequest['build'] {
  const { session, synth, t } = bridge;
  return closeDialog => {
    const m = session.marbleModel();
    const overlay = scrim('is-frost');
    overlay.classList.add('mm-odds');
    const card = oddsCard(m, t);
    const colours = SKIN_TIERS.filter(tier => m.eggOdds[tier] > 0).map(tier => `${t(`rarity.${tier}`)} ${fmtPercent(m.eggOdds[tier])}`);
    const eggs = paragraph(`${t('marble.odds.mystery')}: ${colours.join(' · ')}`);
    eggs.dataset.qa = 'marble-odds-eggs';
    const pity = paragraph(t('marble.odds.pity', { n: m.pityLimit }));
    const close = el('button', 'd4-btn d4-btn--green', { type: 'button', 'data-qa': 'marble-odds-close' });
    close.textContent = t('marble.odds.close');
    close.addEventListener('click', () => {
      synth.play('uiTap');
      closeDialog();
    });
    card.append(eggs, pity, close);
    overlay.appendChild(card);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeDialog(); });
    overlay.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeDialog();
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        close.focus();
      }
    });
    return { overlay, first: close };
  };
}
