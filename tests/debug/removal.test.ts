// @vitest-environment happy-dom
// DBG-R7 the game without src/debug: the main flows run, and the debug queries change nothing.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUiBridge } from '../../src/game/dom/bridge';
import { charactersScreen } from '../../src/game/dom/screens/charactersScreen';
import { homeScreen } from '../../src/game/dom/screens/homeScreen';
import { loadoutScreen } from '../../src/game/dom/screens/loadoutScreen';
import { marbleScreen } from '../../src/game/dom/screens/marbleScreen';
import { resultsScreen } from '../../src/game/dom/screens/resultsScreen';
import { settingsScreen } from '../../src/game/dom/screens/settingsScreen';
import type { LoopHooks, PhaserPort } from '../../src/game/dom/uiBridge';
import { createUiHost } from '../../src/game/dom/uiHost';
import { parseGameBalance } from '../../src/game/config/gameBalance';
import { resolveLocale } from '../../src/game/i18n/detect';
import { t } from '../../src/game/text';
import { load, loadLog, memoryStore, SAVE_KEY, summarizeLog, type KeyValueStore } from '../../src/meta';
import { createSession } from '../../src/session';
import json from '../../config/balance.json';
import { FakeClock } from '../game/dom/fakeClock';
import { grantCoins, grantMarbles } from '../support/grantCoins';
import { playerStore } from '../support/playerStore';

// an empty module: whatever imported it would find nothing
vi.mock('../../src/debug/index', () => ({}));
vi.mock('../../src/game/audio/engine', () => ({ getAudioEngine: () => ({ dispatch: vi.fn(), setVolumes: vi.fn(), setScreen: vi.fn() }) }));
afterEach(() => { window.history.replaceState({}, '', '/'); document.body.replaceChildren(); });

function app(store: KeyValueStore = memoryStore()) {
  window.history.replaceState({}, '', '/?debug=1&level=12&lang=xx&motion=off&artPreview=1');
  const root = document.body.appendChild(document.createElement('div'));
  root.id = 'ui-root';
  const balance = parseGameBalance(structuredClone(json));
  const session = createSession({ balance, store, newSeed: () => 7, today: () => 20_000, now: () => 0 });
  const hooks = { sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() } as unknown as LoopHooks;
  const host = createUiHost(root, hooks);
  const started: unknown[] = [];
  const port: PhaserPort = {
    prepareRun: done => done(),
    startScene: (key, data) => {
      started.push([key, data]);
      if (key !== 'Game') return;
      const run = data as { level: number; source: 'home' | 'results'; unranked: boolean };
      session.startRun(run.level, run.source, run.unranked);
    },
  };
  const clock = new FakeClock();
  const bridge = createUiBridge({ host, root, session, balance, synth: { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() }, t, port,
    clock, screens: { home: homeScreen, characters: charactersScreen, loadout: loadoutScreen, marble: marbleScreen, results: resultsScreen,
      settings: settingsScreen } });
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const debugThings = (): string[] => [
    ...[...document.querySelectorAll<HTMLElement>('[data-qa], [class]')].flatMap(n => `${n.dataset.qa ?? ''} ${n.getAttribute('class') ?? ''}`
      .split(/\s+/).filter(name => /debug|^dbg-/.test(name))),
    ...['__game', '__audio', '__summarize'].filter(name => name in window),
  ];
  return { root, balance, store, session, bridge, started, clock, q, debugThings };
}

describe('DBG-R7 the game without the debug build', () => {
  it('DBG-R6 a new save keeps the Shop locked, no coins and no skins; no screen grows a debug control', () => {
    const m = app();
    for (const id of ['home', 'characters', 'loadout', 'marble', 'settings', 'results'] as const) {
      m.bridge.open(id);
      expect([id, m.debugThings()]).toEqual([id, []]);
    }
    m.bridge.open('home');
    expect(m.q('nav-shop')!.classList.contains('is-locked')).toBe(true);
    expect(m.session.skinsModel()).toMatchObject({ coins: 0, equipped: 'snake' });
    expect(m.session.skinsModel().skins.filter(s => s.owned)).toHaveLength(1);
    expect(m.store.get(SAVE_KEY)).toBeNull();
    expect(resolveLocale(null, ['vi'])).toBe('vi');
  });

  it('DBG-R7 a run from Home starts at level 1, counts and ends; then a skin is bought, equipped and a marble shot', () => {
    const m = app(playerStore()); // ONB-R7 a new player has no PLAY yet
    m.bridge.open('home');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    m.clock.advance(5000);
    expect(m.started.at(-1)).toEqual(['Game', { level: 1, source: 'home', unranked: false }]);
    m.session.quit();
    const log = loadLog(m.store);
    expect(log.entries.map(e => e.type)).toEqual(['run_start', 'run_end']);
    expect(JSON.stringify(log)).not.toMatch(/debug/);
    expect(summarizeLog(log, 600000).runs).toBe(1);
    expect(() => m.session.startRun(12)).toThrow(RangeError);

    grantCoins(m.session, m.store);
    const pup = m.session.skinsModel().skins.find(s => !s.owned && s.price !== null)!.id;
    expect(m.session.buySkin(pup)).toEqual({ ok: true, gain: null });
    expect(m.session.equipSkin(pup)).toBe(true);
    grantMarbles(m.session, m.store, 1);
    const marbles = m.session.marbleModel().marbles;
    m.bridge.open('marble');
    m.q('marble-push')!.click();
    expect(m.session.marbleModel().marbles).toBe(marbles - 1);
    expect(m.debugThings()).toEqual([]);
  });

  it('DBG-R6 a save and a log written by the debug build load as before', () => {
    const store = memoryStore();
    const balance = parseGameBalance(structuredClone(json));
    const first = createSession({ balance, store, newSeed: () => 7, today: () => 20_000, now: () => 0 });
    first.startRun(12, 'home', true);
    first.quit();
    const log = loadLog(store);
    expect(log.entries[0]).toMatchObject({ type: 'run_start', debug: true });
    expect(summarizeLog(log, 600000).runs).toBe(0);
    const rules = { skillIds: balance.loadout.order, maxLevel: balance.level.maxLevel, carryMax: balance.checkpoints.carryMax, skins: balance.skins, economy: balance.economy };
    expect(load(store, rules).bestScore).toBe(0);
  });
});
