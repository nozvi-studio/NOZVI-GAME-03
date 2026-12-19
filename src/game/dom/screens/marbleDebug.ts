// MM-R54 debug-only sheet for the marble screen (built only with ?debug=1): force the next shot, roll the odds, reset skins / pity. No Phaser.
import type { OddsReport, ShotForce } from '../../../meta';
import type { Session } from '../../../session';
import { fmtPercent } from '../../flow/marbleView';
import { t } from '../../i18n';
import { scrim, sheet } from '../overlays/overlayParts';
import { el } from './screenParts';

export const DEBUG_ROLLS = 1000; // MM-R54 rolls per "Roll" press

/** The force the next shot will use; owned by the screen so it outlives the sheet. */
export interface ForceBox { force: ShotForce | null }

export interface DebugSheetDeps {
  session: Session; forceBox: ForceBox; mysterySlots: number[]; slotCount: number;
  play: () => void; close: () => void; refresh: () => void;
}

const sameForce = (a: ShotForce | null, b: ShotForce): boolean =>
  a !== null && a.kind === b.kind && (a.kind === 'slot' ? a.slot === (b as typeof a).slot : a.outcome === (b as typeof a).outcome);

// MM-R54 builds the modal; the caller mounts it, handles the open / close bookkeeping and restores focus.
export function buildDebugSheet(d: DebugSheetDeps): { overlay: HTMLElement; first: HTMLElement } {
  const overlay = scrim('is-frost');
  overlay.classList.add('mm-debug');
  const card = sheet('marble-debug-sheet');
  card.classList.add('d4-mystic-sheet');
  card.setAttribute('aria-label', t('marble.debug.title'));
  const heading = (text: string): HTMLElement => { const h = el('h3'); h.textContent = text; return h; };
  const button = (qa: string, label: string, cls = 'd4-btn d4-btn--sky'): HTMLButtonElement => {
    const b = el('button', cls, { type: 'button', 'data-qa': qa });
    b.textContent = label;
    return b;
  };
  const title = el('h2'); title.textContent = t('marble.debug.title');

  // Force next shot: a toggle group, the active one is pressed; tapping it again clears.
  const forceRow = el('div', 'mm-debug-grid');
  const forceBtns: { b: HTMLButtonElement; f: ShotForce }[] = [];
  const addForce = (qa: string, label: string, f: ShotForce): void => {
    const b = button(qa, label);
    forceBtns.push({ b, f });
    b.addEventListener('click', () => {
      d.play();
      d.forceBox.force = sameForce(d.forceBox.force, f) ? null : f;
      d.session.debugForceNext(d.forceBox.force);
      paint();
    });
    forceRow.appendChild(b);
  };
  for (let i = 0; i < d.slotCount; i++) {
    if (d.mysterySlots.includes(i)) continue;
    addForce(`marble-debug-force-slot-${i}`, t('marble.debug.pocket', { n: i + 1 }), { kind: 'slot', slot: i });
  }
  addForce('marble-debug-force-skin', t('marble.debug.skin'), { kind: 'mystery', outcome: 'skin' });
  addForce('marble-debug-force-dup', t('marble.debug.duplicate'), { kind: 'mystery', outcome: 'duplicate' });
  const paint = (): void => {
    for (const { b, f } of forceBtns) {
      const on = sameForce(d.forceBox.force, f);
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-active', on);
    }
  };
  paint();

  // Roll x1000: real rolls on a copy of the state, nothing saved.
  const rollBtn = button('marble-debug-roll', t('marble.debug.roll', { n: DEBUG_ROLLS }));
  const report = el('div', 'mm-debug-report', { 'data-qa': 'marble-debug-report', role: 'status' });
  rollBtn.addEventListener('click', () => {
    d.play();
    const r: OddsReport = d.session.debugOdds(DEBUG_ROLLS);
    report.replaceChildren();
    const head = el('div', 'mm-odds-row');
    for (const key of ['pocket', 'expected', 'observed']) { const s = el('span'); s.textContent = t(`marble.debug.column.${key}`); head.appendChild(s); }
    report.appendChild(head);
    for (const row of r.perSlot) {
      const line = el('div', 'mm-odds-row', { 'data-qa': `marble-debug-odds-row-${row.slot}` });
      for (const text of [String(row.slot + 1), fmtPercent(row.expected), fmtPercent(row.observed)]) {
        const s = el('span', 'd4-num'); s.textContent = text; line.appendChild(s);
      }
      report.appendChild(line);
    }
    const m = r.mystery;
    const mystery = el('p', undefined, { 'data-qa': 'marble-debug-mystery' });
    mystery.textContent = t('marble.debug.mystery', { skin: m.skin, duplicate: m.duplicate, common: m.common, rare: m.rare });
    const pity = el('p', undefined, { 'data-qa': 'marble-debug-pity' });
    pity.textContent = t('marble.debug.pity', { n: r.pityFired });
    report.append(mystery, pity);
  });

  const reset = button('marble-debug-reset-skins', t('marble.debug.resetSkins'), 'd4-btn d4-btn--purple');
  reset.addEventListener('click', () => { d.play(); d.session.debugResetSkins(); d.refresh(); });
  const clear = button('marble-debug-clear-pity', t('marble.debug.clearPity'), 'd4-btn d4-btn--purple');
  clear.addEventListener('click', () => { d.play(); d.session.debugClearPity(); d.refresh(); });
  const close = button('marble-debug-close', t('marble.odds.close'), 'd4-btn d4-btn--green');
  close.addEventListener('click', () => { d.play(); d.close(); });

  card.append(title, heading(t('marble.debug.forceNext')), forceRow, heading(t('marble.debug.roll', { n: DEBUG_ROLLS })), rollBtn, report, heading(t('marble.debug.save')), reset, clear, close);
  overlay.appendChild(card);
  overlay.addEventListener('click', e => { if (e.target === overlay) d.close(); });
  overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); d.close(); return; }
    if (e.key !== 'Tab') return;
    // Modal focus trap: cycle through the sheet's buttons.
    const items = [...card.querySelectorAll<HTMLElement>('button')];
    const at = items.indexOf(overlay.ownerDocument.activeElement as HTMLElement);
    const next = (at + (e.shiftKey ? -1 : 1) + items.length) % items.length;
    e.preventDefault();
    items[next]?.focus();
  });
  return { overlay, first: forceBtns[0]?.b ?? close };
}
