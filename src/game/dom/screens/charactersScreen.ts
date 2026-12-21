// D4-P3-R1 Characters DOM screen over charactersView (MEC-011-R14..R21). Pure: no Phaser.
import { isSkinId, setActiveSkin, skinHalo, type SkinId } from '../../art/skins';
import { charactersView } from '../../flow/charactersView';
import { isReducedMotion, shakeDenied, staggerEnter } from '../animate';
import { systemClock } from '../clock';
import { burstConfetti } from '../confetti';
import { createHeroStage, skinPortraitUrl } from '../heroStage';
import { icon } from '../icons';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { mysticPageTitleSvg } from '../mysticIcons';
import type { ScreenRender } from '../uiBridge';
import { coinPill, ctaButton, el, rarityChipClass } from './screenParts';

/** SKA-W1-R2 the Characters stage halo now lives in the skins.list entry (src/game/art/skins.ts); re-exported for current importers. */
export { skinHalo };

// D4-P3-R1 Characters DOM screen over charactersView (MEC-011-R14..R21).
export const charactersScreen: ScreenRender = (root, ctx) => {
  const { bridge, debug, clock } = ctx;
  const { session, synth, t } = bridge;
  const eq = session.skinsModel().equipped;
  let preview: SkinId = isSkinId(eq) ? eq : 'snake';
  const confettiDisposers: (() => void)[] = [];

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
  if (debug) {
    const dbg = el('button', 'd4-btn d4-btn--gold d4-debug-pill', {
      type: 'button',
      'data-qa': 'chars-debug-coins',
      'aria-label': 'Add debug coins',
    });
    dbg.textContent = t('characters.debugCoins', { n: 500 });
    dbg.addEventListener('click', () => {
      session.debugAddCoins();
      synth.play('uiTap');
      render();
    });
    coinsWrap.appendChild(dbg);
  }
  top.append(spacer, title, coinsWrap);

  // Adaptive Showcase Stage
  const stage = el('section', 'd4-chars-stage', { 'data-qa': 'chars-stage' });
  const halo = el('div', 'd4-chars-halo');
  const heroWrap = el('div', 'd4-chars-hero-wrap');
  const silhouette = el('img', 'd4-chars-silhouette', { 'data-qa': 'chars-silhouette', alt: '', draggable: 'false' }) as HTMLImageElement; // META3-R11 locked preview: the shadow only
  silhouette.hidden = true;
  const feetFrac = bridge.balance?.ui.snakeRig.metaFeetFrac;
  if (feetFrac !== undefined) heroWrap.style.setProperty('--ped-feet-gap', `${(1 - feetFrac) * 100}%`); // META3-R27 the DOM pedestal top edge sits on the rig feet line at every slot height
  stage.append(halo, heroWrap, silhouette);
  const hero = createHeroStage(heroWrap, { skin: preview, mode: 'portrait', clock });
  // ANIM-SNAKE-R11 sync Characters hero slot to MetaBgScene snake rig (idle / poke / celebrate / denied).
  const syncMetaHero = (): void => {
    bridge.metaHero?.setSlot({ skin: preview, readRect: () => hero.el.getBoundingClientRect() });
  };
  // SKA-R13 load only the focused skin's rig, after previewDebounceMs with no further taps; the static head shows until rigReady.
  const loadDebounceMs = bridge.balance?.skinAnim.load.previewDebounceMs ?? 0;
  const timers = clock ?? systemClock;
  let loadTimer: number | null = null;
  const scheduleRigLoad = (id: SkinId): void => {
    if (loadTimer !== null) timers.clearTimeout(loadTimer);
    loadTimer = timers.setTimeout(() => { loadTimer = null; bridge.metaHero?.load?.(id); }, loadDebounceMs);
  };
  hero.el.addEventListener('pointerdown', () => {
    synth.play('uiTap');
    bridge.metaHero?.play('poke');
  });

  // Identity Block (clean name + rarity + one trait line)
  const identity = el('div', 'd4-chars-identity');
  const idRow = el('div', 'd4-chars-id-row');
  const nameEl = el('span', 'd4-chars-name', { 'data-qa': 'chars-name' });
  const rarityEl = el('span', 'd4-chip', { 'data-qa': 'chars-rarity' });
  idRow.append(nameEl, rarityEl);
  const traitEl = el('div', 'd4-chars-trait', { 'data-qa': 'chars-trait' }); // META3-R11 a trait line for owned rare skins only
  identity.append(idRow, traitEl);

  // META3-R9 the tray: a scrolling 4-column grid of avatar-only tiles
  const tray = el('section', 'd4-chars-tray', { 'data-qa': 'chars-tray' });
  const trayHead = el('div', 'd4-chars-tray-head');
  const countEl = el('span', 'd4-chars-count', { 'data-qa': 'chars-count' });
  trayHead.appendChild(countEl);
  const grid = el('div', 'd4-chars-grid', { 'data-cols': '4' });
  const scroller = el('div', 'd4-chars-scroll', { 'data-qa': 'chars-scroll' }); // META3-R9 only the grid scrolls; the counter header stays put
  scroller.appendChild(grid);
  tray.append(trayHead, scroller);
  const rarityOf = new Map(session.skinsModel().skins.map(s => [s.id, s.rarity]));
  const tileBtns = new Map<SkinId, HTMLButtonElement>();
  const initial = charactersView(session.skinsModel(), preview);
  for (const tok of initial.tokens) {
    if (!isSkinId(tok.id)) continue;
    const id = tok.id;
    const btn = el('button', 'd4-tile', {
      type: 'button',
      'data-qa': `chars-token-${id}`,
      'aria-label': t(`skin.${id}.name`),
    });
    if (rarityOf.get(id) === 'rare') btn.classList.add('is-rare'); // META3-R10
    const badge = el('span', 'd4-tile-badge');
    const thumb = el('span', 'd4-tile-thumb');
    thumb.appendChild(el('img', 'd4-tile-img', { src: skinPortraitUrl(id), alt: '', decoding: 'async', draggable: 'false' }));
    const lock = el('span', 'd4-tile-lock', { 'aria-hidden': 'true' }); // META3-R10 muted lock glyph, shown on locked tiles only
    lock.innerHTML = icon('lock', { size: 12 });
    btn.append(badge, thumb, lock);
    btn.addEventListener('click', () => {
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
      if (!isReducedMotion(screen)) {
        heroWrap.classList.remove('is-swap');
        void heroWrap.offsetWidth;
        heroWrap.classList.add('is-swap');
        btn.classList.remove('is-pop');
        void btn.offsetWidth;
        btn.classList.add('is-pop');
      }
      render();
    });
    tileBtns.set(id, btn);
    grid.appendChild(btn);
  }
  const soonBtn = el('button', 'd4-tile is-soon', {
    type: 'button',
    'data-qa': 'chars-token-soon',
    'aria-label': t('characters.soon'),
    disabled: '',
  });
  const soonQ = el('span', 'd4-tile-thumb');
  soonQ.textContent = '?';
  soonBtn.append(soonQ);
  grid.appendChild(soonBtn);

  // Footer CTA
  const footer = el('footer', 'd4-chars-footer');
  let actionBtn: HTMLButtonElement | null = null;

  screen.append(top, stage, identity, footer, tray); // META3-R7 the action sits under the preview, the tray last
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);

  const onAction = (): void => {
    const v = charactersView(session.skinsModel(), preview);
    if (v.action.kind === 'equipped') return; // META3-R8 the badge is not a button
    if (v.action.kind === 'buy') {
      if (session.buySkin(v.preview).ok) {
        setActiveSkin(v.preview);
        syncMetaHero();
        scheduleRigLoad(v.preview as SkinId);
        synth.play('unlock');
        hero.react('celebrate');
        bridge.metaHero?.play('celebrate');
        const r = stage.getBoundingClientRect();
        confettiDisposers.push(burstConfetti(stage, r.width / 2 || 160, r.height / 2 || 100));
        render();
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
    if (v.locked) silhouette.src = skinPortraitUrl(preview);
    countEl.textContent = t('characters.count', { owned: v.ownedCount, total: v.total });
    traitEl.textContent = !v.locked && v.rarity === 'rare' ? v.perk : '';
    traitEl.hidden = !traitEl.textContent;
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
    const ic = a.kind === 'equipped' ? 'check' : a.kind === 'need' ? 'lock' : a.kind === 'buy' ? 'coin' : undefined;
    footer.innerHTML = '';
    actionBtn = ctaButton('chars-action', label, tone, onAction, ic);
    if (a.kind === 'buy') actionBtn.querySelector('svg')?.replaceWith(el('i', 'd4-chars-buy-coin', { 'aria-hidden': 'true' })); // same coin as the top bar pill
    if (a.kind === 'equipped') {
      actionBtn.classList.add('is-equipped-badge');
      actionBtn.setAttribute('aria-disabled', 'true');
    }
    footer.appendChild(actionBtn);
    bridge.refreshNav?.(); // NAV-R3 / NAV-R7 the shared pills and the Skin dot follow buys and debug coins
  };

  render();
  syncMetaHero();
  const cancelStagger = staggerEnter(screen, { clock });

  return () => {
    if (loadTimer !== null) timers.clearTimeout(loadTimer);
    cancelStagger();
    coins.cancel();
    bridge.metaHero?.setSlot(null);
    hero.destroy();
    for (const d of confettiDisposers) d();
    disposeBackdrop();
    screen.remove();
  };
};
