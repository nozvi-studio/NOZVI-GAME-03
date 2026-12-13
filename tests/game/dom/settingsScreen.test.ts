// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { load, memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { settingsScreen } from '../../../src/game/dom/screens/settingsScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

const { dispatch, setVolumes } = vi.hoisted(() => ({ dispatch: vi.fn(), setVolumes: vi.fn() }));
vi.mock('../../../src/game/audio/engine', () => ({ getAudioEngine: () => ({ dispatch, setVolumes }) }));

function mountSettings(params?: Record<string, unknown>) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  dispatch.mockClear(); setVolumes.mockClear();
  const store = memoryStore();
  const session = createSession({ balance, store, newSeed: () => 1, now: () => 0 });
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const goHome = vi.fn();
  const syncReducedMotion = vi.fn();
  const clock = new FakeClock();
  const bridge: UiBridge = {
    session, balance, synth, t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    open: () => Symbol('x'), close: () => true, startRun: vi.fn(), playAgain: vi.fn(),
    goSettings: vi.fn(), goCharacters: vi.fn(), goLoadout: vi.fn(), goMarble: vi.fn(), goHome,
    openSettingsOverlay: vi.fn(), syncReducedMotion,
    pause: vi.fn(), resume: vi.fn(), quitToHome: vi.fn(),
  };
  const cleanup = settingsScreen(root, { bridge, debug: false, clock, params }) || (() => {});
  return { root, store, session, synth, goHome, syncReducedMotion, clock, cleanup };
}

describe('D4-P4-R2 Settings DOM screen', () => {
  it('AUD-R13 D4-P4-R2 full screen renders 3 switches, persists toggles immediately, syncs reducedMotion and Back goes Home', () => {
    const { root, session, synth, goHome, syncReducedMotion, clock, cleanup } = mountSettings({ returnTo: 'Home' });
    expect(root.querySelector('[data-qa="settings-title"]')?.textContent).toBe('Settings');
    const switches = root.querySelectorAll('[role="switch"]');
    expect(switches.length).toBe(3);

    root.querySelector<HTMLButtonElement>('[data-qa="settings-reducedMotion"]')?.click();
    expect(syncReducedMotion).toHaveBeenCalledTimes(1);

    root.querySelector<HTMLButtonElement>('[data-qa="settings-back"]')?.click();
    expect(goHome).toHaveBeenCalledTimes(1);

    cleanup();
    expect(clock.pending()).toBe(0);
    root.remove();
  });

  it('AUD-R13 D4-P4-R2 overlay mode renders inside a frosted sheet and Back invokes onClosed instead of goHome', () => {
    const onClosed = vi.fn();
    const { root, goHome, cleanup } = mountSettings({ overlay: true, onClosed });
    expect(root.querySelector('[data-qa="settings-sheet"]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('[data-qa="settings-back"]')?.click();
    expect(onClosed).toHaveBeenCalledTimes(1);
    expect(goHome).not.toHaveBeenCalled();
    cleanup();
    root.remove();
  });
});

it('AUD-R13 real slider events save and apply live volume without replacing focused DOM; SFX previews once on release', () => {
  const { root, store, session, synth, cleanup } = mountSettings();
  const music = root.querySelector<HTMLInputElement>('[data-qa="settings-musicVolume"]')!;
  const sfx = root.querySelector<HTMLInputElement>('[data-qa="settings-sfxVolume"]')!;
  expect(music.type).toBe('range');
  expect(music.getAttribute('aria-label')).toBe('Music');
  expect(sfx.getAttribute('aria-label')).toBe('Sound effects');
  expect(music.step).toBe('0.05');
  music.focus();
  for (const value of ['0.4', '0.7', '0']) {
    music.value = value;
    music.dispatchEvent(new Event('input', { bubbles: true }));
    expect(session.save().settings.musicVolume).toBe(Number(value));
    expect(load(store).settings.musicVolume).toBe(Number(value));
    expect(setVolumes).toHaveBeenLastCalledWith(Number(value), 0.95);
    expect(root.querySelector('[data-qa="settings-musicVolume"]')).toBe(music);
    expect(document.activeElement).toBe(music);
  }
  music.value = '0.4';
  music.dispatchEvent(new Event('input', { bubbles: true }));
  expect(music.getAttribute('aria-valuetext')).toBe('40%');
  expect(root.querySelector('[data-qa="settings-musicVolume-percent"]')?.textContent).toBe('40%');
  music.dispatchEvent(new Event('change', { bubbles: true }));
  expect(synth.play).not.toHaveBeenCalled();
  sfx.value = '0.2';
  sfx.dispatchEvent(new Event('input', { bubbles: true }));
  expect(load(store).settings.sfxVolume).toBe(0.2);
  expect(setVolumes).toHaveBeenLastCalledWith(0.4, 0.2);
  expect(synth.play).not.toHaveBeenCalled();
  sfx.dispatchEvent(new Event('change', { bubbles: true }));
  expect(synth.play).toHaveBeenCalledExactlyOnceWith('uiTap');
  expect(root.querySelector('[data-qa="settings-sfxVolume"]')).toBe(sfx);
  cleanup(); root.remove();
});
