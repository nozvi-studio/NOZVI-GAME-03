// MM-R54 the debug sheet of the marble screen: force the next shot, roll the odds, reset skins / pity. No Phaser.
import { fmtPercent } from '../game/flow/marbleView';
import { scrim, sheet } from '../game/dom/overlays/overlayParts';
import { el } from '../game/dom/screens/screenParts';
import { t } from '../game/i18n';
import type { OddsReport } from './odds';
import type { ShotDial, ShotForce } from './shots';
import { MARBLE_TEXT as text } from './strings';

export interface DebugSheetDeps {
  /** Owns the pending force, so it outlives the sheet. */
  dial: ShotDial;
  mysterySlots: number[];
  slotCount: number;
  rolls: number;
  roll(n: number): OddsReport | null;
  play(): void;
  close(): void;
  resetSkins(): void;
  clearPity(): void;
}

const sameForce = (a: ShotForce | null, b: ShotForce): boolean =>
  a !== null && a.kind === b.kind && (a.kind === 'slot' ? a.slot === (b as typeof a).slot : a.outcome === (b as typeof a).outcome);

const button = (qa: string, label: string, cls = 'd4-btn d4-btn--sky'): HTMLButtonElement => {
  const b = el('button', cls, { type: 'button', 'data-qa': qa });
  b.textContent = label;
  return b;
};
const heading = (label: string): HTMLElement => {
  const h = el('h3');
  h.textContent = label;
  return h;
};

// Force next shot: a toggle group, the active one is pressed; tapping it again clears.
function forceGroup(d: DebugSheetDeps): { row: HTMLElement; first: HTMLButtonElement | undefined } {
  const row = el('div', 'mm-debug-grid');
  const buttons: { b: HTMLButtonElement; f: ShotForce }[] = [];
  const paint = (): void => {
    for (const { b, f } of buttons) {
      const on = sameForce(d.dial.force, f);
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-active', on);
    }
  };
  const add = (qa: string, label: string, f: ShotForce): void => {
    const b = button(qa, label);
    buttons.push({ b, f });
    b.addEventListener('click', () => {
      d.play();
      d.dial.force = sameForce(d.dial.force, f) ? null : f;
      paint();
    });
    row.appendChild(b);
  };
  for (let i = 0; i < d.slotCount; i++) {
    if (!d.mysterySlots.includes(i)) add(`marble-debug-force-slot-${i}`, text.pocket(i + 1), { kind: 'slot', slot: i });
  }
  add('marble-debug-force-skin', text.skin, { kind: 'mystery', outcome: 'skin' });
  add('marble-debug-force-dup', text.duplicate, { kind: 'mystery', outcome: 'duplicate' });
  paint();
  return { row, first: buttons[0]?.b };
}

function showOdds(report: HTMLElement, r: OddsReport): void {
  report.replaceChildren();
  const line = (cells: readonly string[], qa?: string, cls?: string): void => {
    const row = el('div', 'mm-odds-row', qa ? { 'data-qa': qa } : undefined);
    for (const cell of cells) {
      const s = el('span', cls);
      s.textContent = cell;
      row.appendChild(s);
    }
    report.appendChild(row);
  };
  line(text.columns);
  for (const row of r.perSlot) {
    line([String(row.slot + 1), fmtPercent(row.expected), fmtPercent(row.observed)], `marble-debug-odds-row-${row.slot}`, 'd4-num');
  }
  const mystery = el('p', undefined, { 'data-qa': 'marble-debug-mystery' });
  mystery.textContent = text.mystery(r.mystery);
  const pity = el('p', undefined, { 'data-qa': 'marble-debug-pity' });
  pity.textContent = text.pity(r.pityFired);
  report.append(mystery, pity);
}

// MM-R54 builds the modal; the screen mounts it in its dialog slot and restores focus on close.
export function buildDebugSheet(d: DebugSheetDeps): { overlay: HTMLElement; first: HTMLElement } {
  const overlay = scrim('is-frost');
  overlay.classList.add('mm-debug');
  const card = sheet('marble-debug-sheet');
  card.classList.add('d4-mystic-sheet');
  card.setAttribute('aria-label', text.title);
  const title = el('h2');
  title.textContent = text.title;
  const force = forceGroup(d);

  // Real rolls on a copy of the state, nothing saved.
  const rollBtn = button('marble-debug-roll', text.roll(d.rolls));
  const report = el('div', 'mm-debug-report', { 'data-qa': 'marble-debug-report', role: 'status' });
  rollBtn.addEventListener('click', () => {
    d.play();
    const r = d.roll(d.rolls);
    if (r) showOdds(report, r);
  });

  const reset = button('marble-debug-reset-skins', text.resetSkins, 'd4-btn d4-btn--purple');
  reset.addEventListener('click', () => { d.play(); d.resetSkins(); });
  const clear = button('marble-debug-clear-pity', text.clearPity, 'd4-btn d4-btn--purple');
  clear.addEventListener('click', () => { d.play(); d.clearPity(); });
  const close = button('marble-debug-close', t('marble.odds.close'), 'd4-btn d4-btn--green');
  close.addEventListener('click', () => { d.play(); d.close(); });

  card.append(title, heading(text.forceNext), force.row, heading(text.roll(d.rolls)), rollBtn, report,
    heading(text.save), reset, clear, close);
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
  return { overlay, first: force.first ?? close };
}
