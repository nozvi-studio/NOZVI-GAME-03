// D4-P4-R1 / RES-B-R1..R6 Results DOM screen over resultsView (one-card layout, odometer, confetti, toast). Pure: no Phaser.
import { getAudioEngine } from '../../audio/engine';
import { resultsView } from '../../flow/resultsView';
import { marbleAsset } from '../../marble/marbleAssets';
import { countUp, isReducedMotion, staggerEnter } from '../animate';
import { systemClock } from '../clock';
import { burstConfetti } from '../confetti';
import { icon } from '../icons';
import { MOTION } from '../motionTokens';
import { mountMysticBackdrop } from '../mysticBackdrop';
import { mysticBoltIcon, mysticButtonIcon, mysticPlayIcon } from '../mysticIcons';
import type { ScreenRender } from '../uiBridge';
import { ctaButton, el, roundIconBtn } from './screenParts';

// D4-P4-R1 Results DOM screen over resultsView (stats-focused Mystic layout).
const LONG_CHIP_VALUE = 8; // RES-B-R7 chip values longer than this use the smaller wrapping style

export const resultsScreen: ScreenRender = (root, ctx) => {
  // AUD-R8 start the configured Results delay on mount; the engine cancels it on a new run.
  getAudioEngine().setScreen('menu');
  const { bridge, clock = systemClock } = ctx;
  const { session, synth, t, balance } = bridge;
  const summary = session.summary();
  const home = session.homeModel();
  const v = summary ? resultsView(summary, home.nextMilestone) : null;
  const confettiDisposers: (() => void)[] = [];

  const screen = el('div', 'd4-screen d4-results d4-backdrop-pattern');

  // Top-right quick buttons (Characters crown + Settings gear, matching Home)
  const navBar = el('div', 'd4-results-nav');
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
  navBar.append(charsBtn, settingsBtn);

  const top = el('div', 'd4-results-top');
  const isWin = v?.titleKey === 'results.youWin';
  const isGold = v?.bestChip.gold === true;

  // RES-B-R1 one small reason line (death cause or win line); the big title stays as an sr-only heading.
  const reason = el('p', 'd4-results-reason', { 'data-qa': 'results-bubble' });
  if (v) {
    // I18N-R2 Keep the cause/context relationship in one translatable template.
    reason.textContent = v.headline.context
      ? t('results.headlineContext', { cause: t(v.headline.key), context: t(v.headline.context) })
      : t(v.headline.key);
  } else {
    reason.textContent = t('results.gameOver');
  }
  const titleText = isWin ? t('results.d4.victory') : isGold ? t('results.d4.newBest') : t('results.d4.gameOver');
  const titleEl = el('h1', 'd4-sr-only', { 'data-qa': 'results-title' });
  titleEl.textContent = titleText;
  top.append(reason, titleEl);

  // RES-B-R2 one white card: SCORE, odometer score, Best pill, then LEVEL / MARBLES / NEXT chips.
  const card = el('section', 'd4-results-card', { 'data-qa': 'results-card' });
  const scoreLbl = el('div', 'd4-results-card-label');
  scoreLbl.textContent = t('results.scoreLabel');
  const scoreEl = el('div', 'd4-results-score', { 'data-qa': 'results-score' });
  scoreEl.textContent = '0';
  const bestPill = el('div', isGold ? 'd4-results-best is-gold' : 'd4-results-best', { 'data-qa': 'results-best' });
  bestPill.innerHTML = icon('trophy', { size: 15 });
  const bestTxt = el('span');
  bestTxt.textContent = v ? t(v.bestChip.key, v.bestChip.vars) : '';
  bestPill.appendChild(bestTxt);

  const makeChip = (qa: string, label: string, value: string, cls = ''): { chip: HTMLElement; val: HTMLElement } => {
    const chip = el('div', `d4-results-chip ${cls}`.trim(), { 'data-qa': qa });
    const lbl = el('span', 'd4-results-chip-label');
    lbl.textContent = label;
    const val = el('b', 'd4-results-chip-val');
    val.textContent = value;
    chip.append(lbl, val);
    return { chip, val };
  };
  const nextRow = v?.rows.find(r => r.kind === 'next');
  const nextText = nextRow && nextRow.kind === 'next'
    ? t(nextRow.requiresClear ? 'results.nextCpClear' : 'results.nextCp', { level: nextRow.level })
    : '-'; // RES-B-R2 no next checkpoint
  const earned = summary?.marblesEarned ?? 0;
  const levelChip = makeChip('results-chip-level', t('results.levelLabel'), String(summary?.level ?? 0));
  // MEC-009-R7 the payout counts up inside the MARBLES chip; +0 is dimmed.
  const marblesChip = makeChip('results-marbles', t('results.marblesLabel'), '+0', earned > 0 ? 'is-sky' : 'is-dim');
  const nextChip = makeChip('results-chip-next', t('results.nextLabel'), nextText);
  if (nextText.length > LONG_CHIP_VALUE) nextChip.val.classList.add('is-long'); // RES-B-R7 long values wrap, never clip
  const chips = el('div', 'd4-results-chips');
  chips.append(levelChip.chip, marblesChip.chip, nextChip.chip);
  card.append(scoreLbl, scoreEl, bestPill, chips);
  const marbleText: HTMLElement | null = earned > 0 ? marblesChip.val : null;

  // RES-B-R6 checkpoint / carried energy move to one short toast in the top bar.
  const toastParts: string[] = [];
  const cp = v?.rows.find(r => r.kind === 'checkpoint');
  if (cp && cp.kind === 'checkpoint') toastParts.push(t('results.toast.checkpoint', { level: cp.level }));
  const en = v?.rows.find(r => r.kind === 'energy');
  if (en && en.kind === 'energy') toastParts.push(t('results.carryValue', { n: en.value }));
  let toast: HTMLElement | null = null;
  if (toastParts.length > 0) {
    toast = el('div', 'd4-results-toast', { 'data-qa': 'results-toast', role: 'status' });
    if (!isReducedMotion(root)) toast.classList.add('is-slide');
    navBar.prepend(toast);
  }

  // Footer Actions: Play Again + Home + Cyan Skills Orb (when any skill unlocked)
  const footer = el('footer', 'd4-results-footer');
  const again = (): void => {
    synth.play('uiTap');
    bridge.playAgain();
  };
  const againBtn = ctaButton('results-again', t('playAgain'), 'green', again);
  againBtn.insertAdjacentHTML('afterbegin', mysticPlayIcon());
  againBtn.classList.add('d4-home-play');
  if (!isReducedMotion(root)) againBtn.classList.add('is-idle');

  const homeBtn = el('button', 'd4-btn d4-btn--neutral d4-results-home-btn', {
    type: 'button',
    'data-qa': 'results-home',
  });
  homeBtn.className += ' d4-results-sec-btn';
  homeBtn.innerHTML = `<span class="d4-results-sec-top">${icon('home', { size: 20 })}</span><span class="d4-results-sec-label">${t('results.home')}</span>`;
  homeBtn.addEventListener('click', () => {
    synth.play('uiTap');
    bridge.goHome();
  });
  let skillsBtn: HTMLButtonElement | null = null;
  const lm = session.loadoutModel();
  if (lm.slotCount >= 1 && lm.unlocked.length > 0) {
    skillsBtn = roundIconBtn('bolt', 'results-skills', t('results.skills'), () => {
      synth.play('uiTap');
      bridge.goLoadout();
    });
    skillsBtn.innerHTML = mysticBoltIcon();
    skillsBtn.classList.add('d4-results-skills-orb');
  }
  footer.appendChild(againBtn);
  // RES-B-R4 secondary row: Machine (MEC-009-R8), Home, Skills orb.
  const subRow = el('div', 'd4-results-sub-actions');
  if (home.marbleUnlocked) {
    const marbleBtn = el('button', 'd4-btn d4-btn--neutral d4-results-marble-btn d4-results-sec-btn', {
      type: 'button', 'data-qa': 'results-marble',
    });
    const total = summary?.marblesTotal ?? home.marbles;
    const top1 = el('span', 'd4-results-sec-top');
    top1.append(el('img', 'd4-results-marble-icon', { src: marbleAsset('marble'), alt: '', 'aria-hidden': 'true' }));
    const totalEl = el('span');
    totalEl.textContent = String(total);
    top1.appendChild(totalEl);
    const lab = el('span', 'd4-results-sec-label');
    lab.textContent = t('results.machine');
    marbleBtn.append(top1, lab);
    marbleBtn.setAttribute('aria-label', t(total === 1 ? 'home.marbleAria.one' : 'home.marbleAria', { n: total })); // MEC-009-R8 unit for screen readers
    marbleBtn.addEventListener('click', () => {
      synth.play('uiTap');
      bridge.goMarble();
    });
    subRow.appendChild(marbleBtn);
  }
  subRow.appendChild(homeBtn);
  if (skillsBtn) subRow.appendChild(skillsBtn);
  footer.appendChild(subRow);

  top.appendChild(card); // RES-B layout: reason + card centre as one group
  screen.append(navBar, top, footer);
  const disposeBackdrop = mountMysticBackdrop(screen);
  root.appendChild(screen);
  const targetScore = v?.score ?? 0;
  let confettiTimer: number | null = null;
  const cancelCount = countUp(scoreEl, 0, targetScore, MOTION.countUpMs, clock);
  const cancelMarbles = marbleText ? countUp(
    marbleText, 0, summary!.marblesEarned, balance?.ui.marble.payoutCountMs ?? MOTION.countUpMs,
    clock, n => `+${n}`,
  ) : () => {};
  if (isGold) {
    const fireGold = (): void => {
      synth.play('unlock');
      const r = card.getBoundingClientRect();
      confettiDisposers.push(burstConfetti(card, r.width / 2 || 140, 40));
    };
    if (isReducedMotion(screen) || targetScore === 0) fireGold();
    else confettiTimer = clock.setTimeout(fireGold, MOTION.countUpMs);
  }
  // RES-B-R6 the toast shows for balance.ui.results.toastMs after the screen appears.
  let toastTimer: number | null = null;
  let toastFillTimer: number | null = null;
  if (toast) {
    const tt = toast;
    // RES-B-R6 a role=status region is filled after insertion so screen readers announce it.
    toastFillTimer = clock.setTimeout(() => {
      toastFillTimer = null;
      for (const part of toastParts) { const sp = el('span', 'd4-results-toast-part'); sp.textContent = part; tt.appendChild(sp); } // separator is CSS
    }, 0);
    toastTimer = clock.setTimeout(() => { tt.remove(); toastTimer = null; }, balance?.ui.results.toastMs ?? MOTION.countUpMs);
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (document.activeElement instanceof HTMLButtonElement) return;
    e.preventDefault();
    again();
  };
  document.addEventListener('keydown', onKeyDown);
  const cancelStagger = staggerEnter(screen, { clock });

  return () => {
    cancelStagger();
    cancelCount();
    cancelMarbles();
    if (confettiTimer !== null) clock.clearTimeout(confettiTimer);
    if (toastTimer !== null) clock.clearTimeout(toastTimer);
    if (toastFillTimer !== null) clock.clearTimeout(toastFillTimer);
    document.removeEventListener('keydown', onKeyDown);
    for (const d of confettiDisposers) d();
    disposeBackdrop();
    screen.remove();
  };
};
