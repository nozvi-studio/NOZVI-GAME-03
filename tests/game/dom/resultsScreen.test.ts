// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession, type RunSummary } from '../../../src/session';
import { setActiveSkin } from '../../../src/game/art/skins';
import { setCelebrationFx } from '../../../src/game/dom/confetti';
import { resultsScreen } from '../../../src/game/dom/screens/resultsScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

function mountResults(opts: { withRun?: boolean; unlockSkills?: boolean; earned?: number; reduced?: boolean; allRows?: boolean; unlocked?: boolean; payoutMs?: number; over?: Partial<RunSummary>; milestone?: { reach: number; requiresClear: boolean } | null } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  if (opts.reduced) root.classList.add('reduced-motion');
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, now: () => 0 });
  if (opts.withRun !== false) {
    session.startRun(1, 'home');
    session.quit();
  }
  if (opts.unlockSkills) {
    const orig = session.loadoutModel.bind(session);
    session.loadoutModel = () => ({ ...orig(), slotCount: 1, unlocked: ['slowmo'] });
  }
  const originalSummary = session.summary.bind(session);
  session.summary = () => {
    const summary = originalSummary();
    return summary ? { ...summary, marblesEarned: opts.earned ?? 0, marblesTotal: 112, ...opts.over,
      ...(opts.allRows ? { newCheckpoints: [5], carriedEnergy: 18 } : {}) } satisfies RunSummary : null;
  };
  const home = session.homeModel.bind(session);
  session.homeModel = () => ({ ...home(), marbleUnlocked: opts.unlocked ?? home().marbleUnlocked,
    ...(opts.milestone !== undefined ? { nextMilestone: opts.milestone } : {}) });
  if (opts.payoutMs !== undefined) balance.ui.marble.payoutCountMs = opts.payoutMs;
  const goMarble = vi.fn();
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const playAgain = vi.fn();
  const goHome = vi.fn();
  const goLoadout = vi.fn();
  const clock = new FakeClock();
  const bridge: UiBridge = {
    session, balance, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain,
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout, goHome, goMarble,
    openSettingsOverlay: vi.fn(), syncReducedMotion: vi.fn(),
    pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
  };
  const cleanup = resultsScreen(root, { bridge, debug: false, clock }) || (() => {});
  return { root, session, synth, playAgain, goHome, goLoadout, goMarble, clock, cleanup };
}

describe('D4-P4-R1 Results DOM screen', () => {
  afterEach(() => {
    setActiveSkin('snake');
    setCelebrationFx(null);
  });

  it('RES-B-R2 R3 R4 renders sr-only title, card with score and 3 chips, Play Again and Home; hides Skills when none unlocked', () => {
    const { root, playAgain, goHome, clock, cleanup } = mountResults();
    expect(root.querySelector('[data-qa="results-title"]')?.textContent).toBeTruthy();
    expect(root.querySelector('[data-qa="results-score"]')).not.toBeNull();
    expect(root.querySelector('[data-qa="results-card"]')).not.toBeNull();
    expect(root.querySelector('[data-qa="results-title"]')?.classList.contains('d4-sr-only')).toBe(true);
    for (const qa of ['results-chip-level', 'results-marbles', 'results-chip-next']) {
      expect(root.querySelector(`[data-qa="results-card"] [data-qa="${qa}"]`)).not.toBeNull();
    }
    for (const qa of ['results-stats', 'results-tip', 'results-energy', 'results-checkpoint', 'results-progress', 'results-stage']) {
      expect(root.querySelector(`[data-qa="${qa}"]`)).toBeNull();
    }
    expect(root.querySelector('[data-qa="results-skills"]')).toBeNull();

    root.querySelector<HTMLButtonElement>('[data-qa="results-again"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(playAgain).toHaveBeenCalledTimes(1);
    root.querySelector<HTMLButtonElement>('[data-qa="results-home"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(goHome).toHaveBeenCalledTimes(1);

    cleanup();
    expect(clock.pending()).toBe(0);
    root.remove();
  });

  it('RES-B-R4 P4 shows Skills button when at least one skill is unlocked and navigates to Loadout', () => {
    const { root, goLoadout, cleanup } = mountResults({ unlockSkills: true });
    const skillsBtn = root.querySelector<HTMLButtonElement>('[data-qa="results-skills"]');
    expect(skillsBtn).not.toBeNull();
    skillsBtn?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(goLoadout).toHaveBeenCalledTimes(1);
    cleanup();
    root.remove();
  });
});


it('RES-B-R2 MEC-009-R7 zero payout shows a dimmed +0 chip', () => {
  const { root, cleanup } = mountResults({ earned: 0 });
  try {
    const chip = root.querySelector<HTMLElement>('[data-qa="results-marbles"]')!;
    expect(chip.classList.contains('is-dim')).toBe(true);
    expect(chip.querySelector('.d4-results-chip-val')?.textContent).toBe('+0');
  } finally { cleanup(); root.remove(); }
});

it.each([600, 1200])('RES-B-R2 MEC-009-R7 counts the MARBLES chip with the injected clock over %i ms', payoutMs => {
  const { root, clock, cleanup } = mountResults({ earned: 35, allRows: true, payoutMs });
  try {
    const chip = root.querySelector<HTMLElement>('[data-qa="results-marbles"]')!;
    const val = chip.querySelector<HTMLElement>('.d4-results-chip-val')!;
    expect(chip.classList.contains('is-dim')).toBe(false);
    expect(val.textContent).toBe('+0');
    clock.advance(payoutMs / 4);
    const count = Number(val.textContent!.match(/\d+/)![0]);
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(35);
    clock.advance(payoutMs * 3 / 4);
    expect(val.textContent).toBe('+35');
    clock.advance(1000);
    expect(val.textContent).toBe('+35');
  } finally { cleanup(); root.remove(); }
  expect(clock.pending()).toBe(0);
});

it('RES-B-R2 R8 reduced motion shows the final payout at once and the first run has no tip', () => {
  const { root, cleanup } = mountResults({ earned: 12, reduced: true });
  try {
    expect(root.querySelector('[data-qa="results-marbles"] .d4-results-chip-val')?.textContent).toBe('+12');
    expect(root.querySelector('[data-qa="results-tip"]')).toBeNull();
  } finally { cleanup(); root.remove(); }
});

it('RES-B-R2 NEXT chip shows the next checkpoint level or a dash', () => {
  const { root, cleanup } = mountResults();
  try { expect(root.querySelector('[data-qa="results-chip-next"] .d4-results-chip-val')?.textContent).toMatch(/^(Clear )?L\d+$|^-$/); }
  finally { cleanup(); root.remove(); }
});

it('RES-B-R6 checkpoint and energy show as one toast in the top bar that goes away on the clock', () => {
  const { root, clock, cleanup } = mountResults({ allRows: true });
  try {
    const toast = root.querySelector<HTMLElement>('[data-qa="results-toast"]')!;
    expect(toast).not.toBeNull();
    expect(toast.textContent).toBe(''); // RES-B-R6 inserted empty so the live region announces the fill
    expect(toast.closest('.d4-results-nav')).not.toBeNull();
    expect(toast.closest('[data-qa="results-card"]')).toBeNull();
    clock.advance(1);
    expect(toast.textContent).toContain('Checkpoint unlocked: L5');
    clock.advance(loadBalance().ui.results.toastMs + 50);
    expect(root.querySelector('[data-qa="results-toast"]')).toBeNull();
  } finally { cleanup(); root.remove(); }
});

it('RES-B-R6 no toast when nothing was saved; reduced motion drops the slide', () => {
  const plain = mountResults();
  try { expect(plain.root.querySelector('[data-qa="results-toast"]')).toBeNull(); }
  finally { plain.cleanup(); plain.root.remove(); }
  const red = mountResults({ allRows: true, reduced: true });
  try { expect(red.root.querySelector('[data-qa="results-toast"]')!.classList.contains('is-slide')).toBe(false); }
  finally { red.cleanup(); red.root.remove(); }
});

it('MEC-009-R8 one marble reads singular in the Machine button aria label', () => {
  const { root, cleanup } = mountResults({ earned: 1, reduced: true });
  try {
    expect(root.querySelector('[data-qa="results-marbles"] .d4-results-chip-val')?.textContent).toBe('+1');
    expect(root.querySelector('[data-qa="results-marble"]')?.getAttribute('aria-label')).toBe('Marble machine, 112 marbles');
  } finally { cleanup(); root.remove(); }
});

it('MEC-009-R7 closing during count-up cancels pending frames', () => {
  const { root, clock, cleanup } = mountResults({ earned: 35 });
  const chip = root.querySelector('[data-qa="results-marbles"]')!;
  clock.advance(100);
  cleanup();
  expect(clock.pending()).toBe(0);
  const text = chip.textContent;
  clock.advance(1000);
  expect(chip.textContent).toBe(text);
  root.remove();
});

it('RES-B-R4 MEC-009-R8 unlocked Machine button in the secondary row shows the total and navigates once with tap feedback', () => {
  const { root, goMarble, synth, cleanup } = mountResults();
  try {
    const button = root.querySelector<HTMLButtonElement>('[data-qa="results-marble"]')!;
    expect(button).not.toBeNull();
    expect(button.textContent).toBe('112Machine');
    expect(button.parentElement).toBe(root.querySelector('[data-qa="results-home"]')!.parentElement);
    expect(root.querySelector('[data-qa="results-again"]')!.nextElementSibling).toBe(button.parentElement);
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(goMarble).toHaveBeenCalledTimes(1);
    expect(synth.play).toHaveBeenCalledWith('uiTap');
  } finally { cleanup(); root.remove(); }
});

it('MEC-009-R8 locked Results hides the Marble button', () => {
  const { root, cleanup } = mountResults({ unlocked: false });
  try { expect(root.querySelector('[data-qa="results-marble"]')).toBeNull(); }
  finally { cleanup(); root.remove(); }
});

it('RES-B-R7 a long NEXT value gets is-long so it wraps instead of clipping; short values do not', () => {
  const long = mountResults({ milestone: { reach: 30, requiresClear: true } });
  try {
    const val = long.root.querySelector('[data-qa="results-chip-next"] .d4-results-chip-val')!;
    expect(val.textContent).toBe('Clear L30');
    expect(val.classList.contains('is-long')).toBe(true);
  } finally { long.cleanup(); long.root.remove(); }
  const short = mountResults({ milestone: { reach: 10, requiresClear: false } });
  try { expect(short.root.querySelector('[data-qa="results-chip-next"] .d4-results-chip-val')!.classList.contains('is-long')).toBe(false); }
  finally { short.cleanup(); short.root.remove(); }
});

it('RES-B-R1 win path: sr-only title is the victory text and the reason line is the win line', () => {
  const { root, cleanup } = mountResults({ over: { won: true, cause: 'clear' } });
  try {
    expect(root.querySelector('[data-qa="results-title"]')?.textContent).toBe(t('results.d4.victory'));
    expect(root.querySelector('[data-qa="results-bubble"]')?.textContent).toBe(t('results.won'));
  } finally { cleanup(); root.remove(); }
});

it('RES-B-R2 new-best path: gold Best pill and the confetti layer lands inside the card', () => {
  const bursts: HTMLElement[] = [];
  setCelebrationFx({ burst: c => { bursts.push(c); return () => {}; } });
  const { root, cleanup } = mountResults({ reduced: true, over: { newBest: true, firstRun: false, score: 50, bestScore: 50 } });
  try {
    expect(root.querySelector('[data-qa="results-best"]')!.classList.contains('is-gold')).toBe(true);
    expect(bursts).toHaveLength(1);
    expect(bursts[0]!.getAttribute('data-qa')).toBe('results-card');
  } finally { cleanup(); root.remove(); }
});
