// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openReveal, type RevealCard } from '../../../src/game/dom/screens/marbleReveal';
import { t } from '../../../src/game/text';
import { FakeClock } from './fakeClock';

const WOBBLE = 600;
afterEach(() => document.body.replaceChildren());
function open(card: RevealCard, reduced = false) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const clock = new FakeClock();
  const onPop = vi.fn(), onEquip = vi.fn(), onClose = vi.fn();
  const h = openReveal({ host, card, reduced, clock, t, wobbleMs: WOBBLE, onPop, onEquip, onClose });
  const q = (qa: string) => host.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  return { host, clock, onPop, onEquip, onClose, h, q };
}
const skin: RevealCard = { kind: 'skin', skinId: 'ginger', rarity: 'common' };
const dup: RevealCard = { kind: 'duplicate', skinId: 'ginger', rarity: 'common', amount: 25 };

describe('MM-R40 reveal', () => {
  it('MM-R40 is a labelled modal dialog; the capsule wobbles, then pops once and shows the card', () => {
    const { q, clock, onPop } = open(skin);
    const dlg = q('marble-reveal');
    expect(dlg?.getAttribute('role')).toBe('dialog');
    expect(dlg?.getAttribute('aria-modal')).toBe('true');
    expect(dlg?.getAttribute('aria-label')).toBe(t('marble.reveal.title'));
    expect((q('marble-reveal-capsule') as HTMLImageElement).src).toMatch(/capsule-closed\.png$/);
    expect(q('marble-reveal-card')?.hidden).toBe(true);
    clock.advance(WOBBLE);
    expect((q('marble-reveal-capsule') as HTMLImageElement).src).toMatch(/capsule-open\.png$/);
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R40 the skin card shows name, rarity chip, Equip and Nice!', () => {
    const { q, clock } = open(skin);
    clock.advance(WOBBLE);
    expect(q('marble-reveal-name')?.textContent).toBe(t('skin.ginger.name'));
    expect(q('marble-reveal-rarity')?.textContent).toBe(t('rarity.common'));
    expect(q('marble-reveal-equip')).not.toBeNull();
    expect(q('marble-reveal-nice')).not.toBeNull();
  });
  it('MM-R40 Equip calls onEquip then closes; Nice! and Escape close', () => {
    const a = open(skin); a.clock.advance(WOBBLE); a.q('marble-reveal-equip')?.click();
    expect(a.onEquip).toHaveBeenCalledTimes(1); expect(a.onClose).toHaveBeenCalledTimes(1); expect(a.q('marble-reveal')).toBeNull();
    const b = open(skin); b.clock.advance(WOBBLE); b.q('marble-reveal-nice')?.click();
    expect(b.onEquip).not.toHaveBeenCalled(); expect(b.onClose).toHaveBeenCalledTimes(1);
    const c = open(skin); c.clock.advance(WOBBLE);
    c.q('marble-reveal')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(c.onClose).toHaveBeenCalledTimes(1);
  });
  it('MM-R40 Tab cycles between the two buttons', () => {
    const { q, clock } = open(skin); clock.advance(WOBBLE);
    const equip = q('marble-reveal-equip')!, nice = q('marble-reveal-nice')!;
    expect(document.activeElement).toBe(equip);
    q('marble-reveal')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(nice);
    q('marble-reveal')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(equip);
  });
  it('MM-R41 the duplicate card shows OWNED and the converted coins, only Nice!', () => {
    const { q, clock } = open(dup); clock.advance(WOBBLE);
    expect(q('marble-reveal-owned')?.textContent).toBe(t('marble.reveal.owned'));
    expect(q('marble-reveal-converted')?.textContent).toBe(t('marble.reveal.converted', { n: 25 }));
    expect(q('marble-reveal-equip')).toBeNull();
    expect(q('marble-reveal-card')?.classList.contains('is-owned')).toBe(true);
  });
  it('MM-R41 a duplicate with no showcase skin shows the all-owned line and no portrait', () => {
    const { q, clock } = open({ kind: 'duplicate', skinId: null, rarity: 'rare', amount: 100 }); clock.advance(WOBBLE);
    expect(q('marble-reveal-portrait')).toBeNull();
    expect(q('marble-reveal-name')?.textContent).toBe(t('marble.reveal.allOwned', { rarity: t('rarity.rare') }));
  });
  it('MM-R45 reduced: no wobble, the card is shown at once and onPop runs once', () => {
    const { q, onPop } = open(skin, true);
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(q('marble-reveal-capsule')?.classList.contains('is-wobble')).toBe(false);
    expect(onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R26 snapOpen shows the card without onPop; dispose leaves no timers', () => {
    const { q, clock, onPop, h } = open(skin);
    h.snapOpen();
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(onPop).not.toHaveBeenCalled();
    clock.advance(WOBBLE * 2);
    expect(onPop).not.toHaveBeenCalled();
    h.dispose();
    expect(clock.pending()).toBe(0);
    expect(q('marble-reveal')).toBeNull();
  });
  it('MM-R40 disposing before the pop leaves no timers, removes the DOM and never calls onClose or onPop', () => {
    const { q, clock, onPop, onClose, h } = open(skin);
    h.dispose();
    expect(clock.pending()).toBe(0);
    expect(q('marble-reveal')).toBeNull();
    clock.advance(WOBBLE * 2);
    expect(onPop).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
  it('MM-R40 Escape is ignored while the capsule is still wobbling', () => {
    const { q, clock, onClose, onPop } = open(skin);
    q('marble-reveal')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();
    expect(q('marble-reveal')).not.toBeNull();
    clock.advance(WOBBLE);
    expect(onPop).toHaveBeenCalledTimes(1);
  });
});
