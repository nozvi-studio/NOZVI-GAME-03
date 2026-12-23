import { afterEach, describe, expect, it, vi } from 'vitest';
import { SKIN_RIG_LOADER_KEY, SkinRigLoader, freeRigbyGlTextures, skinRigLoaderOf, type RigLoaderScene } from '../../src/game/art/skinRigLoader';
import { setActiveSkin } from '../../src/game/art/skins';
import { loadBalance } from '../support/balance';
import { Signals } from '../support/scene';
import {
  adoptRig, createRigLru, isRigReady, pinRig, requestRig, residentRigs, rigFailed, rigLoaded, touchRig, type RigLru,
} from '../../src/game/art/skinRigLoaderModel';

/** Load a list of ids to ready, one after another. */
const ready = (l: RigLru, ...ids: string[]): RigLru => ids.reduce((acc, id) => rigLoaded(requestRig(acc, id).lru, id).lru, l);
const pinnedSnake = (extra = 2): RigLru => rigLoaded(pinRig(createRigLru(extra), 'snake').lru, 'snake').lru;

describe('SKA-R11..R14 rig LRU model', () => {
  it('SKA-R11 keeps the pinned skin plus at most lruExtra others, evicting the least recently used ready rig', () => {
    const first = pinRig(createRigLru(2), 'snake');
    expect(first.load).toEqual(['snake']);
    const l = ready(pinnedSnake(), 'ginger', 'pup');
    const s = requestRig(l, 'tuxedo');
    expect(s.load).toEqual(['tuxedo']);
    expect(s.evict).toEqual(['ginger']);
    expect(residentRigs(s.lru)).toEqual(['snake', 'pup', 'tuxedo']);
  });
  it('SKA-R11 a request or a touch marks the entry most recently used without a second load', () => {
    let l = ready(pinnedSnake(), 'ginger', 'pup');
    const again = requestRig(l, 'ginger');
    expect(again.load).toEqual([]);
    l = again.lru;
    expect(requestRig(l, 'tuxedo').evict).toEqual(['pup']);
    const touched = touchRig(ready(pinnedSnake(), 'ginger', 'pup'), 'ginger');
    expect(requestRig(touched, 'tuxedo').evict).toEqual(['pup']);
    expect(touchRig(touched, 'capy')).toBe(touched);   // not resident: a touch never loads
  });
  it('SKA-R12 the pinned skin is never evicted; re-pinning turns the old pin into a normal LRU entry', () => {
    let l = ready(pinnedSnake(), 'ginger', 'pup');
    const s = pinRig(l, 'capy');
    expect(s.load).toEqual(['capy']);
    expect(s.evict).toEqual(['ginger']);
    expect(residentRigs(s.lru)).toEqual(['capy', 'pup', 'snake']);
    l = rigLoaded(s.lru, 'capy').lru;
    expect(requestRig(l, 'tuxedo').evict).toEqual(['pup']);
    l = rigLoaded(requestRig(l, 'tuxedo').lru, 'tuxedo').lru;
    expect(requestRig(l, 'ginger').evict).toEqual(['snake']);  // the old pin is evictable now
    expect(isRigReady(l, 'capy')).toBe(true);
  });
  it('SKA-R14 stale callback: a rig pushed out while loading is freed on arrival and never reported ready', () => {
    let l = pinnedSnake();
    for (const id of ['ginger', 'pup', 'tuxedo']) l = requestRig(l, id).lru;
    expect(l.discard).toEqual(['ginger']);
    const g = rigLoaded(l, 'ginger');
    expect(g.ready).toEqual([]);
    expect(g.evict).toEqual(['ginger']);
    expect(rigLoaded(g.lru, 'pup').ready).toEqual(['pup']);
  });
  it('SKA-R13 re-requesting a skin whose stale load is still in flight keeps it, without a second load', () => {
    let l = pinnedSnake();
    for (const id of ['ginger', 'pup', 'tuxedo']) l = requestRig(l, id).lru;
    const back = requestRig(l, 'ginger');
    expect(back.load).toEqual([]);
    expect(back.lru.discard).toEqual(['pup']);
    expect(rigLoaded(back.lru, 'ginger').ready).toEqual(['ginger']);
  });
  it('SKA-R16 a failed load is forgotten and retried on the next request (pinned included)', () => {
    let l = requestRig(pinnedSnake(), 'ginger').lru;
    l = rigFailed(l, 'ginger').lru;
    expect(residentRigs(l)).toEqual(['snake']);
    expect(requestRig(l, 'ginger').load).toEqual(['ginger']);
    const p = rigFailed(pinRig(createRigLru(2), 'snake').lru, 'snake').lru;
    expect(requestRig(p, 'snake').load).toEqual(['snake']);
  });
  it('SKA-R11 SKA-R12 re-pinning after the pinned load failed never puts the unloaded old pin into the LRU', () => {
    let l = rigLoaded(pinRig(createRigLru(1), 'snake').lru, 'snake').lru;
    l = ready(l, 'pup');
    l = rigFailed(pinRig(l, 'ginger').lru, 'ginger').lru;   // pin ginger: its load fails (snake demoted, pup trimmed)
    l = ready(l, 'pup');
    const s = pinRig(l, 'tuxedo');
    expect(s.evict).toEqual([]);
    expect(s.lru.order).toEqual(['pup']);
    expect(residentRigs(s.lru)).toEqual(['tuxedo', 'pup']);
  });
  it('SKA-R11 lruExtra 0 keeps only the pinned rig; a preview request is never loaded', () => {
    const s = requestRig(pinnedSnake(0), 'ginger');
    expect(s.load).toEqual([]);
    expect(residentRigs(s.lru)).toEqual(['snake']);
    expect(s.lru.discard).toEqual([]);
  });
  it('SKA-R11 adoptRig takes a rig already in the cache as ready, within the same limit', () => {
    let l = pinRig(createRigLru(1), 'snake').lru;
    l = adoptRig(l, 'snake').lru;
    expect(isRigReady(l, 'snake')).toBe(true);
    l = adoptRig(l, 'ginger').lru;
    const s = adoptRig(l, 'pup');
    expect(s.evict).toEqual(['ginger']);
    expect(s.load).toEqual([]);
    expect(residentRigs(s.lru)).toEqual(['snake', 'pup']);
  });
});

const pageKey = (id: string) => `rigby2d:rig/${id}:page:${id}.png`;
/** A fake game the size of what the adapter touches: Rigby2D cache, page textures, registry, one loader, the Rigby2D GL renderer. */
function fakeGame(cached: readonly string[] = []) {
  const entries = new Map<string, unknown>();
  const textures = new Set<string>();
  const deleted: unknown[] = [];
  const reg = new Map<string, unknown>();
  const queued: string[] = [];
  const onComplete: (() => void)[] = [];
  let loading = false;
  const put = (id: string, page = true): void => {
    if (page) textures.add(pageKey(id));
    const tex = { id };  // one GL texture per page, shared by its regions
    entries.set(`rig/${id}`, {
      pages: new Map([[`${id}.png`, pageKey(id)]]),
      atlas: { pages: [{ regions: [{ name: 'head', index: -1 }, { name: 'eye', index: 0 }] }] },
      textures: () => ({ tex }),
    });
  };
  cached.forEach(id => put(id));
  const scene: RigLoaderScene = {
    cache: { custom: { rigby2d: { get: (k: string) => entries.get(k) as never, remove: (k: string) => { entries.delete(k); } } } },
    textures: { remove: (k: string) => { textures.delete(k); }, exists: (k: string) => textures.has(k) },
    registry: { get: (k: string) => reg.get(k), set: (k: string, v: unknown) => reg.set(k, v) },
    load: {
      rigby: (key: string) => { queued.push(key); },
      once: (ev: string, fn: () => void) => { if (ev === 'complete') onComplete.push(fn); },
      start: () => { loading = true; },
      isLoading: () => loading,
    },
    game: { renderer: { rigby2d: { deleteTexture: (t: unknown) => { deleted.push(t); } } } },
  };
  /** Finish the running batch: every queued rig lands in the cache unless listed in `fail`; `noPage` rigs land without their page texture (PNG failed). */
  const finish = (fail: readonly string[] = [], noPage: readonly string[] = []): void => {
    for (const key of queued.splice(0)) { const id = key.slice('rig/'.length); if (!fail.includes(id)) put(id, !noPage.includes(id)); }
    loading = false;
    for (const fn of onComplete.splice(0)) fn();
  };
  return { scene, entries, textures, deleted, queued, reg, finish };
}

describe('SKA-R11 SKA-R12 SKA-R12b SkinRigLoader adapter', () => {
  const live: SkinRigLoader[] = [];
  const make = (g: ReturnType<typeof fakeGame>, extra: number, pinned: string) => {
    const l = new SkinRigLoader(g.scene, extra, pinned);
    live.push(l);
    return l;
  };
  afterEach(() => { for (const l of live.splice(0)) l.dispose(); setActiveSkin('snake'); });

  it('SKA-R12 boot pins the equipped skin and queues only it on a scene preload, without starting the loader', () => {
    const g = fakeGame();
    const loader = make(g, 2, 'ginger');
    loader.preloadInto(g.scene);
    expect(g.queued).toEqual(['rig/ginger']);
    expect(g.scene.load!.isLoading!()).toBe(false);
    g.finish();
    expect(loader.isReady('ginger')).toBe(true);
  });
  it('SKA-R12b request loads on demand through the attached scene and emits rigReady once', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    const ready = vi.fn();
    loader.onReady(ready);
    expect(loader.request('ginger')).toBe(false);   // no live scene yet
    loader.attach(g.scene);
    expect(loader.request('ginger')).toBe(true);
    expect(g.queued).toEqual(['rig/ginger']);
    expect(g.scene.load!.isLoading!()).toBe(true);
    g.finish();
    expect(ready.mock.calls).toEqual([['ginger']]);
    expect(loader.request('ginger')).toBe(true);
    expect(g.queued).toEqual([]);                   // resident: no second load
    expect(loader.request('dragon')).toBe(false);   // not a rigged skin
  });
  it('SKA-R11 eviction tells listeners first, then frees the Rigby2D cache entry, its GL textures and the Phaser page textures', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    const seen: string[] = [];
    loader.onEvict(id => seen.push(`${id}:${g.entries.has(`rig/${id}`)}`));
    for (const id of ['ginger', 'pup', 'tuxedo']) { loader.request(id); g.finish(); }
    expect(seen).toEqual(['ginger:true']);
    expect(g.entries.has('rig/ginger')).toBe(false);
    expect(g.deleted).toEqual([{ id: 'ginger' }]);
    expect([...g.textures].sort()).toEqual(['pup', 'snake', 'tuxedo'].map(pageKey).sort());
    expect(loader.resident()).toEqual(['snake', 'pup', 'tuxedo']);
  });
  it('SKA-R14 a stale load (pushed out while loading) never emits rigReady and is freed on arrival', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    const ready = vi.fn();
    loader.onReady(ready);
    for (const id of ['ginger', 'pup', 'tuxedo']) loader.request(id);
    g.finish();
    expect(ready.mock.calls.flat()).toEqual(['pup', 'tuxedo']);
    expect(g.entries.has('rig/ginger')).toBe(false);
    expect(g.textures.has(pageKey('ginger'))).toBe(false);
  });
  it('SKA-R12 equipping re-pins through setActiveSkin; the old pin becomes a normal LRU entry', () => {
    setActiveSkin('snake');
    const g = fakeGame(['snake']);
    const loader = make(g, 1, 'snake');
    loader.attach(g.scene);
    loader.request('ginger');
    g.finish();
    setActiveSkin('pup');
    expect(g.queued).toEqual(['rig/pup']);
    g.finish();
    expect(loader.resident()).toEqual(['pup', 'snake']);
    expect(g.entries.has('rig/ginger')).toBe(false);
  });
  it('SKA-R11 SKA-R12 switching the equipped skin before any scene attaches leaves only the new pin resident', () => {
    const g = fakeGame();
    const loader = make(g, 2, 'snake');
    loader.pin('ginger');
    expect(loader.resident()).toEqual(['ginger']);
    loader.preloadInto(g.scene);
    expect(g.queued).toEqual(['rig/ginger']);
  });
  it('SKA-R11 SKA-R12b two loads in one batch arm one complete listener; a load started from rigReady is not failed by it', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 3, 'snake');
    loader.attach(g.scene);
    const ready: string[] = [];
    loader.onReady(id => { ready.push(id); if (id === 'pup') loader.request('tuxedo'); });
    const once = vi.spyOn(g.scene.load!, 'once');
    loader.request('ginger');
    loader.request('pup');
    expect(once).toHaveBeenCalledTimes(1);
    g.finish();
    expect(ready).toEqual(['ginger', 'pup']);
    expect(g.queued).toEqual(['rig/tuxedo']);
    g.finish();
    expect(ready).toEqual(['ginger', 'pup', 'tuxedo']);
    expect(loader.isReady('tuxedo')).toBe(true);
  });
  it('SKA-R16 a failed load keeps the static head and is retried on the next request', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    const ready = vi.fn();
    loader.onReady(ready);
    loader.request('ginger');
    g.finish(['ginger']);
    expect(loader.isReady('ginger')).toBe(false);
    expect(ready).not.toHaveBeenCalled();
    loader.request('ginger');
    expect(g.queued).toEqual(['rig/ginger']);
    g.finish();
    expect(ready.mock.calls).toEqual([['ginger']]);
  });
  it('SKA-R16 a rig whose atlas page texture did not load is not ready: the partial cache entry is dropped and the static head stays', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    const ready = vi.fn();
    loader.onReady(ready);
    loader.request('ginger');
    g.finish([], ['ginger']);
    expect(ready).not.toHaveBeenCalled();
    expect(loader.isReady('ginger')).toBe(false);
    expect(g.entries.has('rig/ginger')).toBe(false);
    expect(loader.resident()).toEqual(['snake']);
    loader.request('ginger');                       // retried on the next request
    expect(g.queued).toEqual(['rig/ginger']);
    g.finish();
    expect(ready.mock.calls).toEqual([['ginger']]);
  });
  it('SKA-R16 a rig half-loaded by someone else is cleared before the download, or Phaser would skip the cached half', () => {
    const g = fakeGame(['snake']);
    const steps: string[] = [];
    const cache = g.scene.cache as unknown as Record<string, unknown>;
    cache.binary = { remove: (k: string) => { steps.push(`drop ${k}`); } };
    (g.scene.load as { rigby: (k: string) => void }).rigby = k => { steps.push(`load ${k}`); };
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    loader.request('ginger');
    expect(steps).toEqual(['drop rigby2d:rig/ginger:skeleton', 'load rig/ginger']);
  });
  it('SKA-R11 detaching the live scene fails its in-flight loads so a later request retries', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    loader.request('ginger');
    loader.detach(g.scene);
    expect(loader.resident()).toEqual(['snake']);
    loader.attach(g.scene);
    g.queued.length = 0;
    loader.request('ginger');
    expect(g.queued).toEqual(['rig/ginger']);
  });
  it('SKA-R11 detaching a scene drops the partial cache entry of each of its in-flight loads', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    loader.request('ginger');
    g.entries.set('rig/ginger', { pages: new Map([['ginger.png', pageKey('ginger')]]) });   // JSON + atlas landed, page still downloading
    loader.detach(g.scene);
    expect(g.entries.has('rig/ginger')).toBe(false);
    expect(loader.resident()).toEqual(['snake']);
  });
  it('SKA-R11 a failed load drops the vendored temp skeleton/atlas cache keys too, so a retry downloads them again', () => {
    const g = fakeGame(['snake']);
    const binary = new Set(['rigby2d:rig/ginger:skeleton']);   // the JSON landed, the atlas failed: no cache entry is built
    const text = new Set<string>();
    Object.assign(g.scene.cache!, {
      binary: { remove: (k: string) => { binary.delete(k); } },
      text: { remove: (k: string) => { text.delete(k); } },
    });
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    loader.request('ginger');
    g.finish(['ginger']);
    expect(binary.has('rigby2d:rig/ginger:skeleton')).toBe(false);
    expect(loader.resident()).toEqual(['snake']);
  });
  it('SKA-R12 attaching the persistent loader scene leaves the boot pin to the first scene preload (no static-head flash on Home)', () => {
    const g = fakeGame();
    const loader = make(g, 2, 'ginger');
    loader.attach(g.scene);
    expect(g.queued).toEqual([]);
    const preload = fakeGame();
    loader.preloadInto(preload.scene);
    expect(preload.queued).toEqual(['rig/ginger']);
  });
  it('SKA-R12 the pinned rig still downloading on the loader scene at run start is not queued again: the run keeps the static head', () => {
    const g = fakeGame(['snake']);
    const loader = make(g, 2, 'snake');
    loader.attach(g.scene);
    setActiveSkin('ginger');
    expect(g.queued).toEqual(['rig/ginger']);
    const run = fakeGame();
    loader.preloadInto(run.scene);
    expect(run.queued).toEqual([]);
    expect(loader.isReady('ginger')).toBe(false);
    g.finish();
    expect(loader.isReady('ginger')).toBe(true);
  });
  it('SKA-R11 freeRigbyGlTextures deletes each page texture once and is a no-op before the first draw', () => {
    const gl: unknown[] = [];
    const renderer = { rigby2d: { deleteTexture: (t: unknown) => gl.push(t) } };
    const tex = { p: 1 };
    const data = { atlas: { pages: [{ regions: [{ name: 'a', index: -1 }, { name: 'b', index: 2 }] }] }, textures: () => ({ tex }) };
    expect(freeRigbyGlTextures(renderer, data)).toBe(1);
    expect(gl).toEqual([tex]);
    expect(freeRigbyGlTextures(renderer, { ...data, textures: null })).toBe(0);
    expect(freeRigbyGlTextures(undefined, data)).toBe(0);
  });
  it('SKA-R12b the shared loader is disposed when its game is destroyed (stops following equips)', () => {
    setActiveSkin('snake');
    const g = fakeGame(['snake']);
    g.reg.set('balance', loadBalance());
    const events = new Signals();
    const scene = { ...g.scene, game: { ...g.scene.game, events } };
    const loader = skinRigLoaderOf(scene)!;
    live.push(loader);
    events.emit('destroy');
    setActiveSkin('pup');
    expect(loader.resident()).toEqual(['snake']);
  });
  it('SKA-R12b skinRigLoaderOf keeps one loader per game in the registry, pinned to the active skin', () => {
    setActiveSkin('capy');
    const g = fakeGame(['capy']);
    g.reg.set('balance', loadBalance());
    const a = skinRigLoaderOf(g.scene)!;
    live.push(a);
    expect(skinRigLoaderOf(g.scene)).toBe(a);
    expect(g.reg.get(SKIN_RIG_LOADER_KEY)).toBe(a);
    expect(a.resident()).toEqual(['capy']);
    expect(skinRigLoaderOf({ ...g.scene, registry: { get: () => undefined, set: () => undefined } })).toBeNull();
  });
});
