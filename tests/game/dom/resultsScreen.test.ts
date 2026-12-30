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
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, today: () => 20_000, now: () => 0 });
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
  const cleanup = resultsScreen(root, { bridge, clock }) || (() => {});
  return { root, session, synth, playAgain, goHome, goLoadout, goMarble, clock, cleanup };
}


const click = (b: Element | null): void => { b?.dispatchEvent(new MouseEvent('click', { bubbles: true })); };
const qa = (root: HTMLElement, id: string): HTMLElement | null => root.querySelector<HTMLElement>(`[data-qa="${id}"]`);

describe('RES-V5 Results screen "B revised"', () => {
  afterEach(() => {
    setActiveSkin('snake');
    setCelebrationFx(null);
  });

  it('RES-V5-R1 star sits in the top bar between Characters and Settings, opens the Marble machine once with tap feedback', () => {
    const { root, goMarble, synth, cleanup } = mountResults();
    try {
      const star = qa(root, 'results-marble')!;
      expect(star.parentElement).toBe(qa(root, 'results-nav'));
      expect([...star.parentElement!.children].map(c => c.getAttribute('data-qa')))
        .toEqual(['results-characters', 'results-marble', 'results-settings']);
      click(star);
      expect(goMarble).toHaveBeenCalledTimes(1);
      expect(synth.play).toHaveBeenCalledWith('uiTap');
    } finally { cleanup(); root.remove(); }
  });

  it('AUD-R19 Play again plays the start sound, not the tap', () => {
    const { root, synth, cleanup } = mountResults();
    try {
      click(qa(root, 'results-again'));
      expect(synth.play.mock.calls).toEqual([['uiGo']]);
    } finally { cleanup(); root.remove(); }
  });

  it('RES-V5-R1 star shows a dot and no number when marbles are owned', () => {
    const { root, cleanup } = mountResults();
    try {
      const star = qa(root, 'results-marble')!;
      expect(qa(root, 'results-marble-dot')).not.toBeNull();
      expect(star.textContent!.trim()).toBe('');
      expect(star.getAttribute('aria-label')).toBe('Marble machine, 112 marbles');
    } finally { cleanup(); root.remove(); }
  });

  it('RES-V5-R1 no dot with zero marbles; star hidden when locked', () => {
    const zero = mountResults({ over: { marblesTotal: 0 } });
    try {
      expect(qa(zero.root, 'results-marble')).not.toBeNull();
      expect(qa(zero.root, 'results-marble-dot')).toBeNull();
    } finally { zero.cleanup(); zero.root.remove(); }
    const locked = mountResults({ unlocked: false });
    try { expect(qa(locked.root, 'results-marble')).toBeNull(); }
    finally { locked.cleanup(); locked.root.remove(); }
  });

  it('RES-V5-R2 title is visible: game over / new best / victory', () => {
    const over = mountResults();
    try {
      const title = qa(over.root, 'results-title')!;
      expect(title.textContent).toBe(t('results.d4.gameOver'));
      expect(title.classList.contains('d4-sr-only')).toBe(false);
    } finally { over.cleanup(); over.root.remove(); }
    const best = mountResults({ reduced: true, over: { newBest: true, firstRun: false, score: 50, bestScore: 50 } });
    try {
      expect(qa(best.root, 'results-title')!.textContent).toBe(t('results.d4.newBest'));
      expect(best.root.querySelector('.d4-results')!.classList.contains('is-gold')).toBe(true);
    } finally { best.cleanup(); best.root.remove(); }
    const win = mountResults({ over: { won: true, cause: 'clear' } });
    try {
      expect(qa(win.root, 'results-title')!.textContent).toBe(t('results.d4.victory'));
      expect(win.root.querySelector('.d4-results')!.classList.contains('is-win')).toBe(true);
      expect(qa(win.root, 'results-bubble')!.textContent).toBe(t('results.won'));
    } finally { win.cleanup(); win.root.remove(); }
  });

  it('RES-V5-R3 card has score, best pill and two tiles LEVEL and MANGOES', () => {
    const { root, cleanup } = mountResults({ over: { level: 7, eaten: 18 } });
    try {
      const card = qa(root, 'results-card')!;
      expect(card.querySelector('[data-qa="results-score"]')).not.toBeNull();
      expect(card.querySelector('[data-qa="results-best"]')).not.toBeNull();
      expect(card.querySelector('[data-qa="results-tile-level"] b')!.textContent).toBe('7');
      expect(card.querySelector('[data-qa="results-tile-mangoes"] b')!.textContent).toBe('18');
      expect(card.querySelector('[data-qa="results-tile-mangoes"]')!.textContent).toContain(t('results.mangoesLabel'));
      for (const id of ['results-marbles', 'results-chip-next', 'results-chip-level', 'results-tile-biome', 'results-stage']) {
        expect(qa(root, id)).toBeNull();
      }
    } finally { cleanup(); root.remove(); }
  });

  it('RES-V5-R4 progress normal: next checkpoint and level / next', () => {
    const { root, clock, cleanup } = mountResults({ milestone: { reach: 10, requiresClear: false }, over: { level: 7 } });
    try {
      const p = qa(root, 'results-progress')!;
      expect(p.textContent).toContain(t('results.cpNext'));
      expect(p.textContent).toContain('L7 / L10');
      expect(p.classList.contains('is-unlocked')).toBe(false);
      clock.advance(1);
      expect(qa(root, 'results-progress-fill')!.style.width).toBe('70%');
    } finally { cleanup(); root.remove(); }
  });

  it('RES-V5-R4 progress after a checkpoint unlock is highlighted', () => {
    const { root, cleanup } = mountResults({ allRows: true, milestone: { reach: 15, requiresClear: false } });
    try {
      const p = qa(root, 'results-progress')!;
      expect(p.classList.contains('is-unlocked')).toBe(true);
      expect(p.textContent).toContain(t('results.cpUnlocked', { level: 5 }));
      expect(p.textContent).toContain('L15');
    } finally { cleanup(); root.remove(); }
  });

  it('RES-V5-R4 victory shows all clear full bar even with no next milestone', () => {
    const { root, clock, cleanup } = mountResults({ over: { won: true, cause: 'clear' }, milestone: null });
    try {
      const p = qa(root, 'results-progress')!;
      expect(p.classList.contains('is-win')).toBe(true);
      expect(p.textContent).toContain(t('results.allClear', { n: 30 }));
      expect(p.textContent).toContain('30 / 30');
      clock.advance(1);
      expect(qa(root, 'results-progress-fill')!.style.width).toBe('100%');
    } finally { cleanup(); root.remove(); }
  });

  it('RES-V5-R4 no next milestone and not a win hides the block', () => {
    const { root, cleanup } = mountResults({ milestone: null });
    try { expect(qa(root, 'results-progress')).toBeNull(); }
    finally { cleanup(); root.remove(); }
  });

  it('RES-V5-R4 Reduce Motion shows the bar filled at once', () => {
    const { root, cleanup } = mountResults({ reduced: true, milestone: { reach: 10, requiresClear: false }, over: { level: 7 } });
    try { expect(qa(root, 'results-progress-fill')!.style.width).toBe('70%'); }
    finally { cleanup(); root.remove(); }
  });

  it('RES-V5-R6 toast holds energy only and sits above PLAY AGAIN', () => {
    const { root, clock, cleanup } = mountResults({ allRows: true });
    try {
      const toast = qa(root, 'results-toast')!;
      expect(toast.textContent).toBe(''); // filled after insertion so the live region announces it
      expect(toast.nextElementSibling).toBe(qa(root, 'results-again'));
      clock.advance(1);
      expect(toast.textContent).toBe(t('results.carryValue', { n: 18 }));
      clock.advance(loadBalance().ui.results.toastMs + 50);
      // keeps its space (fades out) so the card above does not jump
      expect(qa(root, 'results-toast')).toBe(toast);
      expect(toast.classList.contains('is-done')).toBe(true);
      expect(toast.getAttribute('aria-hidden')).toBe('true');
    } finally { cleanup(); root.remove(); }
  });

  it('RES-V5-R4 bar forces a layout at 0% before filling so the CSS transition runs', () => {
    const reads: string[] = [];
    const spy = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
      if (this.dataset.qa === 'results-progress-fill') reads.push(this.style.width);
      return 0;
    });
    const { root, clock, cleanup } = mountResults({ milestone: { reach: 10, requiresClear: false }, over: { level: 7 } });
    try {
      clock.advance(1);
      expect(reads).toContain('0%');
      expect(qa(root, 'results-progress-fill')!.style.width).toBe('70%');
    } finally { spy.mockRestore(); cleanup(); root.remove(); }
  });

  it('RES-V5-R4 a milestone that needs a clear says so instead of L / L', () => {
    const { root, cleanup } = mountResults({ milestone: { reach: 30, requiresClear: true }, over: { level: 25 } });
    try {
      const p = qa(root, 'results-progress')!;
      expect(p.textContent).toContain(t('results.nextCpClear', { level: 30 }));
      expect(p.textContent).not.toContain('L25 / L30');
    } finally { cleanup(); root.remove(); }
  });

  it('RES-V5-R6 no toast without carried energy; reduced motion drops the slide', () => {
    const plain = mountResults({ over: { newCheckpoints: [5] } });
    try { expect(qa(plain.root, 'results-toast')).toBeNull(); }
    finally { plain.cleanup(); plain.root.remove(); }
    const red = mountResults({ allRows: true, reduced: true });
    try { expect(qa(red.root, 'results-toast')!.classList.contains('is-slide')).toBe(false); }
    finally { red.cleanup(); red.root.remove(); }
  });

  it('RES-V5-R7 footer: PLAY AGAIN then Home | Skills row; Home alone when no skill', () => {
    const withSkill = mountResults({ unlockSkills: true });
    try {
      const row = qa(withSkill.root, 'results-sub-actions')!;
      expect(qa(withSkill.root, 'results-again')!.nextElementSibling).toBe(row);
      expect([...row.children].map(c => c.getAttribute('data-qa'))).toEqual(['results-home', 'results-skills']);
      expect(qa(withSkill.root, 'results-skills')!.textContent).toContain(t('results.skills'));
      click(qa(withSkill.root, 'results-skills'));
      expect(withSkill.goLoadout).toHaveBeenCalledTimes(1);
      expect(withSkill.goLoadout).toHaveBeenCalledWith(undefined, true); // NAV-R11
    } finally { withSkill.cleanup(); withSkill.root.remove(); }
    const noSkill = mountResults();
    try {
      expect([...qa(noSkill.root, 'results-sub-actions')!.children].map(c => c.getAttribute('data-qa'))).toEqual(['results-home']);
    } finally { noSkill.cleanup(); noSkill.root.remove(); }
  });

  it('RES-V5-R7 Play again and Home navigate; cleanup leaves no pending timers', () => {
    const { root, playAgain, goHome, clock, cleanup } = mountResults({ allRows: true, over: { newBest: true, firstRun: false, score: 50, bestScore: 50 } });
    click(qa(root, 'results-again'));
    expect(playAgain).toHaveBeenCalledTimes(1);
    click(qa(root, 'results-home'));
    expect(goHome).toHaveBeenCalledTimes(1);
    cleanup();
    expect(clock.pending()).toBe(0);
    root.remove();
  });

  it('RES-V5-R3 new-best path: gold Best pill and the confetti layer lands inside the card', () => {
    const bursts: HTMLElement[] = [];
    setCelebrationFx({ burst: c => { bursts.push(c); return () => {}; } });
    const { root, cleanup, synth } = mountResults({ reduced: true, over: { newBest: true, firstRun: false, score: 50, bestScore: 50 } });
    try {
      expect(synth.play).toHaveBeenCalledWith('newBest'); // AUD-R15
      expect(qa(root, 'results-best')!.classList.contains('is-gold')).toBe(true);
      expect(bursts).toHaveLength(1);
      expect(bursts[0]!.getAttribute('data-qa')).toBe('results-card');
    } finally { cleanup(); root.remove(); }
  });
});
