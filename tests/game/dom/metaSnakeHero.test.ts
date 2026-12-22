// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memoryStore } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { setActiveSkin } from '../../../src/game/art/skins';
import { setCelebrationFx } from '../../../src/game/dom/confetti';
import { charactersScreen } from '../../../src/game/dom/screens/charactersScreen';
import { createHomeScreen } from '../../../src/game/dom/screens/homeScreen';
import { loadoutScreen } from '../../../src/game/dom/screens/loadoutScreen';
import { resultsScreen } from '../../../src/game/dom/screens/resultsScreen';
import type { LoopHooks, MetaHeroPort, MetaHeroSlot, UiBridge } from '../../../src/game/dom/uiBridge';
import { createUiHost } from '../../../src/game/dom/uiHost';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { grantCoins } from '../../support/grantCoins';
import { FakeClock } from './fakeClock';
import { readRepoText } from './readText';

const stores = new WeakMap<object, ReturnType<typeof memoryStore>>();
const grant = (session: Parameters<typeof grantCoins>[0]): void => grantCoins(session, stores.get(session)!);

function makeMetaHeroSpy() {
  const setSlot = vi.fn((_slot: MetaHeroSlot | null) => true);
  const play = vi.fn();
  const metaHero: MetaHeroPort = {
    setSlot,
    play,
    isLive: () => true,
  };
  return { metaHero, setSlot, play };
}

function makeBridge(metaHero: MetaHeroPort) {
  const balance = loadBalance();
  const store = memoryStore();
  const session = createSession({ balance, store, newSeed: () => 1, now: () => 0 });
  stores.set(session, store);
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() };
  const bridge: UiBridge = {
    session,
    balance,
    synth,
    t,
    overlays: { isModalOpen: () => false, showPause: vi.fn(), hidePause: vi.fn(), countdown: vi.fn(), deathCard: vi.fn(), hideAll: vi.fn() },
    metaHero,
    open: () => Symbol('x'),
    close: () => true,
    startRun: vi.fn(),
    playAgain: vi.fn(),
    goSettings: vi.fn(),
    goCharacters: vi.fn(),
    goLoadout: vi.fn(), goMarble: vi.fn(),
    goHome: vi.fn(),
    openSettingsOverlay: vi.fn(),
    syncReducedMotion: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    quitToHome: vi.fn(),
  };
  return { bridge, session, synth };
}

afterEach(() => {
  setActiveSkin('snake');
  setCelebrationFx(null);
});

describe('ANIM-SNAKE-R10..R12 DOM meta screen bindings & fallback', () => {
  it('ANIM-SNAKE-R11 Home binds snake hero slot, emits poke on tap, and clears slot on unmount', () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const { metaHero, setSlot, play } = makeMetaHeroSpy();
    const { bridge, synth } = makeBridge(metaHero);
    const clock = new FakeClock();

    const cleanup = createHomeScreen()(root, { bridge, debug: false, clock }) || (() => {});
    expect(setSlot).toHaveBeenCalledTimes(1);
    expect(setSlot.mock.calls[0]?.[0]).toMatchObject({ skin: 'snake' });

    const heroEl = root.querySelector<HTMLElement>('[data-qa="hero-snake"]')!;
    heroEl.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(play).toHaveBeenCalledWith('poke');
    expect(synth.play.mock.calls).toEqual([['skinVoice', 'snake', 'uiTap']]); // SKV-R2

    cleanup();
    expect(setSlot).toHaveBeenLastCalledWith(null);
    root.remove();
  });

  it('ANIM-SNAKE-R11 Characters binds preview skin, emits poke/denied/celebrate, and clears on unmount', () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    setCelebrationFx({ burst: vi.fn(() => () => {}) });
    const { metaHero, setSlot, play } = makeMetaHeroSpy();
    const { bridge, session } = makeBridge(metaHero);
    const clock = new FakeClock();

    const cleanup = charactersScreen(root, { bridge, debug: true, clock }) || (() => {});
    expect(setSlot).toHaveBeenLastCalledWith(expect.objectContaining({ skin: 'snake' }));

    // Tap snake hero -> poke
    const heroEl = root.querySelector<HTMLElement>('[data-qa="hero-snake"]')!; // META3-R28 the poke fires on a real tap (down + up in place)
    for (const type of ['pointerdown', 'pointerup']) heroEl.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 5, clientY: 5 }));
    expect(play).toHaveBeenCalledWith('poke');

    // META3-R11 locked capy -> the rig slot is cleared (silhouette on the stage); clicking Need emits denied
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-capy"]')?.click();
    expect(setSlot).toHaveBeenLastCalledWith(null);
    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    expect(play).toHaveBeenCalledWith('denied');

    // Grant coins & buy ginger -> emits celebrate
    grant(session);
    root.querySelector<HTMLButtonElement>('[data-qa="chars-token-ginger"]')?.click();
    root.querySelector<HTMLButtonElement>('[data-qa="chars-action"]')?.click();
    expect(play).toHaveBeenCalledWith('celebrate');

    cleanup();
    expect(setSlot).toHaveBeenLastCalledWith(null);
    root.remove();
  });

  it('RES-B-R5 Results no longer mounts the hero (supersedes ANIM-SNAKE-R11 / ANIM-CAPY-R4 on Results), even on a new best', () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    setCelebrationFx({ burst: vi.fn(() => () => {}) });
    const { metaHero, setSlot, play } = makeMetaHeroSpy();
    const { bridge, session } = makeBridge(metaHero);
    const clock = new FakeClock();

    // New best run with snake skin -> hero mounted + celebrate emitted
    session.summary = () => ({
      score: 120,
      bestScore: 120,
      newBest: true,
      level: 3,
      startLevel: 1,
      levelsCleared: 2,
      cause: 'wall',
      won: false,
      eaten: 12,
      marblesEarned: 12,
      marblesTotal: 12,
      biome: 1,
      newCheckpoints: [],
      carriedEnergy: 0,
      firstRun: false,
    });
    const clean = resultsScreen(root, { bridge, debug: false, clock }) || (() => {});
    expect(root.querySelector('.d4-results-hero-wrap')).toBeNull();
    clock.advance(1000);
    expect(setSlot).not.toHaveBeenCalledWith(expect.objectContaining({ skin: expect.any(String) }));
    expect(play).not.toHaveBeenCalledWith('celebrate');
    clean();
    root.remove();
  });

  it('META3-R24 Loadout no longer mounts a hero slot (snake, ginger or pup)', () => {
    const root = document.createElement('div');
    document.body.appendChild(root);
    const { metaHero, setSlot } = makeMetaHeroSpy();
    const { bridge } = makeBridge(metaHero);
    const clock = new FakeClock();
    for (const skin of ['snake', 'ginger', 'pup'] as const) {
      setActiveSkin(skin);
      const clean = loadoutScreen(root, { bridge, debug: false, clock, params: { level: 5 } }) || (() => {});
      expect(root.querySelector('.d4-loadout-hero-wrap')).toBeNull();
      clean();
    }
    expect(setSlot).not.toHaveBeenCalled();
    root.remove();
  });

  it('ANIM-SNAKE-R12 uiHost toggles d4-live-snake-hero with live WebGL rig and clears on Reduce Motion; CSS hides only snake img', async () => {
    const root = document.createElement('div');
    let reduced = false;
    let snakeReady = true;
    const hooks: LoopHooks = {
      sleep: vi.fn(),
      wake: vi.fn(),
      inputEnabled: vi.fn(),
      keyboardCapture: vi.fn(),
      canvasVisible: vi.fn(),
      setMetaBg: active => active,
      isSnakeRigReady: () => snakeReady,
    };
    const host = createUiHost(root, hooks, { reduceMotion: () => reduced });
    const tok = host.mount({ id: 'home', kind: 'screen', render: () => {} });
    expect(root.classList.contains('d4-live-snake-hero')).toBe(true);

    reduced = true;
    host.syncReducedMotion();
    expect(root.classList.contains('d4-live-snake-hero')).toBe(false);

    reduced = false;
    snakeReady = false;
    host.syncReducedMotion();
    expect(root.classList.contains('d4-live-snake-hero')).toBe(false);

    snakeReady = true;
    host.syncReducedMotion();
    expect(root.classList.contains('d4-live-snake-hero')).toBe(true);

    host.close(tok);
    expect(root.classList.contains('d4-live-snake-hero')).toBe(false);
    host.dispose();

    const css = await readRepoText('src/game/dom/styles/mystic.css');
    expect(css).toContain('#ui-root.d4-live-bg .d4-hero.is-rig-live .d4-hero-img');
  });

  it('ANIM-CAT-R7 Characters halo is hidden while a live rig is shown (DOM halo would wash out the Phaser rig drawn below it)', async () => {
    const css = await readRepoText('src/game/dom/styles/mystic.css');
    expect(css).toContain('#ui-root.d4-live-bg.d4-live-any-hero .d4-chars-halo');
  });

  it('ANIM-CAT-R6 uiHost toggles live hero classes for ginger and tuxedo and mystic.css hides their DOM portraits only', async () => {
    const root = document.createElement('div');
    let reduced = false;
    let ready = true;
    const hooks: LoopHooks = {
      sleep: vi.fn(),
      wake: vi.fn(),
      inputEnabled: vi.fn(),
      keyboardCapture: vi.fn(),
      canvasVisible: vi.fn(),
      setMetaBg: active => active,
      isSnakeRigReady: () => ready,
    };
    const host = createUiHost(root, hooks, { reduceMotion: () => reduced });
    const tok = host.mount({ id: 'home', kind: 'screen', render: () => {} });
    expect(root.classList.contains('d4-live-snake-hero')).toBe(true);
    expect(root.classList.contains('d4-live-ginger-hero')).toBe(true);
    expect(root.classList.contains('d4-live-tuxedo-hero')).toBe(true);

    reduced = true;
    host.syncReducedMotion();
    expect(root.classList.contains('d4-live-ginger-hero')).toBe(false);
    expect(root.classList.contains('d4-live-tuxedo-hero')).toBe(false);

    reduced = false;
    ready = false;
    host.syncReducedMotion();
    expect(root.classList.contains('d4-live-ginger-hero')).toBe(false);
    expect(root.classList.contains('d4-live-tuxedo-hero')).toBe(false);

    ready = true;
    host.syncReducedMotion();
    expect(root.classList.contains('d4-live-ginger-hero')).toBe(true);
    expect(root.classList.contains('d4-live-tuxedo-hero')).toBe(true);

    host.close(tok);
    expect(root.classList.contains('d4-live-ginger-hero')).toBe(false);
    expect(root.classList.contains('d4-live-tuxedo-hero')).toBe(false);
    host.dispose();

    const css = await readRepoText('src/game/dom/styles/mystic.css');
    expect(css).toContain('#ui-root.d4-live-bg .d4-hero.is-rig-live .d4-hero-img');
  });
});
