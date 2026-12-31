// D4-P4-R1 / RES-V5-R1..R7 Results DOM screen over resultsView (v0.5 B revised: banner, card, progress, toast). Pure: no Phaser.
import { getAudioEngine } from '../../audio/engine';
import { resultsView } from '../../flow/resultsView';
import { countUp, staggerEnter } from '../animate';
import { systemClock } from '../clock';
import { burstConfetti } from '../confetti';
import { icon } from '../icons';
import { MOTION } from '../motionTokens';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { mysticBoltIcon, mysticButtonIcon, mysticPlayIcon } from '../mysticIcons';
import { createGiftLine } from '../results/giftLine';
import { createMarbleFlight } from '../results/marbleFlight';
import type { ScreenRender } from '../uiBridge';
import { ctaButton, el, roundIconBtn } from './screenParts';

// RES-V5-R1..R7 Results DOM screen over resultsView.

export const resultsScreen: ScreenRender = (root, ctx) => {
  const { bridge, clock = systemClock } = ctx;
  const { session, synth, t, balance } = bridge;
  const summary = session.summary();
  const home = session.homeModel();
  const v = summary ? resultsView(summary, home.nextMilestone) : null;
  const confettiDisposers: (() => void)[] = [];

  const isWin = v?.titleKey === 'results.youWin';
  const isGold = v?.bestChip.gold === true;
  const first = summary?.firstRun === true; // ONB-R13 one button, nothing else to do
  const screen = el('div', `d4-screen d4-results d4-backdrop-pattern${isWin ? ' is-win' : isGold ? ' is-gold' : ''}`);

  // RES-V5-R1 top bar as on Home: Characters, Marble machine star (dot, no number), Settings.
  const createNav = (): HTMLElement => {
    const navBar = el('div', 'd4-results-nav', { 'data-qa': 'results-nav' });
    const charsBtn = roundIconBtn('characters', 'results-characters', t('home.characters'), () => {
      synth.play('uiTap');
      bridge.goCharacters();
    });
    charsBtn.innerHTML = mysticButtonIcon('crown');
    const settingsBtn = roundIconBtn('settings', 'results-settings', t('home.settings'), () => {
      synth.play('uiTap');
      bridge.goSettings();
    });
    settingsBtn.innerHTML = mysticButtonIcon('settings');
    navBar.appendChild(charsBtn);
    if (home.marbleUnlocked) {
      const total = summary?.marblesTotal ?? home.marbles;
      const marbleBtn = roundIconBtn('star', 'results-marble', t(total === 1 ? 'home.marbleAria.one' : 'home.marbleAria', { n: total }), () => {
        synth.play('uiTap');
        bridge.goMarble();
      });
      marbleBtn.classList.add('d4-results-marble-star');
      if (total > 0) marbleBtn.appendChild(el('span', 'd4-results-marble-dot', { 'data-qa': 'results-marble-dot', 'aria-hidden': 'true' }));
      navBar.appendChild(marbleBtn);
    }
    navBar.appendChild(settingsBtn);
    return navBar;
  };

  // RES-V5-R2 visible title banner + reason pill (gold rays on new best / victory come from CSS).
  const top = el('div', 'd4-results-top');
  const banner = el('div', 'd4-results-banner');
  const titleText = isWin ? t('results.d4.victory') : isGold ? t('results.d4.newBest') : t('results.d4.gameOver');
  const titleEl = el('h1', 'd4-results-title', { 'data-qa': 'results-title' });
  titleEl.textContent = titleText;
  const reason = el('p', 'd4-results-reason', { 'data-qa': 'results-bubble' });
  if (v) {
    // I18N-R2 Keep the cause/context relationship in one translatable template.
    reason.textContent = v.headline.context
      ? t('results.headlineContext', { cause: t(v.headline.key), context: t(v.headline.context) })
      : t(v.headline.key);
  } else {
    reason.textContent = t('results.gameOver');
  }
  banner.append(titleEl, reason);

  // RES-V5-R3 score card: odometer score, Best pill, LEVEL | MANGOES tiles.
  const card = el('section', 'd4-results-card', { 'data-qa': 'results-card' });
  const scoreEl = el('div', 'd4-results-score', { 'data-qa': 'results-score' });
  scoreEl.textContent = '0';
  const bestPill = el('div', isGold ? 'd4-results-best is-gold' : 'd4-results-best', { 'data-qa': 'results-best' });
  bestPill.innerHTML = icon('trophy', { size: 15 });
  const bestTxt = el('span');
  bestTxt.textContent = v ? t(v.bestChip.key, v.bestChip.vars) : '';
  bestPill.appendChild(bestTxt);
  const makeTile = (qa: string, label: string, value: string): HTMLElement => {
    const tile = el('div', 'd4-results-tile', { 'data-qa': qa });
    const lbl = el('span', 'd4-results-tile-label');
    lbl.textContent = label;
    const val = el('b', 'd4-results-tile-val');
    val.textContent = value;
    tile.append(lbl, val);
    return tile;
  };
  const tiles = el('div', 'd4-results-tiles');
  tiles.append(
    makeTile('results-tile-level', t('results.levelLabel'), String(summary?.level ?? 0)),
    makeTile('results-tile-mangoes', t('results.mangoesLabel'), String(summary?.eaten ?? 0)),
  );
  card.append(scoreEl, bestPill, tiles);
  // ECO-R30 the daily gift; the egg of the last day is opened on Home
  const giftLine = createGiftLine({
    gift: summary?.gift ?? null, session, t,
    onEgg: () => {
      synth.play('uiTap');
      bridge.goHome('gift');
    },
  });
  if (giftLine) card.appendChild(giftLine);
  screen.classList.toggle('has-gift', giftLine !== null);

  // RES-V5-R4 checkpoint progress: next / unlocked / all clear; hidden when there is nothing ahead.
  const nextRow = v?.rows.find(r => r.kind === 'next');
  const cp = v?.rows.find(r => r.kind === 'checkpoint');
  let progress: { cls: string; head: string; target: string; fill: number } | null = null;
  if (summary?.won) {
    const maxLevel = balance?.level.maxLevel ?? summary.level;
    progress = { cls: 'is-win', head: t('results.allClear', { n: maxLevel }), target: `${maxLevel} / ${maxLevel}`, fill: 1 }; // RES-V5-R4 plain count, as in the mockup
  } else if (nextRow && nextRow.kind === 'next') {
    progress = cp && cp.kind === 'checkpoint'
      ? { cls: 'is-unlocked', head: t('results.cpUnlocked', { level: cp.level }), target: `→ ${t('results.nextCp', { level: nextRow.level })}`, fill: nextRow.fill }
      : { cls: '', head: t('results.cpNext'), fill: nextRow.fill,
        // MEC-008-R2 a requiresClear milestone needs a win, not just reaching the level.
        target: nextRow.requiresClear ? t('results.nextCpClear', { level: nextRow.level }) : t('results.cpProgress', { level: summary?.level ?? 0, next: nextRow.level }) };
  }
  let fillEl: HTMLElement | null = null;
  if (progress) {
    const wrap = el('div', `d4-results-progress ${progress.cls}`.trim(), { 'data-qa': 'results-progress' });
    const head = el('div', 'd4-results-progress-head');
    const headTxt = el('span');
    headTxt.textContent = progress.head;
    const target = el('span', 'd4-results-progress-target');
    target.textContent = progress.target;
    head.append(headTxt, target);
    const track = el('div', 'd4-results-progress-track');
    fillEl = el('div', 'd4-results-progress-fill', { 'data-qa': 'results-progress-fill' });
    fillEl.style.width = '0%';
    track.appendChild(fillEl);
    wrap.append(head, track);
    card.appendChild(wrap);
  }

  // RES-V5-R6 only carried energy is a toast (the checkpoint lives in the card), above PLAY AGAIN.
  const toastParts: string[] = [];
  const en = v?.rows.find(r => r.kind === 'energy');
  if (en && en.kind === 'energy') toastParts.push(t('results.carryValue', { n: en.value }));
  let toast: HTMLElement | null = null;
  if (toastParts.length > 0) {
    toast = el('div', 'd4-results-toast', { 'data-qa': 'results-toast', role: 'status' });
    toast.classList.add('is-slide');
  }

  // RES-V5-R7 footer: PLAY AGAIN, then Home | Skills as equal cards (Home alone without skills). ONB-R13 first run: Continue only.
  const footer = el('footer', 'd4-results-footer');
  const primary = (): void => {
    synth.play(first ? 'uiTap' : 'uiGo'); // AUD-R19
    if (first) bridge.goHome();
    else bridge.playAgain();
  };
  const primaryBtn = first
    ? ctaButton('results-continue', t('death.continue'), 'green', primary)
    : ctaButton('results-again', t('playAgain'), 'green', primary);
  if (!first) primaryBtn.insertAdjacentHTML('afterbegin', mysticPlayIcon());
  primaryBtn.classList.add('d4-home-play');
  primaryBtn.classList.add('is-idle');
  const secBtn = (qa: string, iconHtml: string, label: string, onTap: () => void): HTMLButtonElement => {
    const b = el('button', 'd4-btn d4-btn--neutral d4-results-sec-btn', { type: 'button', 'data-qa': qa }) as HTMLButtonElement;
    const ic = el('span', 'd4-results-sec-icon');
    ic.innerHTML = iconHtml;
    const lab = el('span', 'd4-results-sec-label');
    lab.textContent = label;
    b.append(ic, lab);
    b.addEventListener('click', () => { synth.play('uiTap'); onTap(); });
    return b;
  };
  const subRow = el('div', 'd4-results-sub-actions', { 'data-qa': 'results-sub-actions' });
  subRow.appendChild(secBtn('results-home', icon('home', { size: 20 }), t('results.home'), () => bridge.goHome()));
  const lm = session.loadoutModel();
  if (lm.slotCount >= 1 && lm.unlocked.length > 0) {
    const skillsBtn = secBtn('results-skills', mysticBoltIcon(), t('results.skills'), () => bridge.goLoadout(undefined, true));
    skillsBtn.classList.add('is-skill');
    subRow.appendChild(skillsBtn);
  }
  if (toast) footer.appendChild(toast);
  footer.appendChild(primaryBtn);
  if (!first) footer.appendChild(subRow);

  top.append(banner, card);
  screen.appendChild(first ? el('div', 'd4-results-nav is-empty') : createNav()); // ONB-R13 the card stays where it always stands
  screen.append(top, footer);
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);
  const targetScore = v?.score ?? 0;
  let confettiTimer: number | null = null;
  const cancelCount = countUp(scoreEl, 0, targetScore, MOTION.countUpMs, clock);
  // RES-V5-R4 the bar fills from 0 after mount (CSS transition).
  let fillTimer: number | null = null;
  if (fillEl && progress) {
    const f = fillEl;
    const pct = `${Math.round(progress.fill * 100)}%`;
    fillTimer = clock.setTimeout(() => {
      fillTimer = null;
      void f.offsetWidth; // commit the 0% layout first so the width transition actually runs
      f.style.width = pct;
    }, 0);
  }
  if (isGold) {
    const fireGold = (): void => {
      synth.play('newBest'); // AUD-R15
      const r = card.getBoundingClientRect();
      confettiDisposers.push(burstConfetti(card, r.width / 2 || 140, 40));
    };
    if (targetScore === 0) fireGold();
    else confettiTimer = clock.setTimeout(fireGold, MOTION.countUpMs);
  }
  // RES-V5-R6 the toast shows for balance.ui.results.toastMs after the screen appears.
  let toastTimer: number | null = null;
  let toastFillTimer: number | null = null;
  if (toast) {
    const tt = toast;
    // A role=status region is filled after insertion so screen readers announce it.
    toastFillTimer = clock.setTimeout(() => {
      toastFillTimer = null;
      for (const part of toastParts) { const sp = el('span', 'd4-results-toast-part'); sp.textContent = part; tt.appendChild(sp); }
    }, 0);
    // RES-V5-R6 fade out but keep the space, so the card above does not jump when it ends.
    toastTimer = clock.setTimeout(() => { tt.classList.add('is-done'); tt.setAttribute('aria-hidden', 'true'); toastTimer = null; }, balance?.ui.results.toastMs ?? MOTION.countUpMs);
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (document.activeElement instanceof HTMLButtonElement) return;
    e.preventDefault();
    primary();
  };
  document.addEventListener('keydown', onKeyDown);
  const cancelStagger = staggerEnter(screen, { clock });
  // RES-MF-R2 after the count-up; the same test as countUp's for a score that shows at once
  const flightCfg = balance?.ui.results.marbleFlight;
  const flight = createMarbleFlight({
    screen, summary, cfg: flightCfg, clock,
    onLaunch: () => synth.play('marbleFly'),
    onLand: left => synth.play('marbleStar', undefined, undefined, -left * (flightCfg?.landStepDb ?? 0)), // each a little louder
  });
  // RES-MF-R8 a new best has its phrase first
  const lastSoundMs = flight.start((targetScore === 0 ? 0 : MOTION.countUpMs) + (isGold ? flightCfg?.afterBestMs ?? 0 : 0));
  getAudioEngine().setScreen('menu', lastSoundMs + (balance?.audio.resultsMusicDelayMs ?? 0)); // AUD-R8 AUD-R20 Results sounds first, then the music

  return () => {
    flight.dispose();
    cancelStagger();
    cancelCount();
    if (fillTimer !== null) clock.clearTimeout(fillTimer);
    if (confettiTimer !== null) clock.clearTimeout(confettiTimer);
    if (toastTimer !== null) clock.clearTimeout(toastTimer);
    if (toastFillTimer !== null) clock.clearTimeout(toastFillTimer);
    document.removeEventListener('keydown', onKeyDown);
    for (const d of confettiDisposers) d();
    disposeBackdrop();
    screen.remove();
  };
};
