import { afterEach, describe, expect, it, vi } from 'vitest';
import { SKIN_RIG_LOADER_KEY, skinRigLoaderOf, type SkinRigLoader } from '../../src/game/art/skinRigLoader';
import { setActiveSkin } from '../../src/game/art/skins';
import { RIG_LOADER_KEY, RigLoaderScene } from '../../src/game/scenes/RigLoaderScene';
import { createPhaserPort } from '../../src/game/scenes/phaserPort';
import { loadBalance } from '../support/balance';
import { Signals } from '../support/scene';

vi.mock('phaser', () => ({
  default: {
    WEBGL: 2,
    CANVAS: 1,
    Scene: class { constructor(public readonly config?: unknown) {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  },
}));

const ensureSkinTextures = vi.hoisted(() => vi.fn());
vi.mock('../../src/game/art/capyTextures', () => ({ ensureSkinTextures }));

const registries: Map<string, unknown>[] = [];
afterEach(() => {
  for (const r of registries.splice(0)) (r.get(SKIN_RIG_LOADER_KEY) as SkinRigLoader | undefined)?.dispose();
  setActiveSkin('snake');
});

function makeRigLoaderScene(webgl = true) {
  const reg = new Map<string, unknown>([['balance', loadBalance()]]);
  registries.push(reg);
  const queued: string[] = [];
  const events = new Signals();
  const setVisible = vi.fn();
  const scene = new RigLoaderScene();
  Object.assign(scene, {
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v) },
    cache: { custom: { rigby2d: { get: () => undefined } } },
    load: { rigby: (k: string) => { queued.push(k); }, once: vi.fn(), start: vi.fn(), isLoading: () => false },
    events,
    scene: { setVisible },
    game: { renderer: { type: webgl ? 2 : 1 }, events: new Signals() },
  });
  const loader = (): SkinRigLoader => skinRigLoaderOf(scene as never)!;   // Boot creates it in production
  return { scene, queued, events, loader, setVisible };
}

describe('SKA-R11 SKA-R12b RigLoaderScene: the persistent scene that owns rig downloads', () => {
  it('SKA-R12b the scene never renders (it only owns a Phaser loader)', () => {
    expect((new RigLoaderScene() as unknown as { config: unknown }).config).toMatchObject({ key: RIG_LOADER_KEY, visible: false, active: true });
  });
  it('SKA-R12b create() hides the scene again: Phaser start() resets visible to true, so it would run an empty render pass every frame', () => {
    const { scene, setVisible } = makeRigLoaderScene();
    scene.create();
    expect(setVisible).toHaveBeenCalledWith(false);
  });
  it('SKA-R12b on WebGL it serves runtime rig requests on its own loader', () => {
    const { scene, queued, loader } = makeRigLoaderScene();
    scene.serveSkins();
    expect(loader().request('ginger')).toBe(true);
    expect(queued).toContain('rig/ginger');
  });
  it('SKA-R12b it does not serve skins by itself: Boot says when, after the equipped rig is in', () => {
    const { scene, loader } = makeRigLoaderScene();
    scene.create();
    expect(loader().request('ginger')).toBe(false);
  });
  it('SKA-R10 on Canvas it never serves a rig request', () => {
    const { scene, queued, loader } = makeRigLoaderScene(false);
    scene.serveSkins();
    expect(loader().request('ginger')).toBe(false);
    expect(queued).toEqual([]);
  });
  it('SKA-R11 shutting it down detaches it from the rig loader', () => {
    const { scene, events, loader } = makeRigLoaderScene();
    scene.serveSkins();
    events.emit('shutdown');
    expect(loader().request('ginger')).toBe(false);
  });
  it('META-BG-R2 SKA-R12b the foreground scene for the DOM bridge is never the loader scene', () => {
    const loaderScene = { scene: { key: RIG_LOADER_KEY } };
    const home = { scene: { key: 'Home' } };
    const game = {
      scene: { getScenes: () => [loaderScene, home], getScene: () => null },
      events: new Signals(),
      registry: { get: () => undefined },
      loop: { wake: vi.fn() },
    };
    createPhaserPort(game as never).ensureSkins(['ginger'], () => {});
    expect(ensureSkinTextures.mock.calls[0]![0]).toBe(home);
  });
});
