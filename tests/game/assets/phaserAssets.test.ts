// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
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
      start: () => { starts++; loading = true; }, isLoading: () => loading,
      fileProcessComplete(file: { key: string; type?: string }) { (file.type === 'json' ? jsons : textures).add(file.key); events.emit('filecomplete', file.key); },
    }),
    textures: { exists: (k: string) => textures.has(k), remove: (k: string) => { textures.delete(k); removed.push(k); } },
    cache: { json: { exists: (k: string) => jsons.has(k), remove: (k: string) => { jsons.delete(k); removed.push(k); } }, custom: { rigby2d: { get: (k: string) => rigs.get(k), remove: (k: string) => { rigs.delete(k); removed.push(k); } } }, binary: { remove: (k: string) => { removed.push(k); } }, text: { remove: (k: string) => { removed.push(k); } } },
  };
  const pacer = createUploadPacer(fn => { frames.push(fn); });
  const assets = createPhaserAssets(scene as unknown as AssetScene, pacer, { webgl });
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
  it('ASSET-R6 paces this loader only: Phaser itself still has the method we override', () => {
    const source = readFileSync('node_modules/phaser/src/loader/LoaderPlugin.js', 'utf8');
    expect(source).toMatch(/fileProcessComplete: function \(file\)/);
    expect(readFileSync('node_modules/phaser/src/loader/File.js', 'utf8')).toMatch(/this\.loader\.fileProcessComplete\(this\)/);
  });
  it('fails loudly when a Phaser update removes that method', () => {
    const s = setup();
    delete (s.scene.load as { fileProcessComplete?: unknown }).fileProcessComplete;
    expect(() => createPhaserAssets(s.scene as unknown as AssetScene, createUploadPacer(() => undefined), { webgl: true })).toThrow(/fileProcessComplete/);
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
  it('SKA-R10 without WebGL rigs are never downloaded and never block a bundle', () => {
    const s = setup(false);
    s.load(rock);
    expect(s.queued).toEqual([]);
    expect(s.settled).toEqual([['rig/rock', true]]);
  });
});

describe('ASSET release through Phaser', () => {
  it('frees textures and JSON', () => {
    const s = setup();
    s.textures.add('a');
    s.assets.release([image('a'), { kind: 'json', key: 'fx', url: 'fx.json', kb: 1 }]);
    expect(s.removed).toEqual(['a', 'fx']);
  });
  it('refuses to free a rig until one owner deletes its GPU copies (ASSET-R10)', () => {
    expect(() => setup().assets.release([rock])).toThrow(/ASSET-R10/);
  });
});
