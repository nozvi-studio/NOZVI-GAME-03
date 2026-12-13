// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openReveal, type RevealCard } from '../../../src/game/dom/screens/marbleReveal';
import { t } from '../../../src/game/text';
import { FakeClock } from './fakeClock';

const SHAKE = 300, BOOM = 450, BOB = 1800, TWINKLE = 1400, TAPS = 3, SPLIT = 500, SPIN = 12000;
const PRE = 400, SIL = 300, LONG = 5000; // MM-R59 pre-BOOM, MM-R60 silhouette, and a time after which every VFX is gone
const FX = { tapShakePx: 3, boomShakePx: 10, chipsPerTap: 3, preBoomMs: PRE, flashMs: 220, shockwaveMs: 600, raysMs: 9000, particleCount: 24, particleLifeMs: 900, boomShakeMs: 420, silhouetteMs: SIL, nameSlamMs: 380, rareParticleBonus: 12 };
afterEach(() => document.body.replaceChildren());
function open(card: RevealCard, reduced = false) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const clock = new FakeClock();
  const onPop = vi.fn(), onEquip = vi.fn(), onClose = vi.fn(), onCue = vi.fn();
  const h = openReveal({ host, card, reduced, clock, t, splitMs: SPLIT, haloSpinMs: SPIN, eggTapShakeMs: SHAKE, boomMs: BOOM, eggIdleBobMs: BOB, haloTwinkleMs: TWINKLE, eggTaps: TAPS, fx: FX, onCue, onPop, onEquip, onClose });
  const q = (qa: string) => host.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const tap = () => q('marble-reveal-egg-btn')?.click();
  const tapOpen = () => { for (let i = 0; i < TAPS; i++) { tap(); clock.advance(SHAKE); } clock.advance(PRE + SIL); }; // MM-R55 three taps, each after its shake, then MM-R59 pre-BOOM + BOOM and MM-R60 silhouette: the card shows
  const fxNodes = () => host.querySelectorAll('[data-qa^="marble-fx"]');
  return { host, clock, onPop, onEquip, onClose, onCue, h, q, tap, tapOpen, fxNodes };
}
const skin: RevealCard = { kind: 'skin', skinId: 'ginger', rarity: 'common' };
const dup: RevealCard = { kind: 'duplicate', skinId: 'ginger', rarity: 'common', amount: 25 };
const esc = () => new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
const tabKey = () => new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });

describe('MM-R40 reveal', () => {
  it('MM-R40 is a labelled modal dialog; three taps open the egg, then the card shows once (MM-R55)', () => {
    const { q, onPop, tapOpen } = open(skin);
    const dlg = q('marble-reveal');
    expect(dlg?.getAttribute('role')).toBe('dialog');
    expect(dlg?.getAttribute('aria-modal')).toBe('true');
    expect(dlg?.getAttribute('aria-label')).toBe(t('marble.reveal.title'));
    expect((q('marble-reveal-egg') as HTMLImageElement).src).toMatch(/egg-whole\.png$/);
    expect(q('marble-reveal-card')?.hidden).toBe(true);
    tapOpen();
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R40 the skin card shows name, rarity chip, Equip and Nice!', () => {
    const { q, tapOpen } = open(skin);
    tapOpen();
    expect(q('marble-reveal-name')?.textContent).toBe(t('skin.ginger.name'));
    expect(q('marble-reveal-rarity')?.textContent).toBe(t('rarity.common'));
    expect(q('marble-reveal-equip')).not.toBeNull();
    expect(q('marble-reveal-nice')).not.toBeNull();
  });
  it('MM-R40 Equip calls onEquip then closes; Nice! and Escape close', () => {
    const a = open(skin); a.tapOpen(); a.q('marble-reveal-equip')?.click();
    expect(a.onEquip).toHaveBeenCalledTimes(1); expect(a.onClose).toHaveBeenCalledTimes(1); expect(a.q('marble-reveal')).toBeNull();
    const b = open(skin); b.tapOpen(); b.q('marble-reveal-nice')?.click();
    expect(b.onEquip).not.toHaveBeenCalled(); expect(b.onClose).toHaveBeenCalledTimes(1);
    const c = open(skin); c.tapOpen();
    c.q('marble-reveal')?.dispatchEvent(esc());
    expect(c.onClose).toHaveBeenCalledTimes(1);
  });
  it('MM-R40 Tab cycles between the two buttons once the card shows', () => {
    const { q, tapOpen } = open(skin); tapOpen();
    const equip = q('marble-reveal-equip')!, nice = q('marble-reveal-nice')!;
    expect(document.activeElement).toBe(equip);
    q('marble-reveal')?.dispatchEvent(tabKey());
    expect(document.activeElement).toBe(nice);
    q('marble-reveal')?.dispatchEvent(tabKey());
    expect(document.activeElement).toBe(equip);
  });
  it('MM-R41 the duplicate card shows OWNED and the converted coins, only Nice!', () => {
    const { q, tapOpen } = open(dup); tapOpen();
    expect(q('marble-reveal-owned')?.textContent).toBe(t('marble.reveal.owned'));
    expect(q('marble-reveal-converted')?.textContent).toBe(t('marble.reveal.converted', { n: 25 }));
    expect(q('marble-reveal-equip')).toBeNull();
    expect(q('marble-reveal-card')?.classList.contains('is-owned')).toBe(true);
  });
  it('MM-R41 a duplicate with no showcase skin shows the all-owned line and no portrait', () => {
    const { q, tapOpen } = open({ kind: 'duplicate', skinId: null, rarity: 'rare', amount: 100 }); tapOpen();
    expect(q('marble-reveal-portrait')).toBeNull();
    expect(q('marble-reveal-name')?.textContent).toBe(t('marble.reveal.allOwned', { rarity: t('rarity.rare') }));
  });
  it('MM-R45 reduced: no egg, no taps, the card is shown at once and onPop runs once', () => {
    const { q, onPop } = open(skin, true);
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(q('marble-reveal-egg')).toBeNull();
    expect(q('marble-reveal-egg-btn')).toBeNull();
    expect(q('marble-reveal-halo')).not.toBeNull();
    expect(onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R26 snapOpen shows the card without onPop; dispose leaves no timers', () => {
    const { q, clock, onPop, h, tap } = open(skin);
    tap(); h.snapOpen(); // mid-shake (an idle egg keeps waiting, MM-R55)
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(onPop).not.toHaveBeenCalled();
    clock.advance(SHAKE * 10);
    expect(onPop).not.toHaveBeenCalled();
    h.dispose();
    expect(clock.pending()).toBe(0);
    expect(q('marble-reveal')).toBeNull();
  });
  it('MM-R40 disposing before any tap leaves no timers, removes the DOM and never calls onClose or onPop', () => {
    const { q, clock, onPop, onClose, h } = open(skin);
    h.dispose();
    expect(clock.pending()).toBe(0);
    expect(q('marble-reveal')).toBeNull();
    clock.advance(SHAKE * 10);
    expect(onPop).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
  it('MM-R40 Escape is ignored while the egg is still closed', () => {
    const { q, onClose, tap } = open(skin);
    q('marble-reveal')?.dispatchEvent(esc());
    tap();
    q('marble-reveal')?.dispatchEvent(esc());
    expect(onClose).not.toHaveBeenCalled();
    expect(q('marble-reveal')).not.toBeNull();
  });
  it('MM-R52 the BOOM splits the egg into two halves that are removed after revealSplitMs; the card shows after the silhouette (MM-R60)', () => {
    const { q, clock, onPop, tap } = open(skin);
    expect(q('marble-reveal-egg-top')).toBeNull();
    tap(); clock.advance(SHAKE); tap(); clock.advance(SHAKE); tap();
    clock.advance(SHAKE); // the third shake ends: the pre-BOOM starts (MM-R59)
    expect(q('marble-reveal-egg-top')).toBeNull();
    clock.advance(PRE); // BOOM
    expect(onPop).not.toHaveBeenCalled(); // the silhouette still plays
    expect(q('marble-reveal-egg')).toBeNull();
    expect((q('marble-reveal-egg-top') as HTMLImageElement).src).toMatch(/egg-top\.png$/);
    expect((q('marble-reveal-egg-bottom') as HTMLImageElement).src).toMatch(/egg-bottom\.png$/);
    expect(q('marble-reveal-card')?.hidden).toBe(true);
    clock.advance(SIL);
    expect(onPop).toHaveBeenCalledTimes(1);
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    clock.advance(SPLIT);
    expect(q('marble-reveal-egg-top')).toBeNull();
    expect(q('marble-reveal-egg-bottom')).toBeNull();
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    clock.advance(LONG);
    expect(clock.pending()).toBe(0);
  });
  it('MM-R52 the skin portrait sits on a halo that spins at haloSpinMs per turn', () => {
    const { q, tapOpen } = open(skin); tapOpen();
    const halo = q('marble-reveal-halo') as HTMLImageElement;
    expect(halo.src).toMatch(/halo\.png$/);
    expect(halo.style.getPropertyValue('--mm-halo-ms')).toBe(`${SPIN}ms`);
    expect(halo.nextElementSibling).toBe(q('marble-reveal-portrait'));
  });
  it('MM-R52 a duplicate with no showcase skin has no halo', () => {
    const { q, tapOpen } = open({ kind: 'duplicate', skinId: null, rarity: 'rare', amount: 100 }); tapOpen();
    expect(q('marble-reveal-halo')).toBeNull();
  });
  it('MM-R52 reduced: no egg, no halves, a static halo and the card at once', () => {
    const { q, clock } = open(skin, true);
    expect(q('marble-reveal-egg-top')).toBeNull();
    expect(q('marble-reveal-halo')).not.toBeNull();
    expect(clock.pending()).toBe(0);
  });
  it('MM-R52 snapOpen mid-split jumps to the final state and clears the timers; dispose mid-split leaves none', () => {
    const a = open(skin); a.tapOpen(); a.h.snapOpen();
    expect(a.q('marble-reveal-egg-top')).toBeNull();
    expect(a.clock.pending()).toBe(0);
    expect(a.host.querySelectorAll('[data-qa="marble-fx-particle"], [data-qa="marble-fx-flash"], [data-qa="marble-fx-shockwave"]')).toHaveLength(0);
    const b = open(skin); b.tapOpen(); b.h.dispose();
    expect(b.clock.pending()).toBe(0);
    expect(b.q('marble-reveal')).toBeNull();
  });
  it('MM-R52 the hero (halo + portrait) is outside the card, above it, hidden until the BOOM', () => {
    const { q, tapOpen } = open(skin);
    const hero = q('marble-reveal-halo')!.parentElement!;
    expect(hero.hidden).toBe(true);
    expect(q('marble-reveal-card')!.contains(hero)).toBe(false);
    tapOpen();
    expect(hero.hidden).toBe(false);
    expect(hero.compareDocumentPosition(q('marble-reveal-card')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it('MM-R52 the egg stage and the hero share one slot; the card exists from the start but is hidden and unfocusable until the BOOM', () => {
    const { q, clock, host, tapOpen } = open(skin);
    const spot = host.querySelector('.mm-reveal-spot')!;
    const stage = host.querySelector('.mm-reveal-egg-stage')!;
    const hero = q('marble-reveal-halo')!.parentElement!;
    expect(stage.parentElement).toBe(spot);
    expect(hero.parentElement).toBe(spot);
    const card = q('marble-reveal-card')!;
    expect(host.contains(card)).toBe(true);
    expect(card.hidden).toBe(true);
    expect(card.contains(document.activeElement)).toBe(false);
    tapOpen();
    expect(card.hidden).toBe(false);
    clock.advance(SPLIT);
    expect(stage.parentElement).toBe(spot); // the emptied stage stays in the slot: no reflow
    expect(host.querySelector('.mm-reveal-spot')).toBe(spot);
  });
  it('MM-R52 a duplicate without a showcase skin has the slot but no hero', () => {
    const { host, q, clock, tapOpen } = open({ kind: 'duplicate', skinId: null, rarity: 'common', amount: 25 });
    const spot = host.querySelector('.mm-reveal-spot')!;
    expect(spot.querySelector('.mm-reveal-egg-stage')).not.toBeNull();
    expect(q('marble-reveal-halo')).toBeNull();
    tapOpen(); clock.advance(SPLIT);
    expect(host.querySelector('.mm-reveal-spot')).toBe(spot);
  });
  it('MM-R52 the stylesheet keeps the hidden card and hero in layout but invisible', () => {
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    expect(css).toMatch(/\.mm-reveal-card\[hidden\]\s*\{[^}]*visibility:\s*hidden/);
    expect(css).toMatch(/\.mm-reveal-hero\[hidden\]\s*\{[^}]*visibility:\s*hidden/);
    expect(css).not.toMatch(/\.mm-reveal-egg-stage:empty/);
  });
  it('MM-R52 snapOpen on an already shown card does not move focus', () => {
    const { q, tapOpen, h } = open(skin); tapOpen();
    q('marble-reveal-nice')!.focus();
    h.snapOpen();
    expect(document.activeElement).toBe(q('marble-reveal-nice'));
  });
  it('MM-R52 Escape closes after the BOOM', () => {
    const { q, clock, tapOpen, onClose } = open(skin); tapOpen(); clock.advance(SPLIT);
    q('marble-reveal')?.dispatchEvent(esc());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('MM-R55 tap-to-open egg', () => {
  const src = (q: (s: string) => HTMLElement | null) => (q('marble-reveal-egg') as HTMLImageElement).src;
  it('MM-R55 waits for taps: no auto open after any time, the egg idles with the hint and is focused', () => {
    const { q, clock, onPop } = open(skin);
    clock.advance(60000);
    expect(onPop).not.toHaveBeenCalled();
    expect(q('marble-reveal-card')?.hidden).toBe(true);
    const btn = q('marble-reveal-egg-btn')!;
    expect(btn.tagName).toBe('BUTTON');
    expect(btn.getAttribute('aria-label')).toBe(t('marble.reveal.tapHint'));
    expect(document.activeElement).toBe(btn);
    expect(q('marble-reveal-hint')?.textContent).toBe(t('marble.reveal.tapHint'));
    expect(btn.classList.contains('is-idle')).toBe(true);
    expect(btn.style.getPropertyValue('--mm-bob-ms')).toBe(`${BOB}ms`);
    expect(clock.pending()).toBe(0);
  });
  it('MM-R55 each tap shakes and swaps to the next crack frame; the third booms into the card', () => {
    const { q, clock, tap, onPop } = open(skin);
    tap();
    expect(src(q)).toMatch(/egg-crack1\.png$/);
    expect(q('marble-reveal-egg')?.classList.contains('is-shake')).toBe(true);
    expect(q('marble-reveal-egg-btn')?.classList.contains('is-idle')).toBe(false);
    clock.advance(SHAKE);
    expect(q('marble-reveal-card')?.hidden).toBe(true);
    tap(); expect(src(q)).toMatch(/egg-crack2\.png$/);
    clock.advance(SHAKE);
    tap(); expect(src(q)).toMatch(/egg-crack3\.png$/);
    expect(q('marble-reveal-boom')).toBeNull();
    clock.advance(SHAKE + PRE);
    expect((q('marble-reveal-boom') as HTMLImageElement).src).toMatch(/boom\.png$/);
    expect(q('marble-reveal-hint')).toBeNull();
    expect(q('marble-reveal-card')?.hidden).toBe(true);
    clock.advance(SIL);
    expect(onPop).toHaveBeenCalledTimes(1);
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    clock.advance(BOOM);
    expect(q('marble-reveal-boom')).toBeNull(); // the flash is removed after boomMs
  });
  it('MM-R55 taps during a shake are queued and play one after another, extra taps are dropped', () => {
    const { q, clock, tap, onPop } = open(skin);
    for (let i = 0; i < 8; i++) tap(); // a frantic tapper
    expect(src(q)).toMatch(/egg-crack1\.png$/);
    clock.advance(SHAKE); expect(src(q)).toMatch(/egg-crack2\.png$/);
    clock.advance(SHAKE); expect(src(q)).toMatch(/egg-crack3\.png$/);
    expect(onPop).not.toHaveBeenCalled();
    clock.advance(SHAKE + PRE + SIL);
    expect(onPop).toHaveBeenCalledTimes(1);
    tap(); clock.advance(SHAKE * 5);
    expect(onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R55 keyboard taps work: the egg is a focusable button and Enter / Space activate it as a click', () => {
    const { q, clock, tap } = open(skin);
    const btn = q('marble-reveal-egg-btn') as HTMLButtonElement;
    expect(btn.type).toBe('button');
    btn.focus();
    expect(document.activeElement).toBe(btn);
    tap(); // browsers turn Enter / Space on a focused button into this click
    clock.advance(SHAKE);
    tap();
    expect(src(q)).toMatch(/egg-crack2\.png$/);
  });
  it('MM-R55 Tab stays on the egg button before the BOOM, then cycles the card buttons', () => {
    const { q, tapOpen } = open(skin);
    const dlg = q('marble-reveal')!;
    const e = tabKey(); dlg.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(q('marble-reveal-egg-btn'));
    tapOpen();
    expect(document.activeElement).toBe(q('marble-reveal-equip'));
  });
  it('MM-R55 onPop (fanfare) fires once at the colour burst (MM-R60), not at the first taps', () => {
    const { onPop, tap, clock } = open(skin);
    tap(); clock.advance(SHAKE); tap(); clock.advance(SHAKE);
    expect(onPop).not.toHaveBeenCalled();
    tap(); clock.advance(SHAKE + PRE);
    expect(onPop).not.toHaveBeenCalled(); // the silhouette
    clock.advance(SIL);
    expect(onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R55 snapOpen while the egg waits for taps keeps waiting; the taps and BOOM still work after', () => {
    const a = open(skin); a.h.snapOpen();
    expect(a.q('marble-reveal-card')?.hidden).toBe(true);
    expect(a.q('marble-reveal-egg-btn')).not.toBeNull();
    expect(a.onPop).not.toHaveBeenCalled();
    a.tapOpen();
    expect(a.q('marble-reveal-card')?.hidden).toBe(false);
    expect(a.onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R55 snapOpen mid-shake jumps to the final state with no cues and no fanfare', () => {
    const b = open(skin); b.tap(); b.h.snapOpen();
    expect(b.q('marble-reveal-card')?.hidden).toBe(false);
    expect(b.clock.pending()).toBe(0);
    b.clock.advance(SHAKE * 5);
    expect(b.onPop).not.toHaveBeenCalled();
  });
  it('MM-R55 dispose mid-shake and mid-boom leaves no timers and no onPop after', () => {
    const a = open(skin); a.tap(); a.h.dispose();
    expect(a.clock.pending()).toBe(0);
    a.clock.advance(SHAKE * 5);
    expect(a.onPop).not.toHaveBeenCalled();
    expect(a.q('marble-reveal')).toBeNull();
    const b = open(skin); b.tapOpen(); b.clock.advance(BOOM / 2); b.h.dispose();
    expect(b.clock.pending()).toBe(0);
    expect(b.fxNodes()).toHaveLength(0);
  });
  it('MM-R55 reduced motion: no hint, no egg button, nothing to wait for', () => {
    const { q, clock } = open(skin, true);
    expect(q('marble-reveal-hint')).toBeNull();
    expect(q('marble-reveal-egg-btn')).toBeNull();
    expect(q('marble-reveal-boom')).toBeNull();
    expect(clock.pending()).toBe(0);
  });
  it('MM-R55 the stylesheet shakes, bobs and booms with transform / opacity animations driven by the config variables', () => {
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    expect(css).toMatch(/\.mm-reveal-egg\.is-shake\s*\{[^}]*mm-egg-shake/);
    expect(css).toMatch(/\.mm-reveal-egg-btn\.is-idle\s*\{[^}]*mm-egg-bob/);
    expect(css).toMatch(/\.mm-reveal-boom\s*\{[^}]*mm-boom/);
    expect(css).toMatch(/\.mm-reveal-egg-btn\s*\{[^}]*background:\s*none/);
  });
});

describe('MM-R56 twinkling halo', () => {
  const reveal = (): string => { const css = readFileSync('src/game/dom/styles/marble.css', 'utf8'); return css.slice(css.indexOf('.mm-reveal-egg-stage')); };
  it('MM-R55 the hint is light with a dark outline (readable on the dark scrim), aria-hidden, pulse >= .55', () => {
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    const rule = /\.mm-reveal-hint\s*\{[^}]*\}/.exec(css)![0];
    expect(rule).not.toMatch(/--d4-ink/);
    expect(rule).toMatch(/color:\s*#fff/);
    expect(rule).toMatch(/text-shadow|text-stroke/);
    expect(css).toMatch(/@keyframes mm-hint-pulse\s*\{[^}]*opacity:\s*\.55/);
    expect(open(skin).q('marble-reveal-hint')?.getAttribute('aria-hidden')).toBe('true');
  });
  it('MM-R56 twinkles sit on a hero-relative ring above the portrait and halo', () => {
    const css = reveal();
    expect(css).toMatch(/\.mm-reveal-twinkle\s*\{[^}]*translateY\(calc\(var\(--mm-twinkle-r,\s*2\.8\)\s*\*\s*-100%\)\)/);
    expect(css).toMatch(/\.mm-reveal-twinkle\s*\{[^}]*z-index:\s*1/);
    expect(css).toMatch(/@keyframes mm-twinkle\s*\{[^}]*--mm-twinkle-r/);
  });
  it('MM-R56 no @keyframes in the reveal block animates filter (transform / opacity only)', () => {
    const css = reveal();
    const frames = css.match(/@keyframes [\w-]+\s*\{(?:[^{}]*\{[^{}]*\})+[^{}]*\}/g) ?? [];
    expect(frames.length).toBeGreaterThan(5);
    for (const f of frames) expect(f, f).not.toMatch(/filter\s*:/);
  });
  it('MM-R56 the halo spins and twinkles, with twinkle sprites at fixed angles on it', () => {
    const { q, tapOpen } = open(skin); tapOpen();
    const halo = q('marble-reveal-halo') as HTMLImageElement;
    expect(halo.classList.contains('is-spin')).toBe(true);
    const hero = halo.parentElement!;
    expect(hero.classList.contains('is-twinkle')).toBe(true); // the .mm-reveal-hero.is-twinkle::before rule reads the variable here
    expect(hero.style.getPropertyValue('--mm-twinkle-ms')).toBe(`${TWINKLE}ms`);
    expect(halo.classList.contains('is-twinkle')).toBe(false);
    const stars = Array.from(halo.parentElement!.querySelectorAll<HTMLImageElement>('.mm-reveal-twinkle'));
    expect(stars.length).toBeGreaterThanOrEqual(2);
    expect(stars.length).toBeLessThanOrEqual(4);
    expect(stars.some(s => /twinkle-1\.png$/.test(s.src))).toBe(true);
    expect(stars.some(s => /twinkle-2\.png$/.test(s.src))).toBe(true);
    expect(new Set(stars.map(s => s.style.getPropertyValue('--mm-twinkle-angle'))).size).toBe(stars.length);
    expect(stars.every(s => s.style.getPropertyValue('--mm-twinkle-ms') === `${TWINKLE}ms`)).toBe(true);
    expect(halo.nextElementSibling).toBe(q('marble-reveal-portrait'));
  });
  it('MM-R56 reduced motion: a static halo with no spin / twinkle classes and no twinkle sprites', () => {
    const { q, host } = open(skin, true);
    const halo = q('marble-reveal-halo')!;
    expect(halo.classList.contains('is-spin')).toBe(false);
    expect(halo.classList.contains('is-twinkle')).toBe(false);
    expect(host.querySelector('.mm-reveal-twinkle')).toBeNull();
  });
  it('MM-R56 the halo is 1.3x the slot, behind the skin, and the card stays in front', () => {
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    expect(css).toMatch(/\.mm-reveal-halo\s*\{[^}]*width:\s*130%/);
    expect(css).toMatch(/\.mm-reveal-halo\s*\{[^}]*z-index:\s*-1/);
    expect(css).toMatch(/\.mm-reveal-card\s*\{[^}]*z-index:\s*1/);
    expect(css).toMatch(/@keyframes mm-halo-twinkle/);
    expect(css).toMatch(/@keyframes mm-twinkle/);
  });
  it('MM-R56 the hidden twinkle sprites do not show before the BOOM (the hero is hidden)', () => {
    const { q, host } = open(skin);
    expect(q('marble-reveal-halo')!.parentElement!.hidden).toBe(true);
    expect(host.querySelectorAll('.mm-reveal-twinkle').length).toBeGreaterThan(0);
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    expect(css).toMatch(/\.mm-reveal-hero\[hidden\]\s*\{[^}]*visibility:\s*hidden/);
  });
});

describe('MM-R58..R61 egg wow', () => {
  const rare: RevealCard = { kind: 'skin', skinId: 'ginger', rarity: 'rare' };
  const dupRare: RevealCard = { kind: 'duplicate', skinId: 'ginger', rarity: 'rare', amount: 100 };
  const count = (host: HTMLElement, qa: string) => host.querySelectorAll(`[data-qa="${qa}"]`).length;
  it('MM-R58 each tap plays its rising cue, shakes the layer, throws chips and dims the backdrop a step', () => {
    const { host, clock, onCue, tap } = open(skin);
    tap();
    expect(onCue).toHaveBeenLastCalledWith('eggTap1');
    expect(count(host, 'marble-fx-particle')).toBe(FX.chipsPerTap);
    expect(host.querySelector<HTMLElement>('[data-qa="marble-fx-dim"]')?.dataset.step).toBe('1');
    expect(host.querySelector('.mm-reveal')?.classList.contains('is-fx-shake')).toBe(true);
    clock.advance(SHAKE); tap();
    expect(onCue).toHaveBeenLastCalledWith('eggTap2');
    clock.advance(SHAKE); tap();
    expect(onCue).toHaveBeenLastCalledWith('eggTap3');
    expect(host.querySelector<HTMLElement>('[data-qa="marble-fx-dim"]')?.dataset.step).toBe('3');
    expect(onCue).toHaveBeenCalledTimes(3);
  });
  it('MM-R58 the egg squashes per tap: the shake restarts with the tap index as a CSS variable', () => {
    const { q, clock, tap } = open(skin);
    tap(); expect(q('marble-reveal-egg')?.style.getPropertyValue('--mm-tap-i')).toBe('1');
    clock.advance(SHAKE); tap(); expect(q('marble-reveal-egg')?.style.getPropertyValue('--mm-tap-i')).toBe('2');
  });
  it('MM-R59 after tap 3 the egg glows white-hot for preBoomMs and ignores taps, then BOOMs with the boom cue', () => {
    const { q, host, clock, onCue, tap, onPop } = open(skin);
    for (let i = 0; i < TAPS; i++) { tap(); clock.advance(SHAKE); }
    expect(q('marble-reveal-egg-btn')?.classList.contains('is-hot')).toBe(true);
    expect(host.querySelector<HTMLElement>('.mm-reveal')?.style.getPropertyValue('--mm-shake-px')).toBe(`${FX.boomShakePx}px`);
    expect(onCue).not.toHaveBeenCalledWith('eggBoom');
    tap(); // ignored
    clock.advance(PRE - 1);
    expect(count(host, 'marble-fx-flash')).toBe(0);
    expect(q('marble-reveal-egg-btn')?.classList.contains('is-hot')).toBe(true);
    clock.advance(1);
    expect(onCue).toHaveBeenLastCalledWith('eggBoom');
    expect(count(host, 'marble-fx-flash')).toBe(1);
    expect(onPop).not.toHaveBeenCalled();
  });
  it('MM-R59 BOOM creates flash, shockwave, a rarity-coloured ray fan and the particle burst, and removes them after their life', () => {
    const c = open(skin);
    for (let i = 0; i < TAPS; i++) { c.tap(); c.clock.advance(SHAKE); }
    c.clock.advance(PRE); // BOOM
    expect(count(c.host, 'marble-fx-flash')).toBe(1);
    expect(count(c.host, 'marble-fx-shockwave')).toBe(1);
    expect(c.host.querySelector('[data-qa="marble-fx-rays"]')?.classList.contains('is-common')).toBe(true);
    expect(count(c.host, 'marble-fx-particle')).toBeGreaterThanOrEqual(FX.particleCount - FX.chipsPerTap * TAPS);
    c.clock.advance(SIL + LONG);
    expect(count(c.host, 'marble-fx-flash') + count(c.host, 'marble-fx-shockwave') + count(c.host, 'marble-fx-particle')).toBe(0);
    expect(count(c.host, 'marble-fx-rays')).toBe(1); // halo + rays keep turning
    expect(c.clock.pending()).toBe(0);
    const r = open(rare); r.tapOpen();
    expect(r.host.querySelector('[data-qa="marble-fx-rays"]')?.classList.contains('is-rare')).toBe(true);
  });
  it('MM-R60 the skin is a dark silhouette for silhouetteMs, then bursts into colour with the name slam; onPop fires exactly once there', () => {
    const { q, host, clock, onPop } = open(skin);
    for (let i = 0; i < TAPS; i++) { q('marble-reveal-egg-btn')?.click(); clock.advance(SHAKE); }
    clock.advance(PRE); // BOOM
    const hero = q('marble-reveal-halo')!.parentElement!;
    expect(hero.hidden).toBe(false);
    expect(hero.classList.contains('is-silhouette')).toBe(true);
    expect(q('marble-reveal-card')?.hidden).toBe(true);
    expect(onPop).not.toHaveBeenCalled();
    clock.advance(SIL - 1);
    expect(hero.classList.contains('is-silhouette')).toBe(true);
    clock.advance(1);
    expect(hero.classList.contains('is-silhouette')).toBe(false);
    expect(hero.classList.contains('is-burst')).toBe(true);
    expect(q('marble-reveal-name')?.classList.contains('is-slam')).toBe(true);
    expect(q('marble-reveal-name')?.style.getPropertyValue('--mm-slam-ms')).toBe(`${FX.nameSlamMs}ms`);
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    clock.advance(LONG);
    expect(onPop).toHaveBeenCalledTimes(1);
    expect(host.querySelector('.is-silhouette')).toBeNull();
  });
  it('MM-R60 the RARE ribbon and extra particles appear only for a rare skin; a duplicate uses its rolled rarity then OWNED', () => {
    const c = open(skin); c.tapOpen();
    expect(count(c.host, 'marble-fx-ribbon')).toBe(0);
    const r = open(rare); r.tapOpen();
    expect(count(r.host, 'marble-fx-ribbon')).toBe(1);
    expect(count(r.host, 'marble-fx-particle')).toBeGreaterThan(count(c.host, 'marble-fx-particle'));
    const d = open(dupRare); d.tapOpen();
    expect(count(d.host, 'marble-fx-ribbon')).toBe(1);
    expect(d.host.querySelector('[data-qa="marble-fx-rays"]')?.classList.contains('is-rare')).toBe(true);
    expect(d.q('marble-reveal-owned')).not.toBeNull();
    expect(d.q('marble-reveal-card')?.hidden).toBe(false);
    expect(d.onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R60 a duplicate without a showcase skin still plays the sequence and shows the card', () => {
    const { q, tapOpen, onPop } = open({ kind: 'duplicate', skinId: null, rarity: 'common', amount: 25 }); tapOpen();
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R61 dispose at any stage leaves no timers and no VFX nodes, and never pops', () => {
    for (const stage of ['tap', 'pre', 'silhouette'] as const) {
      const a = open(rare);
      a.tap();
      if (stage !== 'tap') { a.clock.advance(SHAKE); a.tap(); a.clock.advance(SHAKE); a.tap(); a.clock.advance(SHAKE); }
      if (stage === 'silhouette') a.clock.advance(PRE + SIL / 2);
      expect(a.fxNodes().length, stage).toBeGreaterThan(0);
      a.h.dispose();
      expect(a.clock.pending(), stage).toBe(0);
      expect(a.fxNodes(), stage).toHaveLength(0);
      expect(a.onPop, stage).not.toHaveBeenCalled();
      a.clock.advance(LONG);
      expect(a.onPop, stage).not.toHaveBeenCalled();
    }
  });
  it('MM-R61 snapOpen during the pre-BOOM or the silhouette jumps to the final card with no VFX left (RARE ribbon kept)', () => {
    const a = open(rare);
    for (let i = 0; i < TAPS; i++) { a.tap(); a.clock.advance(SHAKE); }
    a.h.snapOpen();
    expect(a.q('marble-reveal-card')?.hidden).toBe(false);
    expect(a.clock.pending()).toBe(0);
    expect(a.host.querySelectorAll('[data-qa^="marble-fx"]:not([data-qa="marble-fx-ribbon"]):not([data-qa="marble-fx-back"]):not([data-qa="marble-fx-front"])')).toHaveLength(0);
    expect(a.host.querySelector('.is-silhouette')).toBeNull();
    const b = open(skin);
    for (let i = 0; i < TAPS; i++) { b.tap(); b.clock.advance(SHAKE); }
    b.clock.advance(PRE);
    b.h.snapOpen();
    expect(b.clock.pending()).toBe(0);
    expect(b.host.querySelector('.is-silhouette')).toBeNull();
    expect(b.q('marble-reveal-card')?.hidden).toBe(false);
  });
  it('MM-R55 the hint goes at the first tap; MM-R60 the halves fade before the silhouette ends; focus stays in the dialog meanwhile', () => {
    const { q, clock, tap, host } = open(skin);
    tap();
    expect(q('marble-reveal-hint')).toBeNull();
    clock.advance(SHAKE); tap(); clock.advance(SHAKE); tap(); clock.advance(SHAKE + PRE);
    expect(document.activeElement).toBe(q('marble-reveal'));
    expect((q('marble-reveal-egg-top') as HTMLElement).style.getPropertyValue('--mm-split-ms')).toBe(`${SIL}ms`);
    clock.advance(SIL);
    expect(q('marble-reveal-egg-top')).toBeNull();
    expect(host.querySelector('.is-silhouette')).toBeNull();
  });
  it('MM-R60 during the silhouette only the skin portrait is dark: flash, boom sprite, egg halves and fx are outside the hero and no other rule uses brightness(0)', () => {
    const { q, host, clock, tap } = open(skin);
    for (let i = 0; i < TAPS; i++) { tap(); clock.advance(SHAKE); }
    clock.advance(PRE);
    const hero = q('marble-reveal-halo')!.parentElement!;
    expect(hero.classList.contains('is-silhouette')).toBe(true);
    for (const n of Array.from(host.querySelectorAll('[data-qa="marble-reveal-boom"], [data-qa^="marble-fx"], .mm-reveal-egg-half'))) expect(hero.contains(n), n.outerHTML.slice(0, 60)).toBe(false);
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    for (const m of css.matchAll(/([^{}]+)\{[^{}]*brightness\(0\)/g)) expect(m[1]!.trim(), m[1]).toMatch(/\.mm-reveal-portrait$/);
    expect(css).toMatch(/\.mm-reveal-hero\.is-silhouette\s+\.mm-reveal-portrait\s*\{[^}]*drop-shadow/);
  });
  it('MM-R60 the RARE ribbon sits above the card top edge (slot geometry) and every reveal keyframes block avoids filter', () => {
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    const rule = /\.mm-fx-ribbon\s*\{[^}]*\}/.exec(css)![0];
    const topK = Number(/\* (\.\d+)\); width/.exec(rule)![1]);
    const widthK = Number(/min\(calc\(var\(--mm-fx-s, 300px\) \* (\.\d+)\)/.exec(rule)![1]);
    expect(topK + (widthK * 200 / 640) / 2).toBeLessThanOrEqual(0.5); // ribbon bottom edge stays inside the slot (half a slot below its centre)
    const reveal = css.slice(css.indexOf('.mm-reveal-egg-stage'));
    const all = reveal.match(/@keyframes/g) ?? [];
    const frames = reveal.match(/@keyframes [\w-]+\s*\{(?:[^{}]*\{[^{}]*\})+[^{}]*\}/g) ?? [];
    expect(frames.length).toBe(all.length);
    for (const f of frames) expect(f, f).not.toMatch(/filter\s*:/);
  });
  it('MM-R61 Escape is ignored until the colour burst shows the card', () => {
    const { q, clock, tap, onClose } = open(skin);
    for (let i = 0; i < TAPS; i++) { tap(); clock.advance(SHAKE); }
    clock.advance(PRE);
    q('marble-reveal')?.dispatchEvent(esc());
    expect(onClose).not.toHaveBeenCalled();
    clock.advance(SIL);
    q('marble-reveal')?.dispatchEvent(esc());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('MM-R61 Reduce Motion creates no VFX, no cue and no silhouette; the card and one pop come at once', () => {
    const { q, host, clock, onCue, onPop, fxNodes } = open(rare, true);
    expect(fxNodes()).toHaveLength(0);
    expect(host.querySelector('.mm-fx-layer')).toBeNull();
    expect(onCue).not.toHaveBeenCalled();
    expect(onPop).toHaveBeenCalledTimes(1);
    expect(q('marble-reveal-card')?.hidden).toBe(false);
    expect(host.querySelector('.is-silhouette')).toBeNull();
    expect(clock.pending()).toBe(0);
  });
  it('MM-R61 the stylesheet: no animated filter in any keyframes, VFX are transform / opacity, the silhouette toggle keeps the hidden-hero rule', () => {
    const css = readFileSync('src/game/dom/styles/marble.css', 'utf8');
    const reveal = css.slice(css.indexOf('.mm-reveal-egg-stage'));
    const frames = reveal.match(/@keyframes mm-fx-[\w-]+\s*\{(?:[^{}]*\{[^{}]*\})+[^{}]*\}/g) ?? [];
    expect(frames.length).toBeGreaterThanOrEqual(6);
    for (const f of frames) expect(f, f).not.toMatch(/filter\s*:|left\s*:|top\s*:|width\s*:|height\s*:/);
    expect(css).toMatch(/\.mm-reveal-hero\.is-silhouette\s+\.mm-reveal-portrait\s*\{[^}]*brightness\(0\)/);
    expect(css).toMatch(/\.mm-reveal-hero\[hidden\]\s*\{[^}]*visibility:\s*hidden/);
    expect(css).toMatch(/\.mm-fx-layer\s*\{[^}]*overflow:\s*hidden/);
    expect(css).toMatch(/\.mm-reveal\.is-fx-shake\s*>\s*\.mm-reveal-spot/);
    expect(css).toMatch(/\.reduced-motion\s+\.mm-fx-layer\s*\{[^}]*display:\s*none/);
  });
});
