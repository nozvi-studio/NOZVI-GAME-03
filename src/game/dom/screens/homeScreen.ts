// D4-P3-R2 NAV-R4 simplified Home: logo + hero; PLAY and the meta buttons moved to the bottom dock. Pure: no Phaser.
import { activeSkin, type SkinId } from '../../art/skins';
import { homeView } from '../../flow/homeModel';
import { staggerEnter } from '../animate';
import { systemClock } from '../clock';
import { createHomeGift } from '../gift/homeGift';
import { createHeroStage } from '../heroStage';
import { mountMysticBackdrop } from '../mysticBackdrop';
import type { ScreenRender } from '../uiBridge';
import { mountGuide } from './guideMount';
import { el } from './screenParts';
import { isStartStep, startScreen } from './startScreen';

/** LOGO-R3 derived Home / Loading logo (static fallback of the rig). */
const HOME_LOGO_URL = '/ui/logo/logo.webp';

// D4-P3-R2 simplified Home: PLAY only (owner ruling 2026-11-23).
export const homeScreen: ScreenRender = (root, ctx) => {
  const { bridge, clock = systemClock } = ctx;
  const { session, synth, t } = bridge;
  if (isStartStep(session.onboarding().step)) return startScreen(root, ctx); // ONB-R7
  const m = session.homeModel();
  const v = homeView(m);

  const screen = el('div', 'd4-screen d4-home d4-backdrop-pattern');

  // Top bar: empty, it holds the space above the wordmark.
  const top = el('div', 'd4-home-top');

  // Wordmark (chunky rounded-stroke SVG matching main-menu.png)
  const wordmark = el('div', 'd4-home-wordmark');
  // I18N-R2 The brand wordmark stays English in every locale.
  // RENAME-R4 the Home logo is the shared "Mango & Snake" logo image (same file as the loading screen, already cached at boot).
  // LOGO-R3 fixed 2:1 slot (stable box for the rig) holding the static logo image.
  const logoSlot = el('div', 'd4-home-logo-slot', { 'data-qa': 'home-logo-slot', role: 'img', 'aria-label': t('text.header') }); // LOGO-R7 the slot carries the name while the rig hides the img
  logoSlot.appendChild(el('img', 'd4-home-logo', { src: HOME_LOGO_URL, alt: '', 'aria-hidden': 'true', 'data-qa': 'home-logo', decoding: 'async', draggable: 'false' }));
  // LOGO-R7 a click / tap on the slot nudges the live logo (the scene ignores it outside the loop clip).
  logoSlot.addEventListener('click', () => bridge.metaLogo?.tap());
  wordmark.appendChild(logoSlot);

  // Hero Center (clean mascot portrait only — no bubble, no mango)
  const heroSection = el('section', 'd4-home-hero');
  const stageRow = el('div', 'd4-home-stage-row');
  const heroWrap = el('div', 'd4-home-hero-wrap');
  let skin = activeSkin();
  const head = bridge.balance?.ui.snakeRig.heads.home; // HEAD-R1
  const hero = createHeroStage(heroWrap, { skin, clock, head });
  // ANIM-SNAKE-R11 sync Home hero slot to MetaBgScene snake rig (idle loop, tap -> poke).
  hero.el.addEventListener('pointerdown', () => {
    synth.play('skinVoice', skin, 'uiTap'); // SKV-R2
    bridge.metaHero?.play('poke');
  });
  stageRow.append(heroWrap);
  heroSection.append(stageRow);

  const play = (): void => { bridge.startRun(v.playLevel); };
  bridge.setNavPlay?.(play); // NAV-R2 the dock centre coin is the green PLAY on Home (same action as the removed PLAY bar)

  screen.append(top, wordmark, heroSection);
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);
  const bindStage = (): void => {
    bridge.metaHero?.setSlot({ skin, readRect: () => hero.el.getBoundingClientRect(), fit: head });
    bridge.metaLogo?.setSlot({ readRect: () => logoSlot.getBoundingClientRect() }); // LOGO-R4 / LOGO-R9
  };
  bindStage();

  const gift = createHomeGift({ // ECO-R31
    bridge, clock, screen, place: heroSection, behind: [top, wordmark, heroSection], play,
    stage: {
      cover: () => bridge.metaLogo?.setSlot(null),
      restore: bindStage,
      setSkin: (next: SkinId) => {
        skin = next;
        hero.setSkin(next);
      },
    },
  });

  // Enter / Space starts a run only when focus is not on a button (prevents double-fire)
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (gift.isOpen || document.activeElement instanceof HTMLButtonElement) return;
    e.preventDefault();
    play();
  };
  document.addEventListener('keydown', onKeyDown);

  const cancelStagger = staggerEnter(screen, { clock });
  if (bridge.takeHomeCard?.() === 'gift') gift.open(); // ECO-R30 asked for on Results
  const guide = mountGuide('home', root, ctx); // ONB-R8 ONB-R16

  return () => {
    guide.dispose();
    gift.dispose();
    bridge.setNavPlay?.(null);
    cancelStagger();
    document.removeEventListener('keydown', onKeyDown);
    bridge.metaHero?.setSlot(null);
    bridge.metaLogo?.setSlot(null); // LOGO-R9
    hero.destroy();
    disposeBackdrop();
    screen.remove();
  };
};
