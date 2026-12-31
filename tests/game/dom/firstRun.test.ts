// @vitest-environment happy-dom
// The start of a new player on the DOM screens, with real clicks: locks, Game Over, Results, "Tap to continue".
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, memoryStore, save, type SaveDataV2 } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { processEvents } from '../../../src/session/session';
import { createUiBridge } from '../../../src/game/dom/bridge';
import { homeScreen } from '../../../src/game/dom/screens/homeScreen';
import { resultsScreen } from '../../../src/game/dom/screens/resultsScreen';
import type { LoopHooks, PhaserPort } from '../../../src/game/dom/uiBridge';
import { createUiHost, type UiHost } from '../../../src/game/dom/uiHost';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

const BALANCE = loadBalance(), TODAY = 20_000;
const hooks = (): LoopHooks => ({ sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() });

const hosts: UiHost[] = [];
function setup(patch: Partial<SaveDataV2> = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const store = memoryStore(), clock = new FakeClock();
  save(store, { ...defaultSave(), skillCast: false, ...patch });
  const session = createSession({ balance: BALANCE, store, newSeed: () => 1, today: () => TODAY, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const host = createUiHost(root, hooks());
  hosts.push(host);
  const startScene = vi.fn();
  const port: PhaserPort = { prepareRun: d => d(), startScene };
  const loadout = (el: HTMLElement): void => { el.innerHTML = '<p>loadout</p>'; };
  const bridge = createUiBridge({ host, root, session, balance: BALANCE, synth, t, port, clock, screens: { home: homeScreen, results: resultsScreen, loadout } });
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const key = (name: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
  const endRun = (): void => {
    session.startRun(1);
    processEvents(session, [{ type: 'died', cause: 'wall', x: 0, y: 0 }]);
  };
  const shaken = (qa: string) => q(qa)!.querySelector('.d4-nav-ico')!.classList.contains('is-shake');
  return { root, session, clock, synth, host, startScene, bridge, q, key, endRun, shaken };
}

afterEach(() => {
  for (const host of hosts.splice(0)) host.dispose(); // a screen that stays open keeps its guide, which holds the keys
  document.body.innerHTML = '';
});

describe('ONB-R8 R20 the locks on Home', () => {
  it.each([['nav-shop'], ['nav-skill']])('ONB-R20 a tap on %s shakes it and says what opens it; it leads nowhere', qa => {
    const s = setup({ onboarding: 'free' });
    s.bridge.open('home');
    const tab = s.q(qa)!;
    expect(tab.classList.contains('is-locked')).toBe(true);
    expect(tab.getAttribute('aria-disabled')).toBe('true');
    expect(tab.getAttribute('aria-label')).toContain('Play 1 run to unlock');
    expect(s.q(`${qa}-lock`)!.hidden).toBe(false);
    tab.click();
    expect(s.shaken(qa)).toBe(true);
    expect(s.q('nav-toast')!.textContent).toBe('Play 1 run to unlock');
    expect(s.synth.play.mock.calls).toEqual([['nope']]);
    expect(s.startScene).not.toHaveBeenCalled();
  });
  it('ONB-R8 Skin and Settings stay open', () => {
    const s = setup({ onboarding: 'free' });
    s.bridge.open('home');
    s.q('nav-skin')!.click();
    s.q('nav-settings')!.click();
    expect(s.startScene.mock.calls.map(c => c[0])).toEqual(['Characters', 'Settings']);
  });
  it('ONB-R20 after the first run both are open and a dot stands on Skill until it was opened', () => {
    const s = setup({ onboarding: 'free' });
    s.endRun();
    s.bridge.open('home');
    for (const qa of ['nav-shop', 'nav-skill']) {
      expect(s.q(qa)!.classList.contains('is-locked'), qa).toBe(false);
      expect(s.q(`${qa}-lock`)!.hidden, qa).toBe(true);
    }
    expect(s.q('nav-skill-dot')!.hidden).toBe(false);
    s.bridge.open('loadout');
    expect(s.q('nav-skill-dot')!.hidden).toBe(true);
    expect(s.session.onboarding().step).toBe('done');
    s.bridge.open('home');
    expect(s.q('nav-skill-dot')!.hidden).toBe(true);
  });
  it('ONB-R17 opening Skill in the guide does not end the guide', () => {
    const s = setup({ onboarding: 'skill', marbleUnlocked: true });
    s.bridge.open('loadout');
    expect(s.session.onboarding().step).toBe('skill');
  });
  it.each([
    ['play', false], ['free', false], ['skill', false], ['shop', false], ['dot', true], ['done', true],
  ] as const)('ONB-R21 the icon of the daily gift in step %s: %s', (onboarding, shown) => {
    const s = setup({ onboarding });
    s.bridge.open('home');
    expect(s.q('home-gift') !== null).toBe(shown);
  });
});

describe('ONB-R12 Game Over of the first run', () => {
  function card(onlyResults: boolean) {
    const s = setup(), onChoice = vi.fn();
    s.bridge.overlays.deathCard({ lockMs: 300, continueMs: 5000, onlyResults, onChoice });
    return { ...s, onChoice };
  }
  it('ONB-R12 has one button, "Result", from the start and without a countdown', () => {
    const s = card(true);
    expect(s.q('death-again')).toBeNull();
    expect(s.q('death-actions')!.querySelectorAll('button')).toHaveLength(1);
    expect(s.q('death-continue')!.textContent).toBe('Result');
    s.clock.advance(300);
    s.q('death-continue')!.click();
    expect(s.onChoice.mock.calls).toEqual([['results']]);
    expect(s.clock.pending()).toBe(0);
  });
  it('ONB-R12 a tap that is left over from the game is ignored', () => {
    const s = card(true);
    s.q('death-continue')!.click();
    expect(s.onChoice).not.toHaveBeenCalled();
  });
  it('GAMEOVER-R3 every later run keeps both buttons', () => {
    const s = card(false);
    expect(s.q('death-actions')!.querySelectorAll('button')).toHaveLength(2);
  });
});

describe('ONB-R13 Results of the first run', () => {
  function results(patch: Partial<SaveDataV2> = { onboarding: 'play' }) {
    const s = setup(patch);
    s.endRun();
    s.bridge.open('results');
    return s;
  }
  it('ONB-R13 has one button, "Continue", which leads Home', () => {
    const s = results();
    expect([...s.root.querySelectorAll('[data-qa="ui-results"] button')].map(b => b.textContent)).toEqual(['Continue']);
    s.q('results-continue')!.click();
    expect(s.startScene.mock.calls).toEqual([['Home']]);
    expect(s.synth.play).toHaveBeenCalledWith('uiTap');
  });
  it('ONB-R13 has no top row, but its place stays empty: the card stands where it stands after every run', () => {
    const s = results();
    expect(s.q('results-nav')).toBeNull();
    const place = s.root.querySelector('.d4-results-top')!.previousElementSibling!;
    expect([...place.classList]).toEqual(expect.arrayContaining(['d4-results-nav', 'is-empty']));
    expect(place.childElementCount).toBe(0);
  });
  it('ONB-R13 says nothing about the energy or the gift', () => {
    const s = results();
    s.clock.advance(10);
    expect(s.q('results-toast')).toBeNull();
    expect(s.q('results-gift')).toBeNull();
  });
  it.each(['Escape', 'Enter', ' '])('ONB-R13 the key "%s" leads Home and starts no run', name => {
    const s = results();
    s.key(name);
    s.clock.advance(1000);
    expect(s.startScene.mock.calls).toEqual([['Home']]);
  });
  it('RES-V5-R7 the second run has its buttons and the top row again', () => {
    const s = results({ onboarding: 'done' });
    for (const qa of ['results-nav', 'results-again', 'results-home', 'results-skills']) expect(s.q(qa), qa).not.toBeNull();
    expect(s.q('results-continue')).toBeNull();
  });
});

describe('ONB-R11 back in the first run', () => {
  it('ONB-R11 shows only "Tap to continue"; the tap goes on', () => {
    const s = setup(), onResume = vi.fn();
    s.bridge.overlays.showResume(onResume);
    expect(s.host.isModalOpen()).toBe(true);
    expect([...s.root.querySelectorAll('[data-ui-active] button')].map(b => b.textContent)).toEqual(['Tap anywhere to continue']);
    s.q('resume-tap')!.click();
    expect(onResume).toHaveBeenCalledTimes(1);
    s.bridge.overlays.hidePause();
    expect(s.host.isModalOpen()).toBe(false);
  });
  it('ONB-R11 shown twice it stands once; Escape does nothing', () => {
    const s = setup(), onResume = vi.fn();
    s.bridge.overlays.showResume(onResume);
    s.bridge.overlays.showResume(onResume);
    s.key('Escape');
    expect(onResume).not.toHaveBeenCalled();
    expect(s.root.querySelectorAll('[data-qa="resume-tap"]')).toHaveLength(1);
    s.bridge.overlays.hideAll();
    expect(s.q('resume-tap')).toBeNull();
  });
});

describe('ONB-R11 where the words stand', () => {
  it.each([[640, 474], [780, 508]])('ONB-R11 on a screen %i px high they stand under the board, which ends at %i', (height, boardEnd) => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(height);
    const s = setup();
    s.bridge.overlays.showResume(vi.fn());
    expect(s.q('resume-tap')!.style.getPropertyValue('--resume-top')).toBe(`${boardEnd}px`);
    vi.restoreAllMocks();
  });
});
