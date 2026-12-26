import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ goTo: vi.fn() }));
vi.mock('../../src/game/platform/reportLater', () => ({ reportLater: vi.fn() }));
vi.mock('phaser', () => ({ default: { Scene: class {} } }));
vi.mock('../../src/game/motion', () => ({ goTo: h.goTo }));

import { reportLater } from '../../src/game/platform/reportLater';
import { createPhaserPort } from '../../src/game/scenes/phaserPort';
import { beginRun } from '../../src/game/scenes/ui';

const flush = (): Promise<void> => new Promise(r => setTimeout(r, 0));

describe('ASSET-R8 PhaserPort.prepareRun and beginRun', () => {
  afterEach(() => {
    h.goTo.mockReset();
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

  it('META-BG-R2 SKA-R12b the parallel background and loader scenes are never the screen the player is on', () => {
    const home = { scene: { key: 'Home' } };
    const others = ['AssetLoader', 'RigLoader', 'MetaBg'].map(key => ({ scene: { key } }));
    createPhaserPort({ scene: { getScenes: () => [...others, home], getScene: () => null } } as never).startScene('Characters');
    expect(h.goTo.mock.calls[0]![0]).toBe(home);
  });

  it('ASSET-R8 when preparing a run fails, the error is reported and the run still starts', async () => {
    const boom = new Error('boom');
    const game = { registry: { get: () => ({ prepare: () => Promise.reject(boom) }) }, scene: { getScenes: () => [], getScene: () => null } };
    const done = vi.fn();
    createPhaserPort(game as never).prepareRun(done);
    await flush();
    expect(reportLater).toHaveBeenCalledWith(boom);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('MOT-2-R11 beginRun starts the session run, then opens Game', () => {
    const startRun = vi.fn();
    beginRun({ registry: { get: () => ({ startRun }) }, scene: { launch: vi.fn() } } as never, 4, 'results', false);
    expect(startRun).toHaveBeenCalledWith(4, 'results', false);
    expect(h.goTo).toHaveBeenCalledTimes(1);
  });
});
