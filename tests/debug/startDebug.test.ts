// @vitest-environment happy-dom
// DBG-R2 DBG-R6 DBG-R8 what the debug build does to a game, through registry, save and window only.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startDebug } from '../../src/debug';
import { installAudioHandle } from '../../src/debug/audioHandle';
import * as engine from '../../src/game/audio/engine';
import { setLocale, setLocaleOverride } from '../../src/game/i18n';
import { load, memoryStore, SAVE_KEY } from '../../src/meta';
import { loadBalance } from '../support/balance';

vi.mock('phaser', async () => (await import('../support/sceneFakes')).phaserStub());
afterEach(() => { document.body.replaceChildren(); setLocaleOverride(null); setLocale('en'); });

function setup(search: string) {
  const balance = loadBalance(), store = memoryStore(), registry = new Map<string, unknown>(), add = vi.fn();
  const win = { location: { search } } as unknown as Window & Record<string, unknown>;
  const scene = { events: { on: vi.fn() } };
  const game = {
    registry: { get: (k: string) => registry.get(k), set: (k: string, v: unknown) => { registry.set(k, v); } },
    scene: { add, getScene: () => scene },
  } as unknown as import('phaser').Game;
  const build = startDebug({ store, balance, win });
  return { build, game, registry, add, win, store, balance };
}

describe('DBG-R6 DBG-R8 startDebug', () => {
  it('NAV-R6 the Shop is opened through the save flag, before the session loads it', () => {
    const m = setup('?debug=1');
    expect(JSON.parse(m.store.get(SAVE_KEY)!).data.marbleUnlocked).toBe(true);
    const b = m.balance;
    expect(load(m.store, { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins, economy: b.economy }).marbleUnlocked).toBe(true);
  });
  it('DBG-R3 preBoot hands Boot a shot source and a run planner; motion and the art preview only when asked', () => {
    const m = setup('?debug=1');
    m.build.preBoot(m.game);
    expect([...m.registry.keys()].sort()).toEqual(['planRun', 'shotSource']);
    expect(m.add).not.toHaveBeenCalled();
    const asked = setup('?debug=1&motion=off&artPreview=1');
    asked.build.preBoot(asked.game);
    expect(asked.registry.get('motionOff')).toBe(true);
    expect(asked.registry.get('firstScene')).toBe('ArtPreview');
    expect(asked.add).toHaveBeenCalledWith('ArtPreview', expect.any(Function));
  });
  it('DBG-R8 the QA handles are on the window after boot, with the bubble on the screen root', () => {
    const m = setup('?debug=1');
    const root = document.body.appendChild(document.createElement('div'));
    m.build.postBoot(m.game, root);
    expect(m.win.__game).toBe(m.game);
    expect(typeof m.win.__summarize).toBe('function');
    expect(m.win.__audio).toBeDefined();
    expect(root.querySelector('[data-qa="debug-bubble"]')).not.toBeNull();
  });
});

describe('DBG-R8 AUD-R4 the audio handle', () => {
  it('AUD-R4 warns once per sample that failed and keeps the last 50 events', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const win = {} as Window & { __audio?: { events: { type: string }[] } };
    const spy = vi.spyOn(engine, 'observeAudio');
    const remove = installAudioHandle(win);
    const emit = spy.mock.calls[0]![0]!;
    emit('sample-failed', { path: 'audio/sfx/eat.wav', error: 'Error: offline' }, 1);
    for (let i = 0; i < 60; i++) emit('sample', 'eat', i);
    expect(warn.mock.calls).toEqual([['[audio] audio/sfx/eat.wav: using synth fallback', 'Error: offline']]);
    expect(win.__audio!.events).toHaveLength(50);
    remove();
    expect(win.__audio).toBeUndefined();
  });
});
