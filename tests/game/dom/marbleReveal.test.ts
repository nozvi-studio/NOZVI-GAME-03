// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import balance from '../../../config/balance.json';
import { type SkinId } from '../../../src/game/art/skins';
import { buildUpPose, openReveal, openSkinReveal, type RevealCard, type RevealLive } from '../../../src/game/dom/reveal/skinReveal';
import { REVEAL_TONES } from '../../../src/game/dom/reveal/revealTones';
import { alphaBounds, revealHeadBox } from '../../../src/game/dom/reveal/revealFit';
import { metaDrawnRect } from '../../../src/game/art/snakeRigModel';
import type { MetaHeroPort, MetaHeroSlot } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { FakeClock } from './fakeClock';

const FX = balance.ui.marble;
const TUNE = balance.ui.skinReveal;
const BUILD = TUNE.introPauseMs + TUNE.shakePauseMs + TUNE.buildUpMs; // a bought skin: dim, pause, silhouette, pause, shake
const SHAKE = FX.eggTapShakeMs, TAPS = FX.eggTaps;
const LAND = FX.landEggDelayMs + FX.landEggMs; // MM-R62 the landing beat before the egg idles
const CSS = readFileSync('src/game/dom/styles/marble.css', 'utf8').replace(/\r\n/g, '\n');
afterEach(() => { vi.restoreAllMocks(); document.body.replaceChildren(); });
function open(card: RevealCard, reduced = false) {
  const host = document.createElement('div'); document.body.appendChild(host);
  const clock = new FakeClock();
  const onPop = vi.fn(), onEquip = vi.fn(), onClose = vi.fn(), onCue = vi.fn(), onCoins = vi.fn(), onCoinsArriving = vi.fn(), onPiece = vi.fn();
  const h = openReveal({ host, card, reduced, clock, t, splitMs: FX.revealSplitMs, haloSpinMs: FX.haloSpinMs, eggTapShakeMs: SHAKE, boomMs: FX.boomMs, eggIdleBobMs: FX.eggIdleBobMs, eggTaps: TAPS, fx: FX, tune: TUNE, onSound: vi.fn(), onCue, onPop, onCoins, onCoinsArriving, onPiece, onEquip, onClose });
  const q = (qa: string) => host.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const all = (qa: string) => Array.from(host.querySelectorAll<HTMLElement>(`[data-qa="${qa}"]`));
  const overlay = () => q('marble-reveal')!;
  const tap = () => q('marble-reveal-egg-btn')?.click();
  const rich = card.colour !== 'common';
  const boomAt = (rich ? FX.rarePreBoomMs + FX.hitStopMs : FX.preBoomMs) + TUNE.boomPauseMs;
  const tapOpen = () => { clock.advance(LAND); for (let i = 0; i < TAPS; i++) { tap(); clock.advance(SHAKE); } clock.advance(boomAt); }; // landing, three taps each after its shake, then pre-BOOM + BOOM + silhouette: the skin pops
  const ready = () => clock.advance(TUNE.namePauseMs + TUNE.buttonPauseMs); // name, Equip and the "Tap anywhere" hint are all in
  const fxNodes = () => host.querySelectorAll('[data-qa^="marble-fx"]');
  const clickAnywhere = () => overlay().click();
  return { host, clock, onPop, onEquip, onClose, onCue, onCoins, onCoinsArriving, onPiece, h, q, all, overlay, tap, tapOpen, ready, fxNodes, clickAnywhere };
}
const skin: RevealCard = { kind: 'skin', skinId: 'ginger', rarity: 'common', colour: 'common' };
const rareSkin: RevealCard = { kind: 'skin', skinId: 'ginger', rarity: 'rare', colour: 'rare' };
const coins: RevealCard = { kind: 'coins', amount: 25, reason: 'complete', colour: 'common' };
const shards: RevealCard = {
  kind: 'shards', gain: { tier: 'rare', skinId: 'otter', from: 40, to: 50, need: 80, unlocked: false }, colour: 'rare',
};
const lastPack: RevealCard = {
  kind: 'shards', gain: { tier: 'rare', skinId: 'otter', from: 70, to: 80, need: 80, unlocked: true }, colour: 'rare',
};
const esc = () => new KeyboardEvent('keydown', { key: 'Escape', bubbles: true });
const tabKey = () => new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
const keyframes = (css: string): string[] => { // every @keyframes body, braces balanced
  const out: string[] = [];
  for (let i = css.indexOf('@keyframes'); i >= 0; i = css.indexOf('@keyframes', i + 1)) {
    let d = 0, j = css.indexOf('{', i);
    const start = j;
    for (; j < css.length; j++) { if (css[j] === '{') d++; if (css[j] === '}' && --d === 0) break; }
    out.push(css.slice(start, j + 1));
  }
  return out;
};

describe('MM-R40 reveal dialog', () => {
  it('MM-R40 is a labelled modal dialog; MM-R63 a new skin has NO card and no Nice! button', () => {
    const { q, onPop, tapOpen, host } = open(skin);
    const d = q('marble-reveal')!;
    expect(d.getAttribute('role')).toBe('dialog');
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(d.getAttribute('aria-label')).toBe(t('marble.reveal.title'));
    tapOpen();
    expect(onPop).toHaveBeenCalledTimes(1);
    expect(q('marble-reveal-card')).toBeNull();
    expect(q('marble-reveal-nice')).toBeNull();
    expect(host.querySelector('.mm-reveal-card')).toBeNull();
  });
  it('MM-R40 disposing before any tap leaves no timers, removes the DOM and never calls onClose or onPop', () => {
    const { host, clock, h, onClose, onPop } = open(skin);
    h.dispose();
    expect(host.querySelector('[data-qa="marble-reveal"]')).toBeNull();
    expect(clock.pending()).toBe(0);
    clock.advance(10000);
    expect(onClose).not.toHaveBeenCalled(); expect(onPop).not.toHaveBeenCalled();
  });
  it('MM-R40 Escape is ignored until the hint is live, then closes once', () => {
    const { q, clock, tapOpen, ready, onClose, overlay } = open(skin);
    overlay().dispatchEvent(esc());
    tapOpen();
    overlay().dispatchEvent(esc());
    clock.advance(FX.closeFadeMs);
    expect(onClose).not.toHaveBeenCalled(); // the pop and fanfare cannot be skipped by accident
    ready();
    overlay().dispatchEvent(esc());
    clock.advance(FX.closeFadeMs);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(q('marble-reveal')).toBeNull();
  });
  it('MM-R40 the focus trap: Tab stays on the egg before the BOOM, then on the Equip pill', () => {
    const { q, tapOpen, ready, overlay, clock } = open(skin);
    clock.advance(LAND);
    const e = tabKey(); overlay().dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(q('marble-reveal-egg-btn'));
    clock.advance(0);
    for (let i = 0; i < TAPS; i++) { q('marble-reveal-egg-btn')?.click(); clock.advance(SHAKE); }
    clock.advance(FX.preBoomMs + TUNE.boomPauseMs);
    ready();
    expect(document.activeElement).toBe(q('marble-reveal-equip')); // MM-R63 Equip takes focus when it arrives
    overlay().dispatchEvent(tabKey());
    expect(document.activeElement).toBe(q('marble-reveal-continue')); // Equip <-> "Tap anywhere to continue"
    overlay().dispatchEvent(tabKey());
    expect(document.activeElement).toBe(q('marble-reveal-equip'));
    expect(tapOpen).toBeTypeOf('function');
  });
});

describe('MM-R62 mystery landing beat', () => {
  it('MM-R62 S1: the egg rises with purple rays while the screen dims, no second marble; taps are ignored, then the egg idles with "Tap the egg!" under it', () => {
    const { q, all, clock, onCue, overlay } = open(skin);
    expect(all('marble-fx-land-rays')).toHaveLength(1);
    expect(all('marble-fx-marble')).toHaveLength(0); // the marble sank into its pocket long ago (MM-R87)
    expect(overlay().parentElement!.classList.contains('is-reveal-dimming')).toBe(true);
    expect(q('marble-reveal-scrim')).not.toBeNull(); // the dim covers the machine for the whole reveal
    expect(q('marble-reveal-egg-btn')?.classList.contains('is-idle')).toBe(false);
    expect(q('marble-reveal-hint')?.classList.contains('is-in')).toBe(false);
    clock.advance(LAND - 1);
    expect(q('marble-reveal-egg-btn')?.classList.contains('is-idle')).toBe(false);
    clock.advance(1);
    expect(q('marble-reveal-egg-btn')?.classList.contains('is-idle')).toBe(true);
    expect(q('marble-reveal-hint')?.classList.contains('is-in')).toBe(true);
    expect(q('marble-reveal-hint')?.textContent).toBe(t('marble.reveal.tapHint'));
    expect(onCue).not.toHaveBeenCalled();
  });
  it('MM-R62 a tap made during the beat waits for the egg and then counts once', () => {
    const { clock, tap, onCue } = open(skin);
    tap(); tap();
    expect(onCue).not.toHaveBeenCalled();
    clock.advance(LAND);
    expect(onCue).toHaveBeenCalledTimes(1);
    expect(onCue).toHaveBeenCalledWith('eggTap1');
  });
  it('MM-R62 the egg arcs from the pocket: --mm-arc-dx / dy come from the pocket and the slot centre', () => {
    const host = document.createElement('div'); document.body.appendChild(host);
    const rect = (l: number, tp: number, w: number) => () => ({ left: l, top: tp, width: w, height: w, right: l + w, bottom: tp + w, x: l, y: tp, toJSON: () => ({}) });
    const origRect = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) { return (this.classList.contains('mm-reveal-spot') ? rect(100, 100, 200)() : rect(0, 0, 360)()) as DOMRect; };
    try {
      openReveal({ host, card: skin, reduced: false, clock: new FakeClock(), t, splitMs: FX.revealSplitMs, haloSpinMs: FX.haloSpinMs, eggTapShakeMs: SHAKE, boomMs: FX.boomMs, eggIdleBobMs: FX.eggIdleBobMs, eggTaps: TAPS, fx: FX, tune: TUNE, onSound: vi.fn(), onCue: vi.fn(), onPop: vi.fn(), onCoins: vi.fn(), onEquip: vi.fn(), onClose: vi.fn(), origin: () => ({ x: 180, y: 600 }) });
    } finally { HTMLElement.prototype.getBoundingClientRect = origRect; }
    const stage = host.querySelector<HTMLElement>('.mm-reveal-egg-stage')!;
    expect(stage.style.getPropertyValue('--mm-arc-dx')).toBe('-20px'); // 180 - (100 + 100)
    expect(stage.style.getPropertyValue('--mm-arc-dy')).toBe('400px'); // 600 - 200
  });
});

describe('MM-R63 new Common skin, no card', () => {
  it('MM-R63 the BOOM fades the blur in, the skin pops, then name, Equip pill and "Tap anywhere to continue" arrive in order', () => {
    const r = open(skin);
    r.clock.advance(LAND);
    for (let i = 0; i < TAPS; i++) { r.tap(); r.clock.advance(SHAKE); }
    expect(r.overlay().classList.contains('is-blur')).toBe(false); // MM-R63 the landing and the egg keep only the dim scrim
    expect(r.q('marble-reveal-scrim')).not.toBeNull();
    r.clock.advance(FX.preBoomMs + FX.blurDelayMs - 1); // BOOM happens at preBoomMs
    expect(r.overlay().classList.contains('is-blur')).toBe(false);
    r.clock.advance(1); // a static blur layer whose opacity fades blurDelayMs after the BOOM (never an animated filter)
    expect(r.overlay().classList.contains('is-blur')).toBe(true);
    r.clock.advance(TUNE.boomPauseMs - FX.blurDelayMs);
    expect(r.onPop).toHaveBeenCalledTimes(1);
    const hero = r.overlay().querySelector('.mm-reveal-hero')!;
    expect(hero.classList.contains('is-burst')).toBe(true);
    expect(r.q('marble-reveal-halo')?.classList.contains('is-rich')).toBe(false);
    expect(r.overlay().classList.contains('is-tier-common')).toBe(true); // ECO-R22 green
    r.clock.advance(TUNE.namePauseMs); // one pause after the colour
    expect(r.q('marble-reveal-name')?.classList.contains('is-pending')).toBe(false);
    expect(r.q('marble-reveal-name')?.textContent).toBe(t('skin.ginger.name'));
    expect(r.q('marble-reveal-name')?.classList.contains('is-slam')).toBe(true);
    expect(r.q('marble-reveal-equip')?.classList.contains('is-pending')).toBe(true);
    r.clock.advance(TUNE.buttonPauseMs);
    expect(r.q('marble-reveal-equip')?.classList.contains('is-pending')).toBe(false);
    expect(r.q('marble-reveal-continue')?.classList.contains('is-in')).toBe(true); // button and hint together, one pause after the name
    expect(r.q('marble-reveal-continue')?.textContent).toBe(t('marble.reveal.continue'));
    r.clock.advance(10000);
    expect(r.onPop).toHaveBeenCalledTimes(1);
  });
  it('MM-R63 Equip equips without closing; a second press does nothing', () => {
    const r = open(skin);
    r.tapOpen(); r.ready();
    const eq = r.q('marble-reveal-equip') as HTMLButtonElement;
    eq.click();
    expect(r.onEquip).toHaveBeenCalledTimes(1);
    expect(eq.textContent).toBe(t('marble.reveal.equipped'));
    r.clock.advance(FX.closeFadeMs * 2);
    expect(r.onClose).not.toHaveBeenCalled(); // equipping does not bubble into "tap anywhere"
    expect(r.q('marble-reveal')).not.toBeNull();
    eq.click();
    expect(r.onEquip).toHaveBeenCalledTimes(1);
  });
  it('MM-R63 tapping anywhere closes once, after the fade; a tap before the hint is live does not close', () => {
    const r = open(skin);
    r.tapOpen();
    r.clickAnywhere();
    r.clock.advance(FX.closeFadeMs * 2);
    expect(r.onClose).not.toHaveBeenCalled();
    r.ready();
    r.clickAnywhere(); r.clickAnywhere();
    expect(r.q('marble-reveal')?.classList.contains('is-leaving')).toBe(true);
    expect(r.onClose).not.toHaveBeenCalled();
    r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
    expect(r.q('marble-reveal')).toBeNull();
    expect(r.clock.pending()).toBe(0);
  });
  it('MM-R63 the sparkle ring bursts behind the skin at the pop and everything is removed after use', () => {
    const r = open(skin);
    r.tapOpen();
    expect(r.all('marble-fx-particle').filter(n => n.classList.contains('is-ring')).length).toBeGreaterThanOrEqual(FX.sparkleCount);
    r.clock.advance(FX.sparkleLifeMs + FX.particleLifeMs);
    expect(r.all('marble-fx-particle')).toHaveLength(0);
  });
  it('ECO-R5 R6 coins say why: every Common is owned, or the "?" are full', () => {
    const r = open(coins);
    r.tapOpen();
    expect(r.q('marble-reveal-portrait')).toBeNull();
    expect(r.q('marble-reveal-name')?.textContent).toBe(t('marble.reveal.allOwned', { rarity: t('rarity.common') }));
    const full = open({ kind: 'coins', amount: 200, reason: 'full', colour: 'rare' });
    expect(full.q('marble-reveal-name')?.textContent).toBe(t('marble.reveal.wildFull'));
  });
});

describe('ECO-R23 shards and "?"', () => {
  const HOLD = FX.prizeHoldMs, FLY = FX.shardFlyMs, STEP = FX.shardStaggerMs, PIECES = FX.shardMaxPieces;
  const flight = HOLD + FLY + STEP * (PIECES - 1);
  const number = (r: ReturnType<typeof open>) => r.q('marble-reveal-counter-value')?.textContent;
  const live = (r: ReturnType<typeof open>) => r.q('marble-reveal-continue')!.classList.contains('is-in');

  it('ECO-R23 a pack: the piece and "+10" stay, no animal and no Equip; ten pieces fly and the counter counts per landing', () => {
    const r = open(shards);
    expect(r.q('marble-reveal-counter')!.classList.contains('is-on')).toBe(false); // it does not spoil the egg
    r.tapOpen();
    expect(r.q('marble-reveal-prize')?.querySelector<HTMLElement>('.d4-shard')?.dataset.tier).toBe('rare');
    expect([r.q('marble-reveal-portrait'), r.q('marble-reveal-equip'), r.q('marble-reveal-plus')]).toEqual([null, null, null]);
    expect(r.q('marble-reveal-amount')?.textContent).toBe('+10');
    expect(r.q('marble-reveal-counter')!.classList.contains('is-on')).toBe(true);
    expect(r.q('marble-reveal-counter')!.textContent).toBe('Otter40 / 80');
    r.clock.advance(HOLD);
    expect(r.all('marble-reveal-piece')).toHaveLength(1);
    expect(r.all('marble-reveal-piece')[0]!.className).toBe('d4-mf-x'); // the curve of the Results marbles
    const seen: (string | null | undefined)[] = [];
    r.clock.advance(FLY);
    for (let i = 0; i < PIECES; i++) { seen.push(number(r)); r.clock.advance(STEP); }
    expect(seen).toEqual(Array.from({ length: 10 }, (_, i) => `${41 + i} / 80`));
    expect(r.all('marble-reveal-piece')).toHaveLength(0);
    expect(r.onPiece.mock.calls).toEqual([['fly', 10], ...Array.from({ length: 10 }, (_, i) => ['land', 9 - i])]);
    expect(live(r)).toBe(true);
    r.clock.advance(60000);
    expect(r.onClose).not.toHaveBeenCalled(); // the player closes it
    r.clickAnywhere();
    r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
    expect(r.clock.pending()).toBe(0);
  });
  it('ECO-R23 "?" counts to the full stock and says what it is for; twenty come as ten pieces of two', () => {
    const r = open({ kind: 'wild', amount: 20, total: 70, max: 500, colour: 'epic' });
    r.tapOpen();
    expect(r.q('marble-reveal-prize')?.querySelector<HTMLElement>('.d4-shard')?.dataset.tier).toBe('wild');
    expect(r.q('marble-reveal-amount')?.textContent).toBe('+20');
    expect(number(r)).toBe('50 / 500');
    expect(r.q('marble-reveal-name')?.textContent).toBe(t('marble.reveal.wildFits'));
    r.clock.advance(HOLD + FLY);
    expect(number(r)).toBe('52 / 500');
    r.clock.advance(flight);
    expect([number(r), live(r)]).toEqual(['70 / 500', true]);
  });
  it('ECO-R23 a tap in the flight counts to the end and lets the number stand; the next tap closes', () => {
    const r = open(shards);
    r.tapOpen();
    r.clock.advance(HOLD + FLY + STEP);
    r.clickAnywhere();
    expect([number(r), r.all('marble-reveal-piece').length, live(r)]).toEqual(['50 / 80', 0, true]);
    r.clock.advance(10000);
    expect([number(r), r.onClose.mock.calls.length]).toEqual(['50 / 80', 0]);
    r.clickAnywhere();
    r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
    expect(r.clock.pending()).toBe(0);
  });
  it('ECO-R8 the last pack goes on into its skin by itself: silhouette, BOOM, name and an Equip that still has to be pressed', () => {
    const r = open(lastPack);
    r.tapOpen();
    r.clock.advance(flight);
    expect(number(r)).toBe('80 / 80');
    expect(live(r)).toBe(false);
    r.clock.advance(FX.unlockHoldMs + FX.closeFadeMs);
    expect(r.onClose).not.toHaveBeenCalled();
    expect(r.all('marble-reveal')).toHaveLength(1);
    expect([r.q('marble-reveal-egg-btn'), r.q('marble-reveal-counter')]).toEqual([null, null]); // no second egg
    expect(r.host.classList.contains('is-reveal-cover')).toBe(true); // the screen never shows between the two
    r.clock.advance(BUILD);
    expect(r.onCue.mock.calls.map(c => c[0])).toEqual(['eggTap1', 'eggTap2', 'eggTap3', 'eggBoom', 'eggBoom']);
    r.clock.advance(TUNE.boomPauseMs + TUNE.namePauseMs + TUNE.buttonPauseMs);
    expect(r.q('marble-reveal-name')?.textContent).toBe('Otter');
    expect(r.q('marble-reveal-equip')?.textContent).toBe(t('marble.reveal.equip'));
    r.q('marble-reveal-equip')!.click();
    expect(r.onEquip).toHaveBeenCalledTimes(1);
    r.clickAnywhere();
    r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
    expect(r.host.classList.contains('is-reveal-cover')).toBe(false);
    expect(r.clock.pending()).toBe(0);
  });
  it('ECO-R8 taps bring the skin of the last pack sooner; dispose in either half leaves nothing', () => {
    const r = open(lastPack);
    r.tapOpen();
    r.clickAnywhere(); // skips the flight
    r.clock.advance(FX.skipFadeMs);
    r.clickAnywhere(); r.clickAnywhere(); // skips the build-up, then the burst
    expect(r.q('marble-reveal-continue')!.classList.contains('is-in')).toBe(true);
    r.h.dispose();
    expect([r.host.children.length, r.clock.pending(), r.onClose.mock.calls.length]).toEqual([0, 0, 0]);
    const early = open(lastPack);
    early.tapOpen();
    early.clock.advance(HOLD + 100);
    early.h.dispose(); early.h.dispose();
    expect([early.host.children.length, early.clock.pending()]).toEqual([0, 0]);
  });
  it('ECO-R23 a hidden tab in the flight comes back to the final number', () => {
    const r = open(shards);
    r.tapOpen();
    r.clock.advance(HOLD + 200);
    r.h.snapOpen();
    expect([number(r), live(r), r.all('marble-reveal-piece').length]).toEqual(['50 / 80', true, 0]);
  });
  it('ECO-R23 MM-R67 Reduce Motion: piece, "+10" and the final number at once; the last pack shows its skin after a tap', () => {
    const r = open(lastPack, true);
    expect([number(r), live(r), r.all('marble-reveal-piece').length]).toEqual(['80 / 80', true, 0]);
    expect(r.onPiece).not.toHaveBeenCalled();
    r.clickAnywhere();
    r.clock.advance(FX.closeFadeMs);
    expect(r.q('marble-reveal-portrait')).not.toBeNull();
    expect(live(r)).toBe(true);
    r.clickAnywhere();
    r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
  });
  it('ECO-R23 the dialog tells a screen reader the pack and the new amount', () => {
    const r = open(shards), ids = r.overlay().getAttribute('aria-describedby')!.split(' ');
    expect(ids.map(id => r.host.querySelector(`#${id}`)!.textContent)).toEqual([t('marble.result.shards', { name: 'Otter', n: 10, have: 50, need: 80 })]);
  });
});

describe('ECO-R17 a screen without a coin counter', () => {
  it('ECO-R17 the reveal brings its own: the coins fly to it and it counts up to the prize', () => {
    const r = open({ kind: 'coins', amount: 200, reason: 'full', colour: 'rare' });
    r.tapOpen();
    expect(r.q('marble-reveal-counter')!.classList.contains('is-on')).toBe(false);
    r.clock.advance(FX.prizeHoldMs + FX.prizeCoinFlyMs);
    expect(r.q('marble-reveal-counter')!.classList.contains('is-on')).toBe(true);
    expect(r.q('marble-reveal-counter-value')!.textContent).toBe('+25');
    r.clock.advance(FX.prizeCoinStaggerMs * FX.prizeCoinCount);
    expect(r.q('marble-reveal-counter-value')!.textContent).toBe('+200');
  });
});

describe('MM-R64 coins', () => {
  it('MM-R64 the coin shows without a skin and without Equip, then 8-10 coins fly and the counter ticks per landing', () => {
    const r = open(coins);
    r.tapOpen();
    expect(r.q('marble-reveal-prize')?.querySelector('.mm-coin')).not.toBeNull();
    expect(r.overlay().querySelector('.mm-reveal-hero')?.classList.contains('is-prize')).toBe(true);
    expect(r.q('marble-reveal-equip')).toBeNull();
    expect(r.all('marble-reveal-coin')).toHaveLength(0);
    r.clock.advance(FX.prizeHoldMs);
    expect(r.all('marble-reveal-coin')).toHaveLength(FX.prizeCoinCount);
    expect(FX.prizeCoinCount).toBeGreaterThanOrEqual(8); expect(FX.prizeCoinCount).toBeLessThanOrEqual(10);
    expect(r.overlay().querySelector('.mm-reveal-hero')?.classList.contains('is-melt')).toBe(true);
    expect(r.q('marble-reveal-plus')?.textContent).toBe('+25');
    r.clock.advance(FX.prizeCoinFlyMs);
    expect(r.onCoins).toHaveBeenCalledTimes(1);
    expect(r.onCoins).toHaveBeenLastCalledWith(1 / FX.prizeCoinCount, false);
    r.clock.advance(FX.prizeCoinStaggerMs * FX.prizeCoinCount);
    expect(r.onCoins).toHaveBeenCalledTimes(FX.prizeCoinCount);
    expect(r.onCoins).toHaveBeenLastCalledWith(1, false);
    expect(r.all('marble-reveal-coin')).toHaveLength(0); // each coin removed on landing
  });
  it('AUD-R16 the coins are announced once, coinsInLeadMs before the first lands; a skip in time is not', () => {
    const r = open(coins), at = FX.prizeHoldMs + FX.prizeCoinFlyMs - FX.coinsInLeadMs;
    r.tapOpen();
    r.clock.advance(at - 1);
    expect(r.onCoinsArriving).not.toHaveBeenCalled();
    r.clock.advance(1);
    expect(r.onCoinsArriving).toHaveBeenCalledTimes(1);
    const skipped = open(coins);
    skipped.tapOpen();
    skipped.clock.advance(FX.prizeHoldMs + 100);
    skipped.clickAnywhere();
    skipped.clock.advance(10000);
    expect(skipped.onCoinsArriving).not.toHaveBeenCalled();
  });
  it('MM-R64 the reveal closes itself after prizeAutoCloseMs with the final value snapped; no tap needed', () => {
    const r = open(coins);
    r.tapOpen();
    const start = r.clock.now();
    r.clock.advance(FX.prizeAutoCloseMs - 1 - (r.clock.now() - start));
    expect(r.onClose).not.toHaveBeenCalled();
    r.clock.advance(1);
    expect(r.onCoins).toHaveBeenLastCalledWith(1, true);
    expect(r.overlay().classList.contains('is-leaving')).toBe(true);
    r.clock.advance(FX.prizeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
    expect(r.clock.pending()).toBe(0);
  });
  it('MM-R64 a tap skips: timers cleared, coins removed, the counter snaps, a 150 ms fade, closed once', () => {
    const r = open(coins);
    r.tapOpen();
    r.clock.advance(FX.prizeHoldMs + 100);
    expect(r.all('marble-reveal-coin').length).toBeGreaterThan(0);
    r.clickAnywhere();
    expect(r.all('marble-reveal-coin')).toHaveLength(0);
    expect(r.onCoins).toHaveBeenLastCalledWith(1, true);
    expect(r.overlay().style.getPropertyValue('--mm-leave-ms')).toBe(`${FX.skipFadeMs}ms`);
    r.clickAnywhere();
    r.clock.advance(FX.skipFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
    r.clock.advance(10000);
    expect(r.onCoins.mock.calls.filter(c => c[1] === true)).toHaveLength(1);
    expect(r.clock.pending()).toBe(0);
  });
  it('MM-R64 coins fly to the counter: --mm-coin-dx / dy point from the skin to coinTarget', () => {
    const host = document.createElement('div'); document.body.appendChild(host);
    const orig = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) { const w = this.classList.contains('mm-reveal-spot') ? 200 : 360; const l = this.classList.contains('mm-reveal-spot') ? 80 : 0; return { left: l, top: l ? 150 : 0, width: w, height: w, right: 0, bottom: 0, x: 0, y: 0, toJSON: () => ({}) } as DOMRect; };
    const clock = new FakeClock();
    try {
      openReveal({ host, card: coins, reduced: false, clock, t, splitMs: FX.revealSplitMs, haloSpinMs: FX.haloSpinMs, eggTapShakeMs: SHAKE, boomMs: FX.boomMs, eggIdleBobMs: FX.eggIdleBobMs, eggTaps: TAPS, fx: FX, tune: TUNE, onSound: vi.fn(), onCue: vi.fn(), onPop: vi.fn(), onCoins: vi.fn(), onEquip: vi.fn(), onClose: vi.fn(), coinTarget: () => ({ x: 300, y: 30 }) });
      clock.advance(LAND);
      for (let i = 0; i < TAPS; i++) { host.querySelector<HTMLElement>('[data-qa="marble-reveal-egg-btn"]')?.click(); clock.advance(SHAKE); }
      clock.advance(FX.preBoomMs + TUNE.boomPauseMs + FX.prizeHoldMs);
    } finally { HTMLElement.prototype.getBoundingClientRect = orig; }
    const c = host.querySelector<HTMLElement>('[data-qa="marble-reveal-coin"]')!;
    const dx = Number.parseFloat(c.style.getPropertyValue('--mm-coin-dx')), left = Number.parseFloat(c.style.left);
    expect(left + dx).toBeCloseTo(300, 3);
    expect(Number.parseFloat(c.style.top) + Number.parseFloat(c.style.getPropertyValue('--mm-coin-dy'))).toBeCloseTo(30, 3);
  });
});

describe('MM-R55 taps after a long idle and the centred slot', () => {
  it('MM-R55 the egg still takes its three taps after a long idle (the hold at the top never gates them)', () => {
    const r = open(skin);
    r.clock.advance(LAND + 60000);
    expect(r.q('marble-reveal-egg-btn')?.classList.contains('is-idle')).toBe(true);
    for (let i = 1; i <= TAPS; i++) { r.tap(); expect(r.onCue).toHaveBeenLastCalledWith(`eggTap${i}`); r.clock.advance(SHAKE); }
    r.clock.advance(FX.preBoomMs);
    expect(r.onCue).toHaveBeenLastCalledWith('eggBoom');
  });
  it('MM-R62 the slot is centred by two equal grid rows and the reveal grid beats .d4-scrim (display:grid, on any screen)', () => {
    expect(CSS).toMatch(/\.d4-screen > \.mm-reveal\.d4-scrim \{[^}]*display: grid[^}]*grid-template-rows: auto minmax\(0, 1fr\) auto/);
    expect(CSS).toMatch(/\.d4-screen\.mm-screen\.is-revealing > \.mm-top \{ z-index: auto; \}/);
  });
});

describe('MM-R65 the big show of Rare and Epic', () => {
  it.each(['rare', 'epic'] as const)('MM-R65 ECO-R22 a %s egg has its own pictures, the large halo with 16 rays, and a name that fades in', tier => {
    const r = open({ kind: 'skin', skinId: 'ginger', rarity: tier, colour: tier });
    expect(r.overlay().className).toContain(`is-tier-${tier} is-rich`);
    expect(r.q('marble-reveal-egg')?.getAttribute('src')).toMatch(new RegExp(`egg-${tier}-whole`));
    r.clock.advance(LAND);
    for (let i = 0; i < TAPS; i++) { r.tap(); r.clock.advance(SHAKE); }
    r.clock.advance(FX.rarePreBoomMs + FX.hitStopMs);
    expect(r.q('marble-reveal-egg-top')?.getAttribute('src')).toMatch(new RegExp(`egg-${tier}-top`));
    expect(r.q('marble-reveal-egg-bottom')?.getAttribute('src')).toMatch(new RegExp(`egg-${tier}-bottom`));
    r.clock.advance(TUNE.boomPauseMs);
    expect(r.q('marble-reveal-halo')?.classList.contains('is-rich')).toBe(true);
    expect(r.q('marble-reveal-halo')?.querySelector('.mm-reveal-halo-rays')).not.toBeNull();
    expect(CSS).toMatch(/repeating-conic-gradient\(from 0deg[^;]*0 5deg[^;]*5deg 22\.5deg\)/); // 360 / 22.5 = 16 rays
    expect(r.q('marble-fx-ribbon')?.textContent).toBe(tier === 'rare' ? 'Rare' : 'Epic');
    r.clock.advance(TUNE.namePauseMs);
    expect(r.q('marble-reveal-name')?.classList.contains('is-fade')).toBe(true);
    expect(r.q('marble-reveal-name')?.classList.contains('is-slam')).toBe(false);
  });
  it('MM-R65 the pre-BOOM is white-hot then a hit-stop: the BOOM comes rarePreBoomMs + hitStopMs after the third shake; double shockwave, ribbon, confetti', () => {
    const r = open(rareSkin);
    r.clock.advance(LAND);
    for (let i = 0; i < TAPS; i++) { r.tap(); r.clock.advance(SHAKE); }
    expect(r.all('marble-fx-white')).toHaveLength(1);
    r.clock.advance(FX.rarePreBoomMs + FX.hitStopMs - 1);
    expect(r.onCue).not.toHaveBeenCalledWith('eggBoom');
    r.clock.advance(1);
    expect(r.onCue).toHaveBeenCalledWith('eggBoom');
    expect(r.all('marble-fx-shockwave')).toHaveLength(2);
    r.clock.advance(TUNE.boomPauseMs);
    expect(r.all('marble-fx-ribbon')).toHaveLength(1);
    expect(r.all('marble-fx-particle').some(n => n.classList.contains('is-confetti'))).toBe(true);
  });
});

describe('MM-R66 / MM-R68 layer order and carried minors', () => {
  const z = (sel: RegExp): number => Number(new RegExp(`${sel.source}[^}]*?z-index:\\s*(\\d+)`).exec(CSS)?.[1] ?? NaN);
  it.each([['common', 'boom-common.webp'], ['rare', 'boom-rare.webp'], ['epic', 'boom.webp']] as const)('ECO-R22 the flash of a %s egg has its colour', (tier, file) => {
    const r = open({ kind: 'skin', skinId: 'ginger', rarity: tier, colour: tier });
    r.clock.advance(LAND);
    for (let i = 0; i < TAPS; i++) { r.tap(); r.clock.advance(SHAKE); }
    r.clock.advance(tier === 'common' ? FX.preBoomMs : FX.rarePreBoomMs + FX.hitStopMs);
    expect(r.q('marble-reveal-boom')?.getAttribute('src')).toContain(`/${file}`);
  });
  it('MM-R66 z-index order: scrim < blur < rays < halo / shockwave < sparkles behind < skin < name / ribbon < sparkles front < UI < flash', () => {
    const order = [z(/\.mm-rv-scrim \{/), z(/\.mm-rv-blur \{/), z(/\.mm-fx-rays \{/), z(/\.mm-reveal-halo \{/), z(/\.mm-fx-shockwave, \.mm-fx-shockcore \{/), z(/\.mm-fx-particle\.is-ring \{/), z(/\.mm-reveal-portrait \{/), z(/\.mm-reveal-name \{/), z(/\.mm-fx-particle \{/), z(/\.mm-reveal-equip \{/), z(/\.mm-fx-flash \{/)];
    expect(order.every(Number.isFinite)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(z(/\.mm-fx-ribbon \{/)).toBe(z(/\.mm-reveal-name \{/));
    expect(CSS).toMatch(/\.mm-fx-layer \{[^}]*overflow: hidden[^}]*\}/);
    expect(/\.mm-fx-layer \{[^}]*z-index/.test(CSS)).toBe(false); // the layers take no stacking context of their own
  });
  it('MM-R68 the hint is 15 px, the Equip pill and the hint keep >= 14 px apart, the dim is ~.9 over the labels', () => {
    expect(CSS).toMatch(/\.mm-reveal-hint, \.mm-reveal-continue \{[^}]*font-size: max\(15px, 3\.8cqw\)/);
    expect(CSS).toMatch(/\.mm-reveal-continue \{[^}]*margin: 14px 0 0;/);
    expect(CSS).toMatch(/\.mm-rv-scrim \{[^}]*background: var\(--mm-rv-dim\)/);
    expect(CSS).toMatch(/\.mm-reveal-egg-half \{ z-index: 5; \}/);
  });
  it('MM-R63 / MM-R67 no @keyframes animates filter; the only backdrop filter is the static blur', () => {
    for (const k of keyframes(CSS.slice(CSS.indexOf('/* MM-R40 / MM-R62..R68')))) expect(k).not.toMatch(/filter/);
    const block = CSS.slice(CSS.indexOf('/* MM-R40 / MM-R62..R68'));
    const rule = /^\.mm-rv-blur \{[^}]*\}/m.exec(block)?.[0] ?? '';
    expect((block.match(/backdrop-filter:\s*blur/g) ?? []).length).toBe((rule.match(/backdrop-filter:\s*blur/g) ?? []).length); // every backdrop blur (prefixed + standard) lives in the one static rule
    expect(CSS).toMatch(/\.mm-reveal\.is-blur \.mm-rv-blur \{ opacity: 1; transition: opacity/);
  });
});

describe('MM-R67 Reduce Motion', () => {
  it('MM-R67 no VFX nodes, no egg, no beat: skin, static halo, name, Equip and the hint show at once; one pop', () => {
    const r = open(skin, true);
    expect(r.fxNodes()).toHaveLength(0);
    expect(r.q('marble-reveal-egg-btn')).toBeNull();
    expect(r.q('marble-reveal-hint')).toBeNull();
    expect(r.overlay().classList.contains('is-reduced')).toBe(true);
    expect(r.q('marble-reveal-halo')).not.toBeNull();
    expect(r.q('marble-reveal-name')?.classList.contains('is-pending')).toBe(false);
    expect(r.q('marble-reveal-equip')?.classList.contains('is-pending')).toBe(false);
    expect(r.q('marble-reveal-continue')?.classList.contains('is-in')).toBe(true);
    expect(r.onPop).toHaveBeenCalledTimes(1);
    expect(r.onCue).not.toHaveBeenCalled();
    r.clickAnywhere(); r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
  });
  it('MM-R67 reduced coins: the coin count snaps at once, nothing flies, the reveal still closes itself', () => {
    const r = open(coins, true);
    expect(r.onCoins).toHaveBeenCalledWith(1, true);
    expect(r.all('marble-reveal-coin')).toHaveLength(0);
    r.clock.advance(FX.prizeAutoCloseMs + FX.prizeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
  });
  it('MM-R67 the stylesheet drops every animation under Reduce Motion (class and OS setting)', () => {
    expect(CSS).toMatch(/\.mm-reveal\.is-reduced \*, \.reduced-motion \.mm-reveal \* \{ animation: none !important/);
    expect(CSS).toMatch(/\.reduced-motion \.mm-fx-layer \{ display: none; \}/);
  });
});

describe('MM-R26 / MM-R40 snapOpen and dispose', () => {
  it('MM-R26 snapOpen while the egg idles keeps waiting; mid-landing it jumps to the idle egg with no VFX', () => {
    const r = open(skin);
    r.h.snapOpen();
    expect(r.q('marble-reveal-egg-btn')?.classList.contains('is-idle')).toBe(true);
    expect(r.all('marble-fx-land-rays')).toHaveLength(0);
    expect(r.onPop).not.toHaveBeenCalled();
    r.h.snapOpen(); r.clock.advance(5000);
    expect(r.q('marble-reveal-egg-btn')).not.toBeNull();
    r.tap();
    expect(r.onCue).toHaveBeenCalledWith('eggTap1');
  });
  it('MM-R26 snapOpen mid-shake / pre-BOOM jumps to the final screen with no cue, no pop, no VFX (the RARE ribbon stays)', () => {
    const r = open(rareSkin);
    r.clock.advance(LAND); r.tap();
    r.h.snapOpen();
    expect(r.onPop).not.toHaveBeenCalled();
    expect(r.q('marble-reveal-egg-btn')).toBeNull();
    expect(r.q('marble-reveal-continue')?.classList.contains('is-in')).toBe(true);
    expect(r.q('marble-reveal-equip')?.classList.contains('is-pending')).toBe(false);
    expect(r.all('marble-fx-particle')).toHaveLength(0);
    expect(r.all('marble-fx-ribbon')).toHaveLength(1);
    expect(r.clock.pending()).toBe(2); // only the light-follow stop and the META3-R52 voice cue
    r.clock.advance(10000);
    r.clickAnywhere(); r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
  });
  it('MM-R64 snapOpen settles the coins at the final value and the reveal still closes itself', () => {
    const r = open(coins);
    r.clock.advance(LAND); r.tap();
    r.h.snapOpen();
    expect(r.onCoins).toHaveBeenLastCalledWith(1, true);
    expect(r.all('marble-reveal-coin')).toHaveLength(0);
    r.clock.advance(FX.prizeAutoCloseMs + FX.prizeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
  });
  it('MM-R61 dispose at any stage leaves no timers and no VFX nodes, and never pops or closes', () => {
    for (const stage of [0, LAND, LAND + SHAKE / 2, LAND + SHAKE * 3 + FX.preBoomMs / 2, LAND + SHAKE * 3 + FX.preBoomMs + TUNE.boomPauseMs / 2, LAND + SHAKE * 3 + FX.preBoomMs + TUNE.boomPauseMs + FX.prizeHoldMs + 100]) {
      const r = open(coins);
      r.clock.advance(Math.min(stage, LAND));
      if (stage > LAND) { r.tap(); r.clock.advance(SHAKE / 2); for (let i = 1; i < TAPS; i++) { r.tap(); } r.clock.advance(stage - LAND - SHAKE / 2); }
      r.h.dispose();
      expect(r.fxNodes()).toHaveLength(0);
      expect(r.clock.pending()).toBe(0);
      r.clock.advance(20000);
      expect(r.onClose).not.toHaveBeenCalled();
    }
  });
  it('MM-R55 each tap shakes, swaps the crack frame, plays its rising cue; the BOOM cue comes after the pre-BOOM', () => {
    const r = open(skin);
    r.clock.advance(LAND);
    for (let i = 1; i <= TAPS; i++) { r.tap(); expect(r.onCue).toHaveBeenLastCalledWith(`eggTap${i}`); expect(r.q('marble-reveal-egg')?.getAttribute('src')).toContain(`egg-common-crack${i}`); r.clock.advance(SHAKE); }
    expect(r.q('marble-reveal-egg-btn')?.classList.contains('is-hot')).toBe(true);
    r.tap(); expect(r.onCue).toHaveBeenLastCalledWith('eggTap3'); // taps while white-hot are ignored
    r.clock.advance(FX.preBoomMs);
    expect(r.onCue).toHaveBeenLastCalledWith('eggBoom');
  });
});

describe('MM-R41 / MM-R63 / MM-R65 / MM-R66 review fixes', () => {
  it('MM-R41 a resize after open re-reads the HUD; the observer is removed on dispose', async () => {
    const host = document.createElement('div'); document.body.appendChild(host);
    let hud = 100;
    const h = openReveal({ host, card: skin, reduced: false, clock: new FakeClock(), t, splitMs: FX.revealSplitMs, haloSpinMs: FX.haloSpinMs, eggTapShakeMs: SHAKE, boomMs: FX.boomMs, eggIdleBobMs: FX.eggIdleBobMs, eggTaps: TAPS, fx: FX, tune: TUNE, onSound: vi.fn(), onCue: vi.fn(), onPop: vi.fn(), onCoins: vi.fn(), onEquip: vi.fn(), onClose: vi.fn(),
      hudBottom: () => hud });
    const ov = host.querySelector<HTMLElement>('[data-qa="marble-reveal"]')!;
    expect(ov.style.getPropertyValue('--mm-hud')).toBe('100px');
    hud = 140;
    window.dispatchEvent(new Event('resize'));
    await new Promise(r => setTimeout(r, 60));
    expect(ov.style.getPropertyValue('--mm-hud')).toBe('140px');
    h.dispose();
    hud = 10;
    window.dispatchEvent(new Event('resize'));
    await new Promise(r => setTimeout(r, 60));
    expect(ov.style.getPropertyValue('--mm-hud')).toBe('140px'); // no more updates after dispose
  });
  it('MM-R63 the continue hint is a real button in the Tab cycle; Enter on it closes; the dialog describes the outcome', () => {
    const r = open(rareSkin);
    r.tapOpen(); r.ready();
    const cont = r.q('marble-reveal-continue')!;
    expect(cont.tagName).toBe('BUTTON');
    expect(cont.hasAttribute('aria-hidden')).toBe(false);
    const ids = (r.overlay().getAttribute('aria-describedby') ?? '').split(' ');
    expect(ids).toContain('mm-reveal-name');
    for (const id of ids) expect(r.host.querySelector('#' + id)).not.toBeNull();
    cont.focus();
    r.overlay().dispatchEvent(Object.assign(tabKey(), {}));
    expect(document.activeElement).toBe(r.q('marble-reveal-equip'));
    r.overlay().dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(cont);
    cont.click(); // Enter / Space on a button fire click
    r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
  });
  it('META3-R47 the rays and halo keep spinning until the reveal closes; the reveal layers are contained', () => {
    const r = open(rareSkin);
    r.tapOpen(); r.ready();
    r.clock.advance(20000);
    const spinning = Array.from(r.host.querySelectorAll('.mm-fx-rays.is-spinning, .mm-reveal-halo-rays.is-spinning'));
    expect(spinning.length).toBeGreaterThanOrEqual(2);
    expect(CSS).not.toMatch(/animation-play-state: paused/);
    expect(CSS).toMatch(/\.mm-reveal-halo-rays \{[^}]*mm-halo-spin[^;]*linear infinite/);
    expect(CSS).toMatch(/\.mm-fx-rays \{[^}]*mm-fx-rays-spin[^;]*linear infinite/);
    expect(CSS).toMatch(/\.mm-rv-blur \{ contain: layout paint; \}|\.mm-rv-blur \{[^}]*contain: layout paint/);
  });
});

describe('META3-R41..R45 shared skin reveal', () => {
  const rect = (l: number, tp: number, w: number): DOMRect => ({ left: l, top: tp, width: w, height: w, right: l + w, bottom: tp + w, x: l, y: tp, toJSON: () => ({}) }) as DOMRect;
  function openBought(rarity: 'common' | 'rare' | 'epic' = 'common', reduced = false) { // lands on the BOOM unless `reduced`
    const r = openSilhouette(rarity, reduced);
    if (!reduced) r.clock.advance(BUILD);
    return r;
  }
  function openSilhouette(rarity: 'common' | 'rare' | 'epic' = 'common', reduced = false, live?: RevealLive, skinId: SkinId = 'ginger') {
    const host = document.createElement('div'); document.body.appendChild(host);
    const clock = new FakeClock();
    const onCue = vi.fn(), onClose = vi.fn(), onSound = vi.fn(), onShake = vi.fn();
    const h = openSkinReveal({ onShake, host, skinId, rarity, reduced, clock, t, haloSpinMs: FX.haloSpinMs, boomMs: FX.boomMs, eggTapShakeMs: SHAKE, eggTaps: TAPS, fx: FX, tune: TUNE, onSound, live, onCue, onClose });
    const q = (qa: string) => host.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
    const hero = () => host.querySelector<HTMLElement>('.mm-reveal-hero')!;
    return { host, clock, onCue, onClose, onSound, onShake, h, q, hero };
  }
  it('META3-R42 no mascot element, hole or mascot mask in a reveal', () => {
    const r = open(rareSkin); r.tapOpen(); r.ready();
    expect(r.host.querySelector('[class*="mascot"]')).toBeNull();
    expect(r.overlay().style.getPropertyValue('--mm-hole-x')).toBe('');
    expect(CSS).not.toMatch(/--mm-hole-w/);
    expect(CSS).toMatch(/\.mm-screen\.is-revealing \.mm-mascot \{ visibility: hidden; \}/);
  });
  it('META3-R44 META3-R49 name, button and hint form one centred column, with no tier chip', () => {
    const r = open(skin); r.tapOpen(); r.ready();
    const below = r.host.querySelector('.mm-reveal-below')!;
    expect(Array.from(below.children).map(n => (n as HTMLElement).dataset.qa)).toEqual(['marble-reveal-name', 'marble-reveal-equip', 'marble-reveal-continue']);
    expect(r.q('marble-reveal-tier')).toBeNull();
    expect(r.host.querySelector('.d4-chip')).toBeNull();
    expect(CSS).toMatch(/\.mm-reveal-continue \{[^}]*align-self: center/);
  });
  it('META3-R44 the coin counter is raised only for coins, only from the coin arc', () => {
    const s1 = open(skin); s1.tapOpen(); s1.ready();
    expect(s1.host.classList.contains('is-coin-reveal')).toBe(false);
    const d = open(coins); d.tapOpen();
    expect(d.host.classList.contains('is-coin-reveal')).toBe(false);
    d.clock.advance(FX.prizeHoldMs);
    expect(d.host.classList.contains('is-coin-reveal')).toBe(true);
    d.h.dispose();
    expect(d.host.classList.contains('is-coin-reveal')).toBe(false);
  });
  it('META3-R43 the light follows the egg rect frame by frame, then the head box after the BOOM', () => {
    const orig = HTMLElement.prototype.getBoundingClientRect;
    let eggX = 0;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      if (this.classList.contains('mm-reveal-egg-btn')) return rect(eggX, 500, 100);
      if (this.classList.contains('mm-reveal-portrait')) return rect(100, 100, 200);
      return rect(0, 0, 360);
    };
    try {
      const r = open(skin);
      const light = () => { const l = r.q('marble-fx-back')!; return [l.style.getPropertyValue('--mm-fx-x'), l.style.getPropertyValue('--mm-fx-y')]; };
      expect(light()).toEqual(['50px', '550px']);
      eggX = 80; r.clock.advance(16);
      expect(light()).toEqual(['130px', '550px']);
      eggX = 0; r.tapOpen();
      expect(light()).toEqual(['200px', '200px']);
    } finally { HTMLElement.prototype.getBoundingClientRect = orig; }
    expect(CSS).toMatch(/\.mm-fx-rays\.is-land \{ left: var\(--mm-fx-x/);
  });
  it('META3-R41 a bought skin has no egg: BOOM, then the name and the equipped button that closes', () => {
    const r = openBought('epic');
    expect(r.q('marble-reveal-egg-btn')).toBeNull();
    expect(r.q('marble-reveal-hint')).toBeNull();
    expect(r.onCue).toHaveBeenCalledWith('eggBoom');
    expect(r.host.querySelector('.mm-reveal-hero.is-silhouette')).not.toBeNull();
    expect(r.q('marble-fx-shockwave')).not.toBeNull();
    r.clock.advance(TUNE.boomPauseMs + TUNE.namePauseMs + TUNE.buttonPauseMs);
    expect(r.q('marble-reveal-name')?.textContent).toBe(t('skin.ginger.name'));
    expect(r.q('marble-reveal')?.classList.contains('is-tier-epic')).toBe(true);
    expect(r.q('marble-fx-ribbon')?.textContent).toBe('Epic'); // ECO-R22 the word is text
    const b = r.q('marble-reveal-equip')!;
    expect(b.textContent).toBe(t('marble.reveal.equipped'));
    b.click(); r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
    expect(r.clock.pending()).toBe(0);
  });
  it('META3-R41 a tap during the burst skips to the end, the next tap closes; dispose mid-reveal leaves nothing', () => {
    const r = openBought();
    r.q('marble-reveal')!.click();
    expect(r.q('marble-reveal-continue')?.classList.contains('is-in')).toBe(true);
    expect(r.onClose).not.toHaveBeenCalled();
    r.q('marble-reveal')!.click(); r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
    const d = openBought('rare');
    d.clock.advance(100); d.h.dispose();
    expect(d.host.children).toHaveLength(0);
    expect(d.clock.pending()).toBe(0);
  });
  // happy-dom has no canvas or image decoding: the portrait reads as a 512 px still with the given opaque box (hamster: 28,58 .. 484,454).
  const measurable = (art: { x0: number; y0: number; x1: number; y1: number } | null = { x0: 7, y0: 14, x1: 121, y1: 114 }): void => {
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(512);
    vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(512);
    const data = new Uint8ClampedArray(128 * 128 * 4);
    if (art) for (let y = art.y0; y < art.y1; y++) for (let x = art.x0; x < art.x1; x++) data[(y * 128 + x) * 4 + 3] = 255;
    const ctx = { drawImage: () => {}, getImageData: () => ({ data }) };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(art ? (ctx as unknown as CanvasRenderingContext2D) : null);
  };
  const fakeLive = (fidgets: readonly ('fidget_1' | 'fidget_2')[] = ['fidget_1', 'fidget_2'], ready = true) => {
    measurable();
    const slots: (MetaHeroSlot | null)[] = [];
    const port = { setSlot: vi.fn((s: MetaHeroSlot | null) => { slots.push(s); return ready && s !== null; }), play: vi.fn(), isLive: () => ready, fidgets: () => (ready ? fidgets : []), setContext: vi.fn() };
    const restore = vi.fn();
    return { slots, port, restore, live: { port: port as unknown as MetaHeroPort, restore } };
  };
  const PERFORM = BUILD + TUNE.boomPauseMs + TUNE.namePauseMs + TUNE.buttonPauseMs + TUNE.performDelayMs;
  it('SKV-R4 a tap that skips the burst does not push the voice back: it still comes voiceDelayMs after the sting', () => {
    const r = openBought();
    r.clock.advance(TUNE.boomPauseMs);
    expect(r.onSound.mock.calls.map(c => c[0])).toEqual(['skinGet']);
    r.clock.advance(300);
    r.q('marble-reveal')!.click(); // skips to the final state
    r.clock.advance(TUNE.voiceDelayMs - 301);
    expect(r.onSound).toHaveBeenCalledTimes(1);
    r.clock.advance(1);
    expect(r.onSound.mock.calls.map(c => c[0])).toEqual(['skinGet', 'skinVoice']);
  });
  it('SKV-R15 the shake sound starts with the shake and stops before the BOOM, on a skip, on a snap and on dispose', () => {
    const start = TUNE.introPauseMs + TUNE.shakePauseMs;
    const full = openSilhouette();
    full.clock.advance(start - 1);
    expect(full.onShake).not.toHaveBeenCalled();
    full.clock.advance(1);
    expect(full.onShake.mock.calls).toEqual([[true]]);
    full.clock.advance(TUNE.buildUpMs);
    expect(full.onShake.mock.calls).toEqual([[true], [false]]);
    expect(full.onShake.mock.invocationCallOrder[1]!).toBeLessThan(full.onCue.mock.invocationCallOrder[0]!);
    for (const end of [(r: ReturnType<typeof openSilhouette>) => r.q('marble-reveal')!.click(), (r: ReturnType<typeof openSilhouette>) => r.h.snapOpen(), (r: ReturnType<typeof openSilhouette>) => r.h.dispose()]) {
      const r = openSilhouette();
      r.clock.advance(start + 300); end(r);
      expect(r.onShake.mock.calls).toEqual([[true], [false]]);
      const early = openSilhouette();
      early.clock.advance(start - 50); end(early); early.clock.advance(TUNE.buildUpMs);
      expect(early.onShake).not.toHaveBeenCalled(); // left before the shake: no sound at all
    }
    const still = openSilhouette('common', true);
    still.clock.advance(5000);
    expect(still.onShake).not.toHaveBeenCalled(); // Reduce Motion has no build-up
  });
  it('META3-R46 the silhouette alone shakes faster and harder, then BOOMs at buildUpMs', () => {
    const r = openSilhouette();
    r.clock.advance(TUNE.introPauseMs + TUNE.shakePauseMs);
    const t0 = r.clock.now();
    expect(r.hero().classList.contains('is-silhouette')).toBe(true);
    expect(r.hero().hidden).toBe(false);
    expect(r.onCue).not.toHaveBeenCalled();
    expect(r.q('marble-fx-shockwave')).toBeNull();
    const early = buildUpPose(TUNE.buildUpMs * 0.2, TUNE), late = buildUpPose(TUNE.buildUpMs * 0.9, TUNE);
    expect(late.hz).toBeGreaterThan(early.hz);
    expect(late.px).toBeGreaterThan(early.px);
    const peak = (from: number, to: number): number => { // largest on-screen offset in a window
      let max = 0;
      r.clock.advance(t0 + from - r.clock.now());
      while (r.clock.now() < t0 + to) { r.clock.advance(16); max = Math.max(max, Math.abs(Number(/translateX\((-?[\d.]+)px\)/.exec(r.hero().style.transform)?.[1] ?? 0))); }
      return max;
    };
    const first = peak(0, 400), last = peak(TUNE.buildUpMs - 400, TUNE.buildUpMs - 32);
    expect(last).toBeGreaterThan(first);
    r.clock.advance(t0 + TUNE.buildUpMs - r.clock.now() - 1);
    expect(r.onCue).not.toHaveBeenCalled();
    r.clock.advance(1);
    expect(r.onCue).toHaveBeenCalledWith('eggBoom');
    expect(r.q('marble-fx-shockwave')).not.toBeNull();
    expect(r.hero().style.transform).toBe('');
    expect(r.hero().classList.contains('is-silhouette')).toBe(true); // colour only after the BOOM
    r.clock.advance(TUNE.boomPauseMs);
    expect(r.hero().classList.contains('is-silhouette')).toBe(false);
    r.h.dispose();
    expect(r.clock.pending()).toBe(0);
  });
  it('META3-R48 after performDelayMs the rig is bound to the portrait box with a canvas backdrop and plays fidget_1; close restores the slot', () => {
    const f = fakeLive();
    const r = openSilhouette('common', false, f.live);
    expect(f.slots).toEqual([null]); // the screen's own rig is off during the build-up
    expect(r.host.classList.contains('is-reveal-cover')).toBe(true);
    r.clock.advance(PERFORM - 1);
    expect(f.port.play).not.toHaveBeenCalled();
    const head = { left: 10, top: 20, width: 200, height: 200 } as DOMRect;
    vi.spyOn(r.hero(), 'getBoundingClientRect').mockReturnValue(head);
    r.clock.advance(1);
    expect(f.slots.at(-1)!.skin).toBe('ginger');
    expect(f.slots.at(-1)!.fit).toBe('box');
    expect(f.port.play).toHaveBeenCalledWith('fidget_1');
    const overlay = r.q('marble-reveal')!;
    expect(overlay.classList.contains('is-live')).toBe(true);
    // no DOM dim, halo, portrait or ray fan over the stage: one rule takes them all out, and no hole or mask is left
    expect(CSS).toMatch(/\.mm-reveal\.is-live :is\(\.mm-rv-scrim, \.mm-rv-blur, \.mm-reveal-halo, \.mm-reveal-portrait, \.mm-fx-rays, \.mm-fx-leak, \.mm-fx-dim\) \{ display: none; \}/);
    expect(CSS).not.toMatch(/--mm-hole|--mm-portrait\b/);
    r.clock.advance(TUNE.namePauseMs + TUNE.buttonPauseMs);
    overlay.click();
    expect(f.restore).toHaveBeenCalledTimes(1);
    expect(overlay.classList.contains('is-live')).toBe(false);
    expect(overlay.classList.contains('is-released')).toBe(true);
    expect(r.host.classList.contains('is-reveal-cover')).toBe(false);
    r.clock.advance(FX.closeFadeMs);
    expect(f.restore).toHaveBeenCalledTimes(1);
  });
  it('META3-R48 a skin without fidgets idles; a rig that is not ready keeps the portrait; dispose unbinds without restoring', () => {
    const idle = fakeLive([]);
    openSilhouette('common', false, idle.live).clock.advance(PERFORM);
    expect(idle.port.play).toHaveBeenCalledWith('idle');
    const cold = fakeLive([], false);
    const r = openSilhouette('common', false, cold.live);
    r.clock.advance(PERFORM);
    expect(cold.port.play).not.toHaveBeenCalled();
    expect(cold.slots.at(-1)).toBeNull();
    expect(r.q('marble-reveal')!.classList.contains('is-live')).toBe(false); // the DOM halo and portrait stay
    expect(r.q('marble-reveal-halo')).not.toBeNull();
    r.h.dispose();
    expect(cold.restore).not.toHaveBeenCalled();
    expect(r.host.classList.contains('is-reveal-cover')).toBe(false);
  });
  it('META3-R48 a portrait that cannot be measured keeps the portrait: no swap to a rig of a different size', () => {
    const f = fakeLive();
    measurable(null);
    const r = openSilhouette('common', false, f.live);
    r.clock.advance(PERFORM);
    expect(f.slots.filter(s => s !== null)).toEqual([]);
    expect(f.port.play).not.toHaveBeenCalled();
    expect(r.q('marble-reveal')!.classList.contains('is-live')).toBe(false);
  });
  it('META3-R48 the rig box is the portrait opaque rect and the fitted rig matches it within 3%, centred under the light', () => {
    const f = fakeLive();
    const r = openSilhouette('common', false, f.live);
    const head = { left: 78, top: 284, width: 236, height: 236 } as DOMRect;
    vi.spyOn(r.hero(), 'getBoundingClientRect').mockReturnValue(head);
    r.clock.advance(PERFORM);
    const slot = f.slots.at(-1)!, got = slot.readRect();
    // the hamster portrait: art 456 x 396 of 512 px in the 93% image box
    const art = { width: 236 * 0.93 * (456 / 512), height: 236 * 0.93 * (396 / 512) };
    expect(Math.abs(got.width / art.width - 1)).toBeLessThan(0.02);
    expect(Math.abs(got.height / art.height - 1)).toBeLessThan(0.02);
    // the hamster rig's drawn setup pose is 235 x 205 units (its header box, 337 x 302, would draw it 30% smaller)
    const canvas = { left: 0, top: 0, width: 393, height: 873 };
    const drawn = metaDrawnRect(got, canvas, 393, 873, balance.ui.snakeRig as never, { x: -117.5, y: 0, width: 235, height: 205 }, 'box')!;
    expect(Math.abs(drawn.width / art.width - 1)).toBeLessThan(0.03);
    expect(Math.abs(drawn.height / art.height - 1)).toBeLessThan(0.03);
    expect(drawn.left + drawn.width / 2).toBeCloseTo(head.left + 118, 0);
    expect(drawn.top + drawn.height / 2).toBeCloseTo(head.top + 118, 0);
    const light = slot.backdrop!.readRect();
    expect(light.left + light.width / 2).toBeCloseTo(drawn.left + drawn.width / 2);
    expect(light.top + light.height / 2).toBeCloseTo(drawn.top + drawn.height / 2);
    expect(light.width).toBe(236);
    expect(CSS).toMatch(/\.mm-reveal-portrait \{[^}]*left: 3\.5%; top: 3\.5%; width: 93%; height: 93%; object-fit: contain; \}/);
  });
  it('META3-R48 alphaBounds boxes the pixels above the threshold; none: null', () => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    data[(1 * 4 + 1) * 4 + 3] = 255; data[(2 * 4 + 2) * 4 + 3] = 30; data[(3 * 4 + 3) * 4 + 3] = 10;
    expect(alphaBounds(data, 4, 4, 24)).toEqual({ x: 0.25, y: 0.25, width: 0.5, height: 0.5 });
    expect(alphaBounds(data, 4, 4, 255)).toBeNull();
  });
  it('META3-R43 one head box: both entries place the slot identically at 393x873 and 360x640, whatever the rarity', () => {
    for (const [w, h] of [[393, 873], [360, 640]] as const) {
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(w);
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(h);
      const styleOf = (host: HTMLElement): string => { const s = host.querySelector<HTMLElement>('.mm-reveal-spot')!.style; return [s.position, s.left, s.top, s.width, s.height].join(' '); };
      const box = revealHeadBox(w, h, 0, TUNE);
      const probe = document.createElement('div').style; // the CSSOM rounds the px values
      Object.assign(probe, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.size}px` });
      const want = ['absolute', probe.left, probe.top, probe.width, probe.width].join(' ');
      expect(box.left + box.size / 2).toBeCloseTo(w / 2);
      expect(box.top + box.size / 2).toBeCloseTo(h * TUNE.headCenterFrac);
      expect(box.top + box.size).toBeLessThanOrEqual(h - TUNE.belowPx);
      expect(revealHeadBox(w, h, 96, TUNE)).toEqual(box); // a HUD row does not move it
      for (const card of [skin, rareSkin]) {
        const egg = open(card);
        expect(styleOf(egg.host)).toBe(want);
        egg.h.dispose();
      }
      for (const rarity of ['common', 'rare'] as const) {
        const bought = openBought(rarity);
        expect(styleOf(bought.host)).toBe(want);
        bought.h.dispose();
      }
      vi.restoreAllMocks();
      document.body.replaceChildren();
    }
  });
  it('META3-R46 the pauses: the dim at once, then silhouette, shake, BOOM, colour, name, button + hint, fidget', () => {
    const f = fakeLive();
    const r = openSilhouette('common', false, f.live);
    const overlay = r.q('marble-reveal')!;
    const step = (ms: number, done: () => boolean, label: string): void => { // nothing 1 ms early, then it happens
      r.clock.advance(ms - 1); expect(done(), label).toBe(false);
      r.clock.advance(1); expect(done(), label).toBe(true);
    };
    expect(overlay.classList.contains('is-bought')).toBe(true);
    expect(overlay.classList.contains('is-blur')).toBe(true); // t = 0
    expect(CSS).not.toMatch(/^\.mm-rv-scrim \{[^}]*animation/m); // only the first egg fades it in (MM-R62)
    expect(CSS).toMatch(/\.mm-reveal\.is-bought\.is-blur \.mm-rv-blur \{ transition: none; \}/);
    step(TUNE.introPauseMs, () => r.hero().classList.contains('is-silhouette') && !r.hero().hidden, 'silhouette');
    step(TUNE.shakePauseMs, () => r.hero().style.transform !== '', 'shake');
    step(TUNE.buildUpMs, () => r.onCue.mock.calls.length > 0, 'boom');
    step(TUNE.boomPauseMs, () => !r.hero().classList.contains('is-silhouette'), 'colour');
    step(TUNE.namePauseMs, () => !r.q('marble-reveal-name')!.classList.contains('is-pending'), 'name');
    expect(TUNE.namePauseMs).toBe(400); expect(TUNE.buttonPauseMs).toBe(400);
    step(TUNE.buttonPauseMs, () => !r.q('marble-reveal-equip')!.classList.contains('is-pending'), 'button');
    expect(r.q('marble-reveal-continue')!.classList.contains('is-in')).toBe(true);
    step(TUNE.performDelayMs, () => f.port.play.mock.calls.length > 0, 'fidget');
  });
  it('META3-R46 the egg flow takes the same pauses after the BOOM', () => {
    const r = open(skin);
    r.clock.advance(LAND);
    for (let i = 0; i < TAPS; i++) { r.tap(); r.clock.advance(SHAKE); }
    r.clock.advance(FX.preBoomMs + TUNE.boomPauseMs - 1);
    expect(r.onPop).not.toHaveBeenCalled();
    r.clock.advance(1);
    r.clock.advance(TUNE.namePauseMs - 1);
    expect(r.q('marble-reveal-name')!.classList.contains('is-pending')).toBe(true);
    r.clock.advance(1);
    expect(r.q('marble-reveal-name')!.classList.contains('is-pending')).toBe(false);
    r.clock.advance(TUNE.buttonPauseMs - 1);
    expect(r.q('marble-reveal-equip')!.classList.contains('is-pending')).toBe(true);
    r.clock.advance(1);
    expect(r.q('marble-reveal-equip')!.classList.contains('is-pending')).toBe(false);
    expect(r.q('marble-reveal-continue')!.classList.contains('is-in')).toBe(true);
  });
  it('META3-R48 the DOM dim and the canvas dim are one balance colour and alpha, and the screen is hidden for the whole reveal', () => {
    const f = fakeLive();
    const r = openSilhouette('rare', false, f.live);
    const c = TUNE.backdropColor;
    expect(r.q('marble-reveal')!.style.getPropertyValue('--mm-rv-dim')).toBe(`rgba(${(c >> 16) & 255}, ${(c >> 8) & 255}, ${c & 255}, ${TUNE.backdropAlpha})`);
    expect(CSS).toMatch(/\.mm-rv-scrim \{[^}]*background: var\(--mm-rv-dim\)/);
    expect(CSS).not.toMatch(/\.mm-rv-blur \{[^}]*background/); // no second darkness on top of the dim
    expect(CSS).toMatch(/\.is-reveal-cover > :not\(\.mm-reveal\) \{ visibility: hidden;/);
    r.clock.advance(PERFORM);
    expect(f.slots.at(-1)!.backdrop).toMatchObject({ dimColor: c, dimAlpha: TUNE.backdropAlpha });
    expect(r.host.classList.contains('is-reveal-cover')).toBe(true);
    const egg = open(skin);
    expect(egg.host.classList.contains('is-reveal-cover')).toBe(true); // from the landing beat on
    egg.tapOpen();
    expect(egg.host.classList.contains('is-reveal-cover')).toBe(true);
  });
  it.each([[393, 873], [360, 640]])('META3-R43 the RARE ribbon has one top for a bought skin and an egg at %ix%i', (w, h) => {
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(w);
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(h);
    try {
      const tops = [openSilhouette('rare', false, fakeLive().live), open(rareSkin)].map(r => r.q('marble-reveal')!.style.getPropertyValue('--mm-ribbon-top'));
      expect(tops).toEqual([`${TUNE.ribbonTopPx}px`, `${TUNE.ribbonTopPx}px`]);
      expect(CSS).toMatch(/\.mm-fx-ribbon \{[^}]*top: var\(--mm-ribbon-top, 104px\)/);
    } finally {
      width.mockRestore(); height.mockRestore();
    }
  });
  it('META3-R47 the DOM halo keeps its approved rules (the path without a live rig)', () => {
    const rule = (sel: string): string => CSS.split('\n').find(l => l.startsWith(sel + ' {'))?.replace(/ \/\*.*/, '') ?? '';
    expect(rule('.mm-reveal-halo')).toContain('position: absolute; inset: -25%; width: 150%; height: 150%; z-index: 3; border-radius: 50%; pointer-events: none; background: var(--egg-halo); animation: mm-halo-in 500ms ease-out 200ms both;');
    expect(rule('.mm-reveal-halo.is-rich')).toBe('.mm-reveal-halo.is-rich { inset: -54%; width: 208%; height: 208%; }');
    expect(rule('.mm-reveal-halo-rays')).toContain('position: absolute; inset: 0; background: repeating-conic-gradient(from 0deg, rgb(var(--egg-halo-ray) / 95%) 0 5deg, rgb(var(--egg-halo-ray) / 0%) 5deg 22.5deg); -webkit-mask-image: radial-gradient(circle, #000 14%, transparent 70%); mask-image: radial-gradient(circle, #000 14%, transparent 70%); animation: mm-halo-spin var(--mm-halo-ms, 12000ms) linear infinite;');
    // ECO-R22 the canvas draws the same colours once the rig is live
    for (const tier of ['common', 'rare', 'epic'] as const) {
      const css = /--egg-halo: radial-gradient\(circle, (.*?)\);/.exec(rule(`.is-tier-${tier}`))![1];
      expect(css, tier).toBe(REVEAL_TONES[tier].halo.map(([at, color]) => `${color} ${at === 0 ? '0' : `${Math.round(at * 100)}%`}`).join(', '));
    }
  });
  it('META3-R48 the rig box and the canvas layers share the portrait art centre, the same for a bought skin and an egg', () => {
    const rect = { left: 10, top: 20, width: 200, height: 200 } as DOMRect;
    const inImg = 200 * 0.93; // the measured art: x 7..121, y 14..114 of 128
    const box = { left: 10 + 7 + inImg * (7 / 128), top: 20 + 7 + inImg * (14 / 128), width: inImg * (114 / 128), height: inImg * (100 / 128) };
    const bought = fakeLive();
    const r = openSilhouette('rare', false, bought.live);
    vi.spyOn(r.hero(), 'getBoundingClientRect').mockReturnValue(rect);
    r.clock.advance(PERFORM);
    const slot = bought.slots.at(-1)!;
    const same = (got: object): void => { for (const [k, v] of Object.entries(box)) expect((got as Record<string, number>)[k]).toBeCloseTo(v, 6); };
    same(slot.readRect());
    expect(slot.backdrop).toMatchObject({ dimColor: TUNE.backdropColor, dimAlpha: TUNE.backdropAlpha });
    expect(TUNE.backdropAlpha).toBeGreaterThanOrEqual(0.96); // the background foliage must not show
    expect(slot.backdrop!.readRect().width).toBe(rect.width);
    expect(slot.backdrop!.layers.map(l => l.sizeFrac)).toEqual([2.2, 2.2, 2.08, 2.08]); // the two fans, the gold glow, its 16 rays
    expect(slot.backdrop!.layers[1]!.rpm).toBeLessThan(0);

    const egg = fakeLive();
    const host = document.createElement('div'); document.body.appendChild(host);
    const clock = new FakeClock();
    const h = openReveal({ host, card: skin, reduced: false, clock, t, splitMs: 500, haloSpinMs: FX.haloSpinMs, eggTapShakeMs: SHAKE, boomMs: FX.boomMs, eggIdleBobMs: 1800, eggTaps: TAPS, fx: FX, tune: TUNE, onSound: vi.fn(), live: egg.live, onCue: vi.fn(), onPop: vi.fn(), onCoins: vi.fn(), onEquip: vi.fn(), onClose: vi.fn() });
    vi.spyOn(host.querySelector<HTMLElement>('.mm-reveal-hero')!, 'getBoundingClientRect').mockReturnValue(rect);
    h.snapOpen(); // still landing: the egg idles
    host.querySelector<HTMLElement>('[data-qa="marble-reveal-egg-btn"]')!.click();
    h.snapOpen();
    clock.advance(TUNE.performDelayMs);
    same(egg.slots.at(-1)!.readRect());
    expect(egg.slots.at(-1)!.backdrop!.layers).toHaveLength(2); // common: one fan and the blue glow
    h.dispose();
  });
  it('META3-R50 the button is compact', () => {
    expect(CSS).toMatch(/\.mm-reveal \{ --mm-cta-h: 44px; --mm-cta-min-w: 128px; --mm-cta-max-w: 176px; \}/);
    const sel = '.d4-screen .mm-reveal .mm-reveal-equip.d4-cta.is-green';
    const rule = CSS.split('\n').find(l => l.startsWith(`${sel} {`))!;
    for (const d of ['box-sizing: border-box', 'min-height: var(--mm-cta-h)', ' height: var(--mm-cta-h)', 'padding: 0 22px', 'font-size: 17px']) expect(rule).toContain(d);
    const classes = (s: string): number => (s.match(/\./g) ?? []).length;
    const generic = '.d4-mystic .d4-cta.is-green'; // mystic.css, loaded after marble.css: the reveal rule must be strictly more specific
    expect(readFileSync('src/game/dom/styles/mystic.css', 'utf8')).toContain(`${generic} {`);
    expect(classes(sel)).toBeGreaterThan(classes(generic));
    const r = openBought();
    for (const cls of ['mm-reveal-equip', 'd4-cta']) expect(r.q('marble-reveal-equip')!.classList.contains(cls)).toBe(true);
  });
  it('META3-R43 the ribbon wrapper stays centred; only the band in it animates', () => {
    expect(CSS).toMatch(/\.mm-fx-ribbon \{[^}]*left: 50%;[^}]*transform: translateX\(-50%\); \}/);
    expect(CSS).not.toMatch(/\.mm-fx-ribbon \{[^}]*animation/);
    expect(CSS).toMatch(/\.mm-fx-ribbon-band \{[^}]*animation: mm-fx-ribbon /);
    expect(CSS).toMatch(/@keyframes mm-fx-ribbon \{ from \{ opacity: 0; transform: translateY\(-30%\) scale\(\.8\); \}/);
    const r = openBought('rare');
    r.clock.advance(TUNE.boomPauseMs);
    expect(r.q('marble-fx-ribbon')!.querySelector('img.mm-fx-ribbon-art')).not.toBeNull();
  });
  it('META3-R50 META3-R51 the button is the shared CTA and the hint blinks', () => {
    const r = openBought(); r.clock.advance(TUNE.boomPauseMs + TUNE.namePauseMs + TUNE.buttonPauseMs);
    for (const cls of ['d4-btn', 'd4-btn--green', 'd4-btn--cta', 'd4-cta', 'is-green']) expect(r.q('marble-reveal-equip')!.classList.contains(cls)).toBe(true);
    expect(r.q('marble-reveal-continue')!.classList.contains('is-blink')).toBe(true);
    expect(CSS).toMatch(/\.mm-reveal-continue\.is-in\.is-blink \{ animation: mm-hint-blink 1200ms ease-in-out infinite; \}/);
  });
  it('META3-R52 skinGet fires once at the reveal and skinVoice follows with the skin id, also after a skip', () => {
    for (const skip of [false, true]) {
      const r = openSilhouette();
      expect(r.onSound).not.toHaveBeenCalled();
      if (skip) { r.q('marble-reveal')!.click(); r.q('marble-reveal')!.click(); } // skip the build-up, then the burst
      else r.clock.advance(BUILD + TUNE.boomPauseMs);
      expect(r.onSound.mock.calls).toEqual([['skinGet', 'ginger']]);
      r.clock.advance(TUNE.voiceDelayMs);
      r.clock.advance(5000);
      expect(r.onSound.mock.calls).toEqual([['skinGet', 'ginger'], ['skinVoice', 'ginger']]);
      r.h.dispose();
    }
  });
  it('SKV-R5 leaving before the voice plays it at once, exactly once; a disposed reveal stays silent', () => {
    const r = openSilhouette();
    r.clock.advance(BUILD + TUNE.boomPauseMs + TUNE.namePauseMs + TUNE.buttonPauseMs);
    expect(r.onSound.mock.calls).toEqual([['skinGet', 'ginger']]);
    r.q('marble-reveal')!.click();
    expect(r.onSound.mock.calls).toEqual([['skinGet', 'ginger'], ['skinVoice', 'ginger']]);
    r.clock.advance(5000);
    expect(r.onSound).toHaveBeenCalledTimes(2);
    const d = openSilhouette();
    d.clock.advance(BUILD + TUNE.boomPauseMs);
    d.h.dispose(); d.clock.advance(5000);
    expect(d.onSound.mock.calls).toEqual([['skinGet', 'ginger']]);
  });
  it('META3-R46 META3-R48 META3-R51 Reduce Motion: no shake, no rig, static rays and hint', () => {
    const f = fakeLive();
    const r = openSilhouette('rare', true, f.live);
    r.clock.advance(PERFORM);
    expect(r.hero().style.transform).toBe('');
    expect(f.port.play).not.toHaveBeenCalled();
    expect(f.slots.filter(s => s !== null)).toEqual([]);
    expect(r.host.querySelector('.is-spinning')).toBeNull();
    expect(r.q('marble-reveal-continue')!.classList.contains('is-blink')).toBe(false);
    expect(r.onSound).toHaveBeenCalledWith('skinGet', 'ginger');
  });
  it('META3-R41 Reduce Motion: the final state at once, no VFX', () => {
    const r = openBought('common', true);
    expect(r.host.querySelectorAll('[data-qa^="marble-fx"]')).toHaveLength(0);
    expect(r.q('marble-reveal-continue')?.classList.contains('is-in')).toBe(true);
    r.q('marble-reveal')!.click(); r.clock.advance(FX.closeFadeMs);
    expect(r.onClose).toHaveBeenCalledTimes(1);
  });
});
