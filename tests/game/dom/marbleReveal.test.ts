// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openReveal, type RevealCard } from '../../../src/game/dom/screens/marbleReveal';
import { t } from '../../../src/game/text';
import { FakeClock } from './fakeClock';

const WOBBLE = 600, SPLIT = 500, SPIN = 12000;
afterEach(() => document.body.replaceChildren());
function open(card: RevealCard, reduced = false) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const clock = new FakeClock();
  const onPop = vi.fn(), onEquip = vi.fn(), onClose = vi.fn();
  const h = openReveal({ host, card, reduced, clock, t, wobbleMs: WOBBLE, splitMs: SPLIT, haloSpinMs: SPIN, onPop, onEquip, onClose });
  const q = (qa: string) => host.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  return { host, clock, onPop, onEquip, onClose, h, q };
}
const skin: RevealCard = { kind: 'skin', skinId: 'ginger', rarity: 'common' };
const dup: RevealCard = { kind: 'duplicate', skinId: 'ginger', rarity: 'common', amount: 25 };

describe('MM-R40 reveal', () => {
  it('MM-R40 is a labelled modal dialog; the egg wobbles, then splits once and shows the card (MM-R52)', () => {
    const { q, clock, onPop } = open(skin);
    const dlg = q('marble-reveal');
    expect(dlg?.getAttribute('role')).toBe('dialog');
    expect(dlg?.getAttribute('aria-modal')).toBe('true');
    expect(dlg?.getAttribute('aria-label')).toBe(t('marble.reveal.title'));
    expect((q('marble-reveal-egg') as HTMLImageElement).src).toMatch(/egg-whole\.png$/);
    expect(q('marble-reveal-card')?.hidden).toBe(true);
    clock.advance(WOBBLE);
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
    expect(q('marble-reveal-egg')).toBeNull();
    expect(q('marble-reveal-halo')).not.toBeNull();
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
  it('MM-R52 the egg wobbles, swaps to the cracked frame for the last third, then splits into two halves that are removed after revealSplitMs', () => {
    const { q, clock, onPop } = open(skin);
    expect(q('marble-reveal-egg')?.classList.contains('is-wobble')).toBe(true);
    expect(q('marble-reveal-egg-top')).toBeNull();
    clock.advance(Math.floor(WOBBLE * 2 / 3));
    expect((q('marble-reveal-egg') as HTMLImageElement).src).toMatch(/egg-cracked\.png$/);
    expect(onPop).not.toHaveBeenCalled();
    clock.advance(WOBBLE - Math.floor(WOBBLE * 2 / 3));
    expect(onPop).toHaveBeenCalledTimes(1);
    expect(q('marble-reveal-egg')).toBeNull();
    expect((q('marble-reveal-egg-top') as HTMLImageElement).src).toMatch(/egg-top\.png$/);
    expect((q('marble-reveal-egg-bottom') as HTMLImageElement).src).toMatch(/egg-bottom\.png$/);
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    clock.advance(SPLIT);
    expect(q('marble-reveal-egg-top')).toBeNull();
    expect(q('marble-reveal-egg-bottom')).toBeNull();
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(clock.pending()).toBe(0);
  });
  it('MM-R52 the skin portrait sits on a halo that spins at haloSpinMs per turn', () => {
    const { q, clock } = open(skin); clock.advance(WOBBLE);
    const halo = q('marble-reveal-halo') as HTMLImageElement;
    expect(halo.src).toMatch(/halo\.png$/);
    expect(halo.style.getPropertyValue('--mm-halo-ms')).toBe(`${SPIN}ms`);
    expect(halo.nextElementSibling).toBe(q('marble-reveal-portrait'));
  });
  it('MM-R52 a duplicate with no showcase skin has no halo', () => {
    const { q, clock } = open({ kind: 'duplicate', skinId: null, rarity: 'rare', amount: 100 }); clock.advance(WOBBLE);
    expect(q('marble-reveal-halo')).toBeNull();
  });
  it('MM-R52 reduced: no egg, no halves, a static halo and the card at once', () => {
    const { q, clock } = open(skin, true);
    expect(q('marble-reveal-egg-top')).toBeNull();
    expect(q('marble-reveal-halo')).not.toBeNull();
    expect(clock.pending()).toBe(0);
  });
  it('MM-R52 snapOpen mid-split jumps to the final state and clears the timers; dispose mid-split leaves none', () => {
    const a = open(skin); a.clock.advance(WOBBLE); a.h.snapOpen();
    expect(a.q('marble-reveal-egg-top')).toBeNull();
    expect(a.clock.pending()).toBe(0);
    const b = open(skin); b.clock.advance(WOBBLE); b.h.dispose();
    expect(b.clock.pending()).toBe(0);
    expect(b.q('marble-reveal')).toBeNull();
  });
  it('MM-R52 the hero (halo + portrait) is outside the card, above it, hidden until the split', () => {
    const { q, clock } = open(skin);
    const hero = q('marble-reveal-halo')!.parentElement!;
    expect(hero.hidden).toBe(true);
    expect(q('marble-reveal-card')!.contains(hero)).toBe(false);
    clock.advance(WOBBLE);
    expect(hero.hidden).toBe(false);
    expect(hero.compareDocumentPosition(q('marble-reveal-card')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('MM-R52 the egg stage and the hero share one slot; the card exists from the start but is hidden and unfocusable until the split', () => {
    const { q, clock, host } = open(skin);
    const spot = host.querySelector('.mm-reveal-spot')!;
    const stage = host.querySelector('.mm-reveal-egg-stage')!;
    const hero = q('marble-reveal-halo')!.parentElement!;
    expect(stage.parentElement).toBe(spot);
    expect(hero.parentElement).toBe(spot);
    const card = q('marble-reveal-card')!;
    expect(host.contains(card)).toBe(true);
    expect(card.hidden).toBe(true);
    expect(card.contains(document.activeElement)).toBe(false);
    clock.advance(WOBBLE);
    expect(card.hidden).toBe(false);
    clock.advance(SPLIT);
    expect(stage.parentElement).toBe(spot); // the emptied stage stays in the slot: no reflow
    expect(host.querySelector('.mm-reveal-spot')).toBe(spot);
  });
  it('MM-R52 a duplicate without a showcase skin has the slot but no hero', () => {
    const { host, q, clock } = open({ kind: 'duplicate', skinId: null, rarity: 'common', amount: 25 });
    const spot = host.querySelector('.mm-reveal-spot')!;
    expect(spot.querySelector('.mm-reveal-egg-stage')).not.toBeNull();
    expect(q('marble-reveal-halo')).toBeNull();
    clock.advance(WOBBLE + SPLIT);
    expect(host.querySelector('.mm-reveal-spot')).toBe(spot);
  });
  it('MM-R52 the stylesheet keeps the hidden card and hero in layout but invisible', () => {
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    expect(css).toMatch(/\.mm-reveal-card\[hidden\]\s*\{[^}]*visibility:\s*hidden/);
    expect(css).toMatch(/\.mm-reveal-hero\[hidden\]\s*\{[^}]*visibility:\s*hidden/);
    expect(css).not.toMatch(/\.mm-reveal-egg-stage:empty/);
  });
  it('MM-R52 snapOpen on an already shown card does not move focus', () => {
    const { q, clock, h } = open(skin); clock.advance(WOBBLE);
    q('marble-reveal-nice')!.focus();
    h.snapOpen();
    expect(document.activeElement).toBe(q('marble-reveal-nice'));
  });
  it('MM-R52 dispose mid-crack leaves no timers and no onPop', () => {
    const { clock, h, onPop } = open(skin);
    clock.advance(Math.floor(WOBBLE * 2 / 3) + 1);
    h.dispose();
    expect(clock.pending()).toBe(0);
    clock.advance(WOBBLE * 2);
    expect(onPop).not.toHaveBeenCalled();
  });
  it('MM-R52 Escape closes after the split', () => {
    const { q, clock, onClose } = open(skin); clock.advance(WOBBLE + SPLIT);
    q('marble-reveal')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
