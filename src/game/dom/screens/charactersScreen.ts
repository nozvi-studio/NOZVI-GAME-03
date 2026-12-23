// D4-P3-R1 Characters DOM screen over charactersView (MEC-011-R14..R21). Pure: no Phaser.
import { SILHOUETTE_MARGIN, portraitTransform } from '../../art/headFit';
import { skinAssetUrl } from '../../art/skinAssets';
import { cssColorToInt, PEDESTAL_TINT_FALLBACK } from '../../art/cssColor';
import { isSkinId, setActiveSkin, skinHalo, type SkinId } from '../../art/skins';
import { charactersView } from '../../flow/charactersView';
import { isReducedMotion, shakeDenied, staggerEnter } from '../animate';
import { systemClock } from '../clock';
import { createHeroStage } from '../heroStage';
import { icon } from '../icons';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { mysticPageTitleSvg } from '../mysticIcons';
import type { ScreenRender } from '../uiBridge';
import { coinPill, ctaButton, el, rarityChipClass } from './screenParts';
import { openSkinReveal, type RevealHandle } from './skinReveal';
import type { SkinRarity } from '../../../meta';

/** SKA-W1-R2 the Characters stage halo now lives in the skins.list entry (src/game/art/skins.ts); re-exported for current importers. */
export { skinHalo };

// D4-P3-R1 Characters DOM screen over charactersView (MEC-011-R14..R21).
export const charactersScreen: ScreenRender = (root, ctx) => {
  const { bridge, clock } = ctx;
  const { session, synth, t } = bridge;
  const eq = session.skinsModel().equipped;
  let preview: SkinId = isSkinId(eq) ? eq : 'snake';
  let reveal: RevealHandle | null = null; // META3-R41

  const screen = el('div', 'd4-screen d4-chars d4-backdrop-pattern');

  // Top bar + Title
  const top = el('header', 'd4-chars-top');
  const spacer = el('span', 'd4-nav-spacer', { 'aria-hidden': 'true' }); // NAV-R7 no Back: the dock Skin tab is the way out, the spacer keeps the header grid
  const title = el('h1', 'd4-chars-title d4-mystic-title-wrap');
  const titleSr = el('span', 'd4-sr-only', { 'data-qa': 'chars-title' });
  titleSr.textContent = t('characters.title');
  title.innerHTML = mysticPageTitleSvg(t('characters.title'));
  title.appendChild(titleSr);
  const coinsWrap = el('div', 'd4-chars-coins-wrap');
  const coins = coinPill('chars-coins', session.skinsModel().coins);
  coinsWrap.appendChild(coins.el);
  top.append(spacer, title, coinsWrap);

  // Adaptive Showcase Stage
  const stage = el('section', 'd4-chars-stage', { 'data-qa': 'chars-stage' });
  const halo = el('div', 'd4-chars-halo');
  const heroWrap = el('div', 'd4-chars-hero-wrap');
  const silhouette = el('img', 'd4-chars-silhouette', { 'data-qa': 'chars-silhouette', alt: '', draggable: 'false' }) as HTMLImageElement; // META3-R11 locked preview: the shadow only
  silhouette.hidden = true;
  const rigTuning = bridge.balance?.ui.snakeRig;
  const feetFrac = rigTuning?.metaFeetFrac;
  if (feetFrac !== undefined) heroWrap.style.setProperty('--ped-feet-gap', `${(1 - feetFrac) * 100}%`); // META3-R27 the DOM pedestal top edge sits on the rig feet line at every slot height
  const overlapFrac = rigTuning?.metaPedestalOverlapFrac;
  if (overlapFrac !== undefined) heroWrap.style.setProperty('--ped-overlap', `${overlapFrac * 100}%`); // META3-R38 the head covers the pedestal's top corner
  const arrow = (dir: 'prev' | 'next'): HTMLButtonElement => { // META3-R29 small round arrow under the roster strip
    const b = el('button', `d4-chars-arrow is-${dir}`, { type: 'button', 'data-qa': `chars-${dir}`, 'aria-label': t(`characters.${dir}`) });
    b.innerHTML = icon('back', { size: 18 });
    return b;
  };
  const prevBtn = arrow('prev');
  const nextBtn = arrow('next');
  stage.append(halo, heroWrap, silhouette);
  const hero = createHeroStage(heroWrap, { skin: preview, mode: 'portrait', clock, head: rigTuning?.heads.skins });
  // ANIM-SNAKE-R11 sync Characters hero slot to MetaBgScene snake rig (idle / poke / celebrate / denied).
  const syncMetaHero = (): void => {
    bridge.metaHero?.setSlot({
      skin: preview,
      readRect: () => hero.el.getBoundingClientRect(),
      fit: rigTuning?.heads.skins, // HEAD-R1
      readPedestalTint: () => cssColorToInt(getComputedStyle(stage).getPropertyValue('--halo')) ?? PEDESTAL_TINT_FALLBACK, // META3-R38 the canvas pedestal wears the skin halo
    });
  };
  // SKA-R13 load only the focused skin's rig, after previewDebounceMs with no further taps; the static head shows until rigReady.
  const loadDebounceMs = bridge.balance?.skinAnim.load.previewDebounceMs ?? 0;
  const timers = clock ?? systemClock;
  let loadTimer: number | null = null;
  const scheduleRigLoad = (id: SkinId): void => {
    if (loadTimer !== null) timers.clearTimeout(loadTimer);
    loadTimer = timers.setTimeout(() => { loadTimer = null; bridge.metaHero?.load?.(id); }, loadDebounceMs);
  };
  let heroDown = false; // META3-R28 the poke fires on pointerup of a real tap, never at the start of a swipe
  hero.el.addEventListener('pointerdown', () => { heroDown = true; });

  // Identity Block (clean name + rarity + one trait line)
  const identity = el('div', 'd4-chars-identity');
  const idRow = el('div', 'd4-chars-id-row');
  const nameEl = el('span', 'd4-chars-name', { 'data-qa': 'chars-name' });
  const rarityEl = el('span', 'd4-chip', { 'data-qa': 'chars-rarity' });
  idRow.append(nameEl, rarityEl);
  identity.append(idRow); // META3-R36 no trait line under the name

  // META3-R9 the tray: a scrolling 4-column grid of avatar-only tiles
  const tray = el('section', 'd4-chars-tray', { 'data-qa': 'chars-tray' });
  const countEl = el('span', 'd4-chars-count', { 'data-qa': 'chars-count' }); // META3-R35 small, absolutely placed in the tray's top-right corner
  const grid = el('div', 'd4-chars-grid', { 'data-layout': 'strip' }); // META3-R30 two rows scrolling sideways together, filled column by column
  const scroller = el('div', 'd4-chars-scroll', { 'data-qa': 'chars-scroll' }); // META3-R9 only the grid scrolls; the counter header stays put
  scroller.appendChild(grid);
  tray.append(scroller, countEl, prevBtn, nextBtn); // META3-R32 the arrows sit on the frame's left / right edges, centred between the rows
  const order: SkinId[] = [];
  const rarityOf = new Map(session.skinsModel().skins.map(s => [s.id, s.rarity]));
  const tileBtns = new Map<SkinId, HTMLButtonElement>();
  const dtCfg = bridge.balance?.ui.doubleTap;
  let lastTap: { id: SkinId; t: number; x: number; y: number } | null = null; // META3-R37
  let lastPointerUp = { x: 0, y: 0 };
  const initial = charactersView(session.skinsModel(), preview);
  for (const tok of initial.tokens) {
    if (!isSkinId(tok.id)) continue;
    const id = tok.id;
    order.push(id);
    const btn = el('button', 'd4-tile', {
      type: 'button',
      'data-qa': `chars-token-${id}`,
      'aria-label': t(`skin.${id}.name`),
    });
    const r = rarityOf.get(id);
    btn.classList.add(`is-tier-${r === 'rare' || r === 'epic' ? r : 'common'}`); // META3-R33 tier border: default + common green, rare purple, epic gold
    const badge = el('span', 'd4-tile-badge');
    const thumb = el('span', 'd4-tile-thumb');
    thumb.appendChild(el('img', 'd4-tile-img', { alt: '', decoding: 'async', draggable: 'false' }));
    const lock = el('span', 'd4-tile-lock', { 'aria-hidden': 'true' }); // META3-R10 muted lock glyph, shown on locked tiles only
    lock.innerHTML = icon('lock', { size: 12 });
    btn.append(badge, thumb, lock);
    btn.addEventListener('click', () => {
      const now = timers.now();
      const prev = lastTap;
      lastTap = { id, t: now, x: lastPointerUp.x, y: lastPointerUp.y };
      select(id);
      if (!dtCfg) return;
      // META3-R37 two taps on the same tile within ui.doubleTap.windowMs (touch-safe; dblclick below covers a mouse) equip an owned skin
      if (prev && prev.id === id && now - prev.t <= dtCfg.windowMs && Math.hypot(lastPointerUp.x - prev.x, lastPointerUp.y - prev.y) <= dtCfg.tapMaxMovePx) {
        lastTap = null;
        equipOwned(id);
      }
    });
    btn.addEventListener('pointerup', e => { lastPointerUp = { x: e.clientX, y: e.clientY }; });
    btn.addEventListener('dblclick', () => { lastTap = null; select(id); equipOwned(id); });
    tileBtns.set(id, btn);
    grid.appendChild(btn);
  }
  const soonBtn = el('button', 'd4-tile is-soon', {
    type: 'button',
    'data-qa': 'chars-token-soon',
    'aria-label': t('characters.soon'),
    disabled: '',
  });
  soonBtn.textContent = t('characters.soon'); // META3-R31 a recessed "Soon" card, not a dashed outline
  grid.appendChild(soonBtn);

  // META3-R37 double tap / double click on an OWNED tile equips it (same path as the EQUIP button); a locked tile only selects.
  const equipOwned = (id: SkinId): void => {
    const v = charactersView(session.skinsModel(), id);
    if (v.locked || v.action.kind !== 'equip') return; // locked: no purchase; already equipped: nothing to do
    if (session.equipSkin(id)) {
      setActiveSkin(id);
      synth.play('uiTap');
      render();
    }
  };

  // META3-R28 one selection path for tile taps, swipes, arrows and keys.
  const select = (id: SkinId): void => {
    if (preview === id) return;
    preview = id;
    synth.play('uiTap');
    hero.setSkin(id); // stays in sync (hidden by CSS while locked) so the denied reaction still has a target
    if (charactersView(session.skinsModel(), id).locked) {
      bridge.metaHero?.setSlot(null); // META3-R11 a locked skin is a silhouette: no rig on the stage
    } else {
      syncMetaHero();
      scheduleRigLoad(id);
    }
    const btn = tileBtns.get(id);
    const calm = isReducedMotion(screen);
    if (!calm) {
      heroWrap.classList.remove('is-swap');
      void heroWrap.offsetWidth;
      heroWrap.classList.add('is-swap');
      if (btn) {
        btn.classList.remove('is-pop');
        void btn.offsetWidth;
        btn.classList.add('is-pop');
      }
    }
    if (btn && typeof scroller.scrollTo === 'function') { // keep the selected tile centred in the strip
      const tr = btn.getBoundingClientRect();
      const sr = scroller.getBoundingClientRect();
      scroller.scrollTo({ left: tr.left - sr.left + scroller.scrollLeft - (scroller.clientWidth - tr.width) / 2, behavior: calm ? 'auto' : 'smooth' });
    }
    render();
  };
  const step = (dir: -1 | 1): void => {
    const next = order[order.indexOf(preview) + dir];
    if (next) select(next); // no wrap-around
  };
  // META3-R29 (owner 2026-12-21) arrows page the list: scroll the strip one page (visible width minus one column), selection untouched.
  const columnWidth = (): number => {
    const tiles = [...tileBtns.values()];
    const a = tiles[0]?.getBoundingClientRect();
    const c = tiles[2]?.getBoundingClientRect(); // the strip fills two rows column by column, so tile 2 starts the next column
    const pitch = a && c ? c.left - a.left : 0;
    return pitch > 0 ? pitch : (a?.width ?? 0);
  };
  const syncArrows = (): void => {
    const max = scroller.scrollWidth - scroller.clientWidth;
    for (const [b, dis] of [[prevBtn, scroller.scrollLeft <= 1], [nextBtn, scroller.scrollLeft >= max - 1]] as const) {
      b.setAttribute('aria-disabled', String(dis));
      b.classList.toggle('is-disabled', dis);
    }
  };
  const page = (dir: -1 | 1): void => {
    const col = columnWidth();
    const max = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    if (col > 0 && typeof scroller.scrollTo === 'function') {
      const cols = Math.max(1, Math.floor((scroller.clientWidth - col) / col));
      const left = Math.min(max, Math.max(0, scroller.scrollLeft + dir * cols * col));
      scroller.scrollTo({ left, behavior: isReducedMotion(screen) ? 'auto' : 'smooth' });
    }
    syncArrows();
  };
  prevBtn.addEventListener('click', () => page(-1));
  nextBtn.addEventListener('click', () => page(1));
  scroller.addEventListener('scroll', syncArrows, { passive: true });
  // META3-R28 horizontal swipe on the stage; a tap (small move) is left to the hero poke.
  const swipeMin = bridge.balance?.ui.chars.swipeMinPx;
  let swipeFrom: { x: number; y: number } | null = null;
  stage.addEventListener('pointerdown', e => { swipeFrom = { x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointercancel', () => { swipeFrom = null; heroDown = false; });
  stage.addEventListener('pointerup', e => {
    const from = swipeFrom;
    const onHero = heroDown;
    swipeFrom = null;
    heroDown = false;
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (swipeMin !== undefined && Math.abs(dx) >= swipeMin && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
    else if (onHero && Math.hypot(dx, dy) < (swipeMin ?? Infinity)) {
      if (charactersView(session.skinsModel(), preview).locked) synth.play('uiTap'); // SKV-R3 a locked skin keeps its voice secret
      else synth.play('skinVoice', preview, 'uiTap'); // SKV-R2
      bridge.metaHero?.play('poke');
    }
  });
  // META3-R29 ArrowLeft / ArrowRight (not while typing in a field or a listbox).
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const tgt = e.target as Element | null;
    if (tgt?.closest?.('input, textarea, select, [role="listbox"]')) return;
    if (reveal || bridge.overlays.isModalOpen()) return;
    step(e.key === 'ArrowRight' ? 1 : -1);
  };
  document.addEventListener('keydown', onKey);

  // Footer CTA
  const footer = el('footer', 'd4-chars-footer');
  let actionBtn: HTMLButtonElement | null = null;

  screen.append(top, stage, identity, footer, tray); // META3-R7 the action sits under the preview, the strip last
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);

  // META3-R41 the shared reveal starts at the BOOM, after the buy is saved and rendered; an owned skin never comes here.
  const setRevealing = (on: boolean): void => {
    for (const n of [top, stage, identity, footer, tray]) n.inert = on;
    bridge.setNavBusy?.(on); // the dock and its pills hide under the reveal
  };
  const playReveal = (skinId: SkinId, rarity: SkinRarity): void => {
    const m = bridge.balance?.ui.marble;
    if (!m) return;
    setRevealing(true);
    reveal = openSkinReveal({
      host: screen, skinId, rarity, reduced: isReducedMotion(screen), clock: timers, t,
      haloSpinMs: m.haloSpinMs, boomMs: m.boomMs, eggTapShakeMs: m.eggTapShakeMs, eggTaps: m.eggTaps, fx: m,
      onCue: cue => synth.play(cue),
      tune: bridge.balance!.ui.skinReveal, onSound: (cue, id) => synth.play(cue, cue === 'skinGet' ? rarity : id), // META3-R46 / R52, SKV-R4 one sting per tier
      onShake: on => { if (on) synth.play('skinShake'); else synth.stop?.('skinShake'); }, // SKV-R15
      live: bridge.metaHero && { port: bridge.metaHero, restore: () => { // META3-R48 the stage slot comes back
        if (charactersView(session.skinsModel(), preview).locked) bridge.metaHero?.setSlot(null);
        else syncMetaHero();
      } },
      onClose: () => {
        reveal = null;
        setRevealing(false);
        actionBtn?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      },
    });
  };

  const onAction = (): void => {
    const v = charactersView(session.skinsModel(), preview);
    if (v.action.kind === 'equipped') return; // META3-R8 the badge is not a button
    if (v.action.kind === 'buy') {
      if (session.buySkin(v.preview).ok) {
        setActiveSkin(v.preview);
        syncMetaHero();
        scheduleRigLoad(v.preview as SkinId);
        hero.react('celebrate');
        bridge.metaHero?.play('celebrate');
        render();
        playReveal(v.preview as SkinId, v.rarity);
      }
      return;
    }
    if (v.action.kind === 'equip') {
      if (session.equipSkin(v.preview)) {
        setActiveSkin(v.preview);
        synth.play('uiTap');
        render();
      }
      return;
    }
    if (v.action.kind === 'need') {
      synth.play('nope');
      if (actionBtn) shakeDenied(actionBtn, clock);
      hero.react('denied');
      bridge.metaHero?.play('denied');
    }
  };

  const render = (): void => {
    const v = charactersView(session.skinsModel(), preview);
    coins.set(v.coins, clock);
    stage.style.setProperty('--halo', skinHalo(preview));
    nameEl.textContent = v.locked ? t('characters.unknown') : v.name;
    stage.classList.toggle('is-locked', v.locked);
    silhouette.hidden = !v.locked;
    if (v.locked) { // HEAD-R3 ready-made shape and glow, same size rule as the live head
      silhouette.src = skinAssetUrl(preview, 'silhouette');
      if (rigTuning) silhouette.style.transform = `translate(-50%, -50%) ${portraitTransform(preview, rigTuning.heads.skins, SILHOUETTE_MARGIN)}`;
    }
    countEl.textContent = t('characters.count', { owned: v.ownedCount, total: v.total });
    syncArrows(); // META3-R29 the arrows follow the strip's scroll position, not the selection
    rarityEl.className = rarityChipClass(v.rarity);
    rarityEl.textContent = t(`rarity.${v.rarity}`);
    rarityEl.hidden = v.rarity === 'default'; // META3-R26 no "Default" chip

    for (const tok of v.tokens) {
      if (!isSkinId(tok.id)) continue;
      const btn = tileBtns.get(tok.id);
      if (!btn) continue;
      btn.classList.toggle('is-selected', tok.selected);
      btn.setAttribute('aria-pressed', String(tok.selected));
      const badge = btn.querySelector('.d4-tile-badge') as HTMLElement;
      btn.classList.toggle('is-equipped', tok.state === 'equipped');
      btn.classList.toggle('is-owned', tok.state !== 'locked');
      btn.classList.toggle('is-locked', tok.state === 'locked');
      const src = skinAssetUrl(tok.id, tok.state === 'locked' ? 'thumbLocked' : 'thumb'), tileImg = btn.querySelector('.d4-tile-img')!; // HEAD-R3
      if (tileImg.getAttribute('src') !== src) tileImg.setAttribute('src', src);
      badge.className = 'd4-tile-badge is-equipped';
      badge.innerHTML = tok.state === 'equipped' ? icon('check', { size: 11 }) : '';
      badge.style.display = tok.state === 'equipped' ? '' : 'none';
    }

    const a = v.action;
    const label = a.kind === 'equipped' ? t('characters.equipped')
      : a.kind === 'equip' ? t('characters.equip')
        : a.kind === 'buy' ? t('characters.buy', { n: a.price })
          : t('characters.need', { n: a.missing });
    const tone = a.kind === 'buy' || a.kind === 'equip' ? 'green' : 'flat';
    const ic = a.kind === 'equipped' ? 'check' : a.kind === 'buy' || a.kind === 'need' ? 'coin' : undefined;
    footer.innerHTML = '';
    actionBtn = ctaButton('chars-action', label, tone, onAction, ic);
    if (a.kind === 'buy' || a.kind === 'need') actionBtn.querySelector('svg')?.replaceWith(el('i', 'd4-chars-buy-coin', { 'aria-hidden': 'true' })); // same coin as the top bar pill (META3-R31 also on the locked NEED button)
    if (a.kind === 'need') actionBtn.classList.add('is-need'); // META3-R31 dark-teal, not light grey
    if (a.kind === 'equipped') {
      actionBtn.classList.add('is-equipped-badge');
      actionBtn.setAttribute('aria-disabled', 'true');
    }
    footer.appendChild(actionBtn);
    bridge.refreshNav?.(); // NAV-R3 / NAV-R7 the shared pills and the Skin dot follow buys
  };

  render();
  syncMetaHero();
  const rafArrows = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(syncArrows) : 0; // after layout on mount
  const cancelStagger = staggerEnter(screen, { clock });

  return () => {
    if (loadTimer !== null) timers.clearTimeout(loadTimer);
    document.removeEventListener('keydown', onKey);
    scroller.removeEventListener('scroll', syncArrows);
    if (rafArrows && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(rafArrows);
    cancelStagger();
    coins.cancel();
    bridge.metaHero?.setSlot(null);
    hero.destroy();
    if (reveal) { reveal.dispose(); reveal = null; setRevealing(false); }
    disposeBackdrop();
    screen.remove();
  };
};
