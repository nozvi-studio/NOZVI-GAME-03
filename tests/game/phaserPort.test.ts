import { afterEach, describe, expect, it, vi } from 'vitest';
import { setActiveSkin } from '../../src/game/art/skins';

const h = vi.hoisted(() => ({ goTo: vi.fn(), ensureCalls: [] as { scene: unknown; skins: readonly string[]; done: () => void }[] }));
vi.mock('phaser', () => ({ default: { Scene: class {} } }));
vi.mock('../../src/game/motion', () => ({ goTo: h.goTo }));
vi.mock('../../src/game/art/capyTextures', () => ({
  ensureSkinTextures: (scene: unknown, skins: readonly string[], done: () => void) => {
    h.ensureCalls.push({ scene, skins, done });
  },
}));

import { createPhaserPort, loadActiveHeads } from '../../src/game/scenes/phaserPort';
import { beginRun } from '../../src/game/scenes/ui';

const flush = (): Promise<void> => new Promise(r => setTimeout(r, 0));

describe('ASSET-R8 PhaserPort.prepareRun and beginRun', () => {
  afterEach(() => {
    h.goTo.mockReset();
    h.ensureCalls.length = 0;
    setActiveSkin('snake');
  });

  it('ASSET-R8 prepareRun wakes a slept loop, then calls back when the run assets are in', async () => {
    const order: string[] = [];
    let ready = (): void => undefined;
    const run = { background: vi.fn(), prepare: () => { order.push('prepare'); return new Promise<void>(done => { ready = done; }); } };
    const game = { loop: { wake: () => { order.push('wake'); } }, registry: { get: (k: string) => k === 'runAssets' ? run : undefined }, scene: { getScenes: () => [], getScene: () => null } };
    const done = vi.fn();
    createPhaserPort(game as never).prepareRun(done);
    expect(order).toEqual(['wake', 'prepare']);
    await flush();
    expect(done).not.toHaveBeenCalled();
    ready(); await flush();
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('D4-P3-R3 startScene wakes a slept Phaser loop before doing Phaser work', () => {
    const order: string[] = [];
    const game = {
      loop: { wake: () => { order.push('wake'); } },
      scene: { getScenes: () => { order.push('getScenes'); return [{}]; }, getScene: () => null },
    };
    h.goTo.mockImplementation(() => order.push('goTo'));
    createPhaserPort(game as never).startScene('Characters', undefined);
    expect(order).toEqual(['wake', 'getScenes', 'goTo']);
  });

  it('MEC-011 loadActiveHeads loads the heads of the skin equipped now, on the screen the player is on', async () => {
    setActiveSkin('ginger');
    const home = { scene: { key: 'Home' } };
    const game = { scene: { getScenes: () => [{ scene: { key: 'RigLoader' } }, { scene: { key: 'MetaBg' } }, home], getScene: () => null } };
    const loaded = vi.fn();
    void loadActiveHeads(game as never).then(loaded);
    expect(h.ensureCalls[0]).toMatchObject({ scene: home, skins: ['ginger'] });
    h.ensureCalls[0]!.done(); await flush();
    expect(loaded).toHaveBeenCalledTimes(1);
  });

  it('MOT-2-R11 beginRun starts the session run, then opens Game', () => {
    const startRun = vi.fn();
    beginRun({ registry: { get: () => ({ startRun }) }, scene: { launch: vi.fn() } } as never, 4, 'results', false);
    expect(startRun).toHaveBeenCalledWith(4, 'results', false);
    expect(h.goTo).toHaveBeenCalledTimes(1);
  });
});
