// D4-P3-R2 NAV-R4 simplified Home: logo + hero; PLAY and the meta buttons moved to the bottom dock. Pure: no Phaser.
import { activeSkin } from '../../art/skins';
import { debugStartLevel } from '../../flow/debugFlag';
import { homeView } from '../../flow/homeModel';
import { staggerEnter } from '../animate';
import { systemClock } from '../clock';
import { createHeroStage } from '../heroStage';
import { mountMysticBackdrop } from '../mysticBackdrop';
import type { ScreenRender } from '../uiBridge';
import { el } from './screenParts';

/** LOGO-R3 derived Home / Loading logo (static fallback of the rig). */
const HOME_LOGO_URL = '/ui/logo/logo.webp';

export interface HomeScreenDeps {
  debugLevel?: () => number | null;
  exportLog?: (json: string) => Promise<void>;
  onInstallSummarize?: () => void;
}

export function createHomeScreen(deps: HomeScreenDeps = {}): ScreenRender {
  // D4-P3-R2 simplified Home: PLAY only (owner ruling 2026-11-23).
  return (root, ctx) => {
    const { bridge, debug, clock = systemClock } = ctx;
    const { session, synth, t } = bridge;
    const m = session.homeModel();
    const v = homeView(m);
    const skins = session.skinsModel();

    const screen = el('div', 'd4-screen d4-home d4-backdrop-pattern');

    // Top bar
    const top = el('div', 'd4-home-top');
    let fallbackBox: HTMLTextAreaElement | null = null;
    if (debug) {
      deps.onInstallSummarize?.();
      const expBtn = el('button', 'd4-btn d4-btn--neutral d4-debug-pill', {
        type: 'button',
        'data-qa': 'home-export',
        'aria-label': t('home.exportLog'),
      });
      expBtn.textContent = t('home.exportLog');
      expBtn.addEventListener('click', () => {
        const json = session.exportLog();
        const showDone = (): void => {
          const toast = el('div', 'd4-chip d4-chip--green d4-home-export-toast', { 'data-qa': 'home-export-done' });
          toast.textContent = t('home.exportDone');
          screen.appendChild(toast);
        };
        const fallback = (): void => {
          fallbackBox?.remove();
          fallbackBox = el('textarea');
          fallbackBox.value = json;
          fallbackBox.readOnly = true;
          fallbackBox.addEventListener('blur', () => { fallbackBox?.remove(); fallbackBox = null; });
          screen.appendChild(fallbackBox);
          fallbackBox.focus();
          fallbackBox.select();
        };
        if (deps.exportLog) {
          void deps.exportLog(json).then(showDone, fallback);
        } else if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(json).then(showDone, fallback);
        } else {
          fallback();
        }
      });
      top.appendChild(expBtn);
    }

    // Wordmark (chunky rounded-stroke SVG matching main-menu.png)
    const wordmark = el('div', 'd4-home-wordmark');
    // I18N-R2 The brand wordmark stays English in every locale, including debug pseudo-localization.
    // RENAME-R4 the Home logo is the shared "Mango & Snake" logo image (same file as the loading screen, already cached at boot).
    // LOGO-R3 fixed 2:1 slot (stable box for the rig) holding the static logo image.
    const logoSlot = el('div', 'd4-home-logo-slot', { 'data-qa': 'home-logo-slot', role: 'img', 'aria-label': t('text.header') }); // LOGO-R7 the slot carries the name while the rig hides the img
    logoSlot.appendChild(el('img', 'd4-home-logo', { src: HOME_LOGO_URL, alt: '', 'aria-hidden': 'true', 'data-qa': 'home-logo', decoding: 'async', draggable: 'false' }));
    // LOGO-R7 a click / tap on the slot nudges the live logo (the scene ignores it outside the loop clip and under Reduce Motion).
    logoSlot.addEventListener('click', () => bridge.metaLogo?.tap());
    wordmark.appendChild(logoSlot);

    // Hero Center (clean mascot portrait only — no bubble, no mango)
    const heroSection = el('section', 'd4-home-hero');
    const stageRow = el('div', 'd4-home-stage-row');
    const heroWrap = el('div', 'd4-home-hero-wrap');
    const skin = activeSkin();
    const head = bridge.balance?.ui.snakeRig.heads.home; // HEAD-R1
    const hero = createHeroStage(heroWrap, { skin, mode: 'portrait', clock, head });
    // ANIM-SNAKE-R11 sync Home hero slot to MetaBgScene snake rig (idle loop, tap -> poke).
    hero.el.addEventListener('pointerdown', () => {
      synth.play('skinVoice', skin, 'uiTap'); // SKV-R2
      bridge.metaHero?.play('poke');
    });
    stageRow.append(heroWrap);
    heroSection.append(stageRow);

    const play = (): void => {
      const dbgLvl = deps.debugLevel
        ? deps.debugLevel()
        : (typeof location !== 'undefined' ? debugStartLevel(location.search, 30) : null);
      if (dbgLvl !== null) bridge.startRun(dbgLvl, true);
      else bridge.startRun(v.playLevel, false);
    };
    bridge.setNavPlay?.(play); // NAV-R2 the dock centre coin is the green PLAY on Home (same action as the removed PLAY bar)

    screen.append(top, wordmark, heroSection);
    const disposeBackdrop = mountMysticBackdrop(screen);
    root.appendChild(screen);
    bridge.metaHero?.setSlot({ skin, readRect: () => hero.el.getBoundingClientRect(), fit: head });
    bridge.metaLogo?.setSlot({ readRect: () => logoSlot.getBoundingClientRect() }); // LOGO-R4 / LOGO-R9

    // Enter / Space starts a run only when focus is not on a button (prevents double-fire)
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (document.activeElement instanceof HTMLButtonElement) return;
      e.preventDefault();
      play();
    };
    document.addEventListener('keydown', onKeyDown);

    const cancelStagger = staggerEnter(screen, { clock });

    return () => {
      bridge.setNavPlay?.(null);
      cancelStagger();
      document.removeEventListener('keydown', onKeyDown);
      fallbackBox?.remove();
      bridge.metaHero?.setSlot(null);
      bridge.metaLogo?.setSlot(null); // LOGO-R9
      hero.destroy();
      disposeBackdrop();
      screen.remove();
    };
  };
}

export const homeScreen: ScreenRender = createHomeScreen();
