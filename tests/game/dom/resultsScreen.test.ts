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

function mountResults(opts: { withRun?: boolean; unlockSkills?: boolean; earned?: number; reduced?: boolean; allRows?: boolean; unlocked?: boolean; payoutMs?: number } = {}) {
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
    return summary ? { ...summary, marblesEarned: opts.earned ?? 0, marblesTotal: 112,
      ...(opts.allRows ? { newCheckpoints: [5], carriedEnergy: 18 } : {}) } satisfies RunSummary : null;
  };
  const home = session.homeModel.bind(session);
  session.homeModel = () => ({ ...home(), marbleUnlocked: opts.unlocked ?? home().marbleUnlocked });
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

  it('D4-P4-R1 renders title, score, 3 stats, Play Again and Home; hides Skills when none unlocked', () => {
    const { root, playAgain, goHome, clock, cleanup } = mountResults();
    expect(root.querySelector('[data-qa="results-title"]')?.textContent).toBeTruthy();
    expect(root.querySelector('[data-qa="results-score"]')).not.toBeNull();
    expect(root.querySelectorAll('.d4-results-stat').length).toBe(3);
    expect(root.querySelector('[data-qa="results-skills"]')).toBeNull();

    root.querySelector<HTMLButtonElement>('[data-qa="results-again"]')?.click();
    expect(playAgain).toHaveBeenCalledTimes(1);
    root.querySelector<HTMLButtonElement>('[data-qa="results-home"]')?.click();
    expect(goHome).toHaveBeenCalledTimes(1);

    cleanup();
    expect(clock.pending()).toBe(0);
    root.remove();
  });

  it('D4-P4-R1 shows Skills button when at least one skill is unlocked and navigates to Loadout', () => {
    const { root, goLoadout, cleanup } = mountResults({ unlockSkills: true });
    const skillsBtn = root.querySelector<HTMLButtonElement>('[data-qa="results-skills"]');
    expect(skillsBtn).not.toBeNull();
    skillsBtn?.click();
    expect(goLoadout).toHaveBeenCalledTimes(1);
    cleanup();
    root.remove();
  });
});


it('MEC-009-R7 omits a zero payout chip', () => {
  const { root, cleanup } = mountResults({ earned: 0 });
  try { expect(root.querySelector('[data-qa="results-marbles"]')).toBeNull(); }
  finally { cleanup(); root.remove(); }
});

it.each([600, 1200])('MEC-009-R7 counts first-row payout with the injected clock over %i ms and preserves saved rows', payoutMs => {
  const { root, clock, cleanup } = mountResults({ earned: 35, allRows: true, payoutMs });
  try {
    const chip = root.querySelector<HTMLElement>('[data-qa="results-marbles"]')!;
    expect(chip).not.toBeNull();
    expect(chip.parentElement!.firstElementChild).toBe(chip);
    expect(chip.querySelector('img, svg')).not.toBeNull();
    expect(chip.textContent).toBe('+0 marbles');
    clock.advance(payoutMs / 4);
    const count = Number(chip.textContent!.match(/\d+/)![0]);
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(35);
    clock.advance(payoutMs * 3 / 4);
    expect(chip.textContent).toBe('+35 marbles');
    clock.advance(1000);
    expect(chip.textContent).toBe('+35 marbles');
    for (const qa of ['results-checkpoint', 'results-energy', 'results-progress']) {
      expect(root.querySelector(`[data-qa="${qa}"]`)).not.toBeNull();
    }
  } finally { cleanup(); root.remove(); }
  expect(clock.pending()).toBe(0);
});

it('MEC-009-R7 reduced motion shows the final payout immediately and keeps the first-run tip', () => {
  const { root, cleanup } = mountResults({ earned: 12, reduced: true });
  try {
    expect(root.querySelector('[data-qa="results-marbles"]')?.textContent).toBe('+12 marbles');
    expect(root.querySelector('[data-qa="results-tip"]')).not.toBeNull();
  } finally { cleanup(); root.remove(); }
});

it('MEC-009-R7 R8 one marble reads singular in the chip and the button label', () => {
  const { root, cleanup } = mountResults({ earned: 1, reduced: true });
  try {
    expect(root.querySelector('[data-qa="results-marbles"]')?.textContent).toBe('+1 marble');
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

it('MEC-009-R8 unlocked Results button below Play again shows total and navigates once with tap feedback', () => {
  const { root, goMarble, synth, cleanup } = mountResults();
  try {
    const button = root.querySelector<HTMLButtonElement>('[data-qa="results-marble"]')!;
    expect(button).not.toBeNull();
    expect(button.textContent).toBe('Marble machine \u00b7 112');
    expect(root.querySelector('[data-qa="results-again"]')!.nextElementSibling).toBe(button);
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
