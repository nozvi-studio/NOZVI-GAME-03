// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPhaserAssets, type AssetScene } from '../../../src/game/assets/phaserAssets';
import { createUploadPacer } from '../../../src/game/assets/uploadPacer';
import type { AssetEntry } from '../../../src/game/assets/manifest';
import { Signals } from '../../support/scene';

const image = (key: string): AssetEntry => ({ kind: 'image', key, url: `${key}.webp`, kb: 1 });
const rock: AssetEntry = { kind: 'rig', key: 'rig/rock', skeleton: 'rock.json', atlas: 'rock.atlas', kb: 1 };
const PAGE = 'rigby2d:rig/rock:page:rock.png';

/** Phaser's loader reduced to what the adapter relies on: a file is cached inside fileProcessComplete, then `filecomplete` fires. */
function setup(webgl = true) {
  const events = new Signals(), frames: (() => void)[] = [], settled: [string, boolean][] = [], queued: string[] = [], removed: string[] = [];
  const textures = new Set<string>(), jsons = new Set<string>(), rigs = new Map<string, unknown>();
  let loading = false, starts = 0;
  const queue = (key: string): void => { queued.push(key); };
  const scene = {
    load: Object.assign(events, {
      image: queue, svg: queue, json: queue, rigby: queue,
      maxParallelDownloads: 6,
      start: () => { starts++; loading = true; }, isLoading: () => loading,
      fileProcessComplete(file: { key: string; type?: string }) { (file.type === 'json' ? jsons : textures).add(file.key); events.emit('filecomplete', file.key); },
    }),
    textures: { exists: (k: string) => textures.has(k), remove: (k: string) => { textures.delete(k); removed.push(k); } },
    cache: { json: { exists: (k: string) => jsons.has(k), remove: (k: string) => { jsons.delete(k); removed.push(k); } }, custom: { rigby2d: { get: (k: string) => rigs.get(k), remove: (k: string) => { rigs.delete(k); removed.push(k); } } }, binary: { remove: (k: string) => { removed.push(k); } }, text: { remove: (k: string) => { removed.push(k); } } },
  };
  const pacer = createUploadPacer(fn => { frames.push(fn); });
  const assets = createPhaserAssets(scene as unknown as AssetScene, pacer, { webgl, parallelVisible: 2 });
  return {
    assets, events, settled, queued, removed, rigs, textures, scene, starts: () => starts,
    load: (...es: AssetEntry[]) => assets.load(es, (k, ok) => { settled.push([k, ok]); }),
    arrive: (key: string) => scene.load.fileProcessComplete({ key, data: document.createElement('img') } as never),
    arriveData: (key: string, type: string) => scene.load.fileProcessComplete({ key, type } as never),
    frame: () => frames.shift()?.(), complete: () => { loading = false; events.emit('complete'); },
  };
}

describe('ASSET-R6 pacing on the loader', () => {
  it('ASSET-R6 images are cached one per frame; data files are not held back', () => {
    const s = setup();
    s.load(image('a'), image('b'), { kind: 'json', key: 'fx', url: 'fx.json', kb: 1 });
    s.arrive('a'); s.arrive('b'); s.arriveData('fx', 'json');
    expect(s.settled).toEqual([['fx', true]]);
    s.frame(); expect(s.settled).toEqual([['fx', true], ['a', true]]);
    s.frame(); expect(s.settled).toHaveLength(3);
  });
  it('ASSET-R6 few files at a time while the player watches; all at once, and every image in one frame, under a cover', () => {
    const s = setup();
    expect(s.scene.load.maxParallelDownloads).toBe(2);
    s.load(image('a'), image('b'), image('c'));
    s.assets.cover(true);
    expect(s.scene.load.maxParallelDownloads).toBeGreaterThanOrEqual(50); // more than the run bundle holds
    s.arrive('a'); s.arrive('b'); s.arrive('c');
    s.frame();
    expect(s.settled).toHaveLength(3);
    s.assets.cover(false);
    expect(s.scene.load.maxParallelDownloads).toBe(2);
  });
  it('ASSET-R6 drawings made in code are handed to Phaser one per frame: it would process all of them at once', () => {
    const s = setup();
    const svg = (key: string): AssetEntry => ({ kind: 'svg', key, url: 'data:image/svg+xml;base64,', width: 9, height: 9, kb: 1 });
    s.load(svg('a'), svg('b'), image('photo'));
    expect(s.queued).toEqual(['photo']);
    s.frame(); expect(s.queued).toEqual(['photo', 'a']);
    s.complete(); // the loader ran dry while b was still waiting for its frame
    expect(s.settled.map(([k]) => k)).not.toContain('b');
    s.frame(); expect(s.queued).toEqual(['photo', 'a', 'b']);
    expect(s.starts()).toBe(2);
    s.arrive('b'); s.frame();
    expect(s.settled).toContainEqual(['b', true]);
  });
  it('ASSET-R6 the installed Phaser still ends every file through the method we override', () => {
    const source = readFileSync('node_modules/phaser/src/loader/LoaderPlugin.js', 'utf8');
    expect(source).toMatch(/fileProcessComplete: function \(file\)/);
    expect(readFileSync('node_modules/phaser/src/loader/File.js', 'utf8')).toMatch(/this\.loader\.fileProcessComplete\(this\)/);
  });
  it('ASSET-R6 paces this loader only: the shared prototype is untouched', () => {
    const s = setup(), shared = s.scene.load, own = Object.create(shared) as typeof shared;
    const before = shared.fileProcessComplete;
    createPhaserAssets({ ...s.scene, load: own } as unknown as AssetScene, createUploadPacer(() => undefined), { webgl: true, parallelVisible: 2 });
    expect(shared.fileProcessComplete).toBe(before);
    expect(own.fileProcessComplete).not.toBe(before);
  });
  it('fails loudly when a Phaser update removes that method', () => {
    const s = setup();
    delete (s.scene.load as { fileProcessComplete?: unknown }).fileProcessComplete;
    expect(() => createPhaserAssets(s.scene as unknown as AssetScene, createUploadPacer(() => undefined), { webgl: true, parallelVisible: 2 })).toThrow(/fileProcessComplete/);
  });
});

describe('ASSET-R2 ASSET-R3 loading through Phaser', () => {
  it('ASSET-R2 a file that is already cached is not queued again', () => {
    const s = setup();
    s.textures.add('a');
    s.load(image('a'), image('b'));
    expect(s.queued).toEqual(['b']);
    expect(s.settled).toEqual([['a', true]]);
  });
  it('ASSET-R2 starts the loader once; files added to a running load just join it', () => {
    const s = setup();
    s.load(image('a')); s.load(image('b'));
    expect(s.starts()).toBe(1);
  });
  it('ASSET-R3 a failed file settles as failed, the others go on', () => {
    const s = setup();
    s.load(image('a'), image('b'));
    s.events.emit('loaderror', { key: 'a' });
    s.arrive('b'); s.frame();
    expect(s.settled).toEqual([['a', false], ['b', true]]);
  });
  it('SKA-W1-R14 a picture that fails is tried again with its fallback files, and fails only after the last one', () => {
    const s = setup();
    const urls: string[] = [];
    (s.scene.load as unknown as { image: (k: string, u: string) => void }).image = (_k, u) => { urls.push(u); };
    s.load({ kind: 'image', key: 'eat', url: 'eat.webp', fallbacks: ['idle.webp', 'portrait.webp'], kb: 1 });
    s.events.emit('loaderror', { key: 'eat' }); s.events.emit('loaderror', { key: 'eat' });
    expect(urls).toEqual(['eat.webp', 'idle.webp', 'portrait.webp']);
    expect(s.settled).toEqual([]);
    s.events.emit('loaderror', { key: 'eat' });
    expect(s.settled).toEqual([['eat', false]]);
  });
  it('ASSET-R3 a file that never reports (a broken image) settles as failed when the loader ends', () => {
    const s = setup();
    s.load(image('a'));
    s.complete();
    expect(s.settled).toEqual([['a', false]]);
  });
  it('SKA-R16 a rig is in only when its page images are', () => {
    const s = setup();
    s.load(rock);
    s.rigs.set('rig/rock', { pages: new Map([['rock.png', PAGE]]) });
    s.arriveData('rigby2d:rig/rock:atlas', 'json');
    expect(s.settled).toEqual([]);
    s.arrive(PAGE); s.frame();
    expect(s.settled).toEqual([['rig/rock', true]]);
  });
  it('SKA-R16 a rig page that fails settles the rig; the next try starts from a clean cache', () => {
    const s = setup();
    s.load(rock);
    s.rigs.set('rig/rock', { pages: new Map([['rock.png', PAGE]]) });
    s.events.emit('loaderror', { key: PAGE });
    expect(s.settled).toEqual([['rig/rock', false]]);
    s.load(rock);
    expect(s.rigs.has('rig/rock')).toBe(false);
    expect(s.queued).toEqual(['rig/rock', 'rig/rock']);
  });
  it('SKA-R16 a rig someone else is loading on the same loader is left alone', () => {
    const s = setup();
    s.rigs.set('rig/rock', { pages: new Map([['rock.png', PAGE]]) }); // JSON and atlas are in, the page is on its way
    s.load(rock);
    expect(s.rigs.has('rig/rock')).toBe(true);
  });
  it('a failing rig file never fails another rig whose name starts the same', () => {
    const s = setup();
    s.load(rock, { ...rock, key: 'rig/rock2' });
    s.events.emit('loaderror', { key: 'rigby2d:rig/rock2:atlas' });
    expect(s.settled).toEqual([['rig/rock2', false]]);
  });
  it('ASSET-R3 files queued by another listener of the same end event are not closed with the old ones', () => {
    const s = setup();
    s.load(image('a'));
    s.arrive('a'); s.frame();
    s.load(image('b')); // the fake loader is running again: the next load started before our own end handler ran
    s.events.emit('complete');
    expect(s.settled).toEqual([['a', true]]);
  });
  it('SKA-R10 without WebGL rigs are never downloaded and never block a bundle', () => {
    const s = setup(false);
    s.load(rock);
    expect(s.queued).toEqual([]);
    expect(s.settled).toEqual([['rig/rock', true]]);
  });
});

describe('ASSET-R11 page pictures', () => {
  const page = (key: string): AssetEntry => ({ kind: 'page', key, url: `${key}.png`, kb: 0 });
  const stubImages = (): { src: string; onload(): void; onerror(): void }[] => {
    const made: { src: string; onload(): void; onerror(): void }[] = [];
    vi.stubGlobal('Image', class { src = ''; onload = (): void => undefined; onerror = (): void => undefined; constructor() { made.push(this); } });
    return made;
  };
  afterEach(() => { vi.unstubAllGlobals(); });
  it('ASSET-R6 ASSET-R11 few at a time, through the browser and not through Phaser', () => {
    const made = stubImages(), s = setup();
    s.load(page('a'), page('b'), page('c'));
    expect(made.map(i => i.src)).toEqual(['a.png', 'b.png']);
    made[0]!.onload();
    expect(made.map(i => i.src)).toEqual(['a.png', 'b.png', 'c.png']);
    expect(s.settled).toEqual([['a', true]]);
    expect([s.queued, s.textures.size, s.starts()]).toEqual([[], 0, 0]);
  });
  it('ASSET-R3 a picture that fails settles as failed, the queue goes on, and it can be tried again', () => {
    const made = stubImages(), s = setup();
    s.load(page('a'), page('b'), page('c'));
    made[0]!.onerror(); made[1]!.onload(); made[2]!.onload();
    expect(s.settled).toEqual([['a', false], ['b', true], ['c', true]]);
    s.load(page('a'), page('b'));
    expect(made.map(i => i.src)).toEqual(['a.png', 'b.png', 'c.png', 'a.png']);
    expect(s.settled.at(-1)).toEqual(['b', true]);
  });
  it('ASSET-R6 a cover lifts the limit', () => {
    const made = stubImages(), s = setup();
    s.load(page('a'), page('b'), page('c'), page('d'));
    s.assets.cover(true);
    expect(made).toHaveLength(4);
  });
});

describe('ASSET release through Phaser', () => {
  it('frees textures and JSON', () => {
    const s = setup();
    s.textures.add('a');
    s.assets.release([image('a'), { kind: 'json', key: 'fx', url: 'fx.json', kb: 1 }]);
    expect(s.removed).toEqual(['a', 'fx']);
  });
  it('keeps a rig in memory, and frees the rest of its bundle', () => {
    const s = setup();
    s.rigs.set('rig/rock', { pages: new Map([['rock.png', PAGE]]) });
    s.assets.release([rock, image('a')]);
    expect(s.removed).toEqual(['a']);
  });
});
