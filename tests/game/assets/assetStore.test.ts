// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createAssetStore, type AssetBackend } from '../../../src/game/assets/assetStore';
import type { AssetEntry } from '../../../src/game/assets/manifest';

const image = (key: string, kb: number): AssetEntry => ({ kind: 'image', key, url: `${key}.webp`, kb });
const BUNDLES = { home: [image('bg', 30), image('logo', 10), image('mango', 10)], run: [image('hud', 5), image('mango', 10)], marble: [image('frame', 100)] };

function setup() {
  const loads: string[][] = [], released: string[] = [];
  const pending = new Map<string, (ok: boolean) => void>();
  const backend: AssetBackend = {
    load(entries, settle) { loads.push(entries.map(e => e.key)); for (const e of entries) pending.set(e.key, ok => { pending.delete(e.key); settle(e.key, ok); }); },
    release(entries) { released.push(...entries.map(e => e.key)); },
  };
  const finish = (ok: boolean, ...keys: string[]): void => { for (const k of keys) pending.get(k)?.(ok); };
  return { store: createAssetStore(BUNDLES, backend), loads, released, finish };
}
const settled = async (p: Promise<void>): Promise<boolean> => { let done = false; void p.then(() => { done = true; }); await Promise.resolve(); await Promise.resolve(); return done; };

describe('ASSET-R2 one load per bundle', () => {
  it('ASSET-R2 ten callers share one load and one promise', () => {
    const { store, loads } = setup();
    const first = store.ensure('home');
    for (let i = 0; i < 9; i++) expect(store.ensure('home')).toBe(first);
    expect(loads).toEqual([['bg', 'logo', 'mango']]);
  });
  it('ASSET-R2 resolves when the last file is in, and never loads again', async () => {
    const { store, loads, finish } = setup();
    const p = store.ensure('home');
    finish(true, 'bg', 'logo');
    expect(store.state('home')).toBe('loading');
    expect(await settled(p)).toBe(false);
    finish(true, 'mango');
    await p;
    expect(store.state('home')).toBe('ready');
    await store.ensure('home');
    expect(loads).toHaveLength(1);
  });
  it('ASSET-R2 a file shared by two bundles loads once, whether it is ready or still on its way', async () => {
    const { store, loads, finish } = setup();
    const home = store.ensure('home');
    const run = store.ensure('run');
    expect(loads).toEqual([['bg', 'logo', 'mango'], ['hud']]);
    finish(true, 'hud');
    expect(store.state('run')).toBe('loading'); // mango is still on its way
    finish(true, 'mango');
    await run;
    finish(true, 'bg', 'logo');
    await home;
  });
  it('ASSET-R2 a bundle whose files are all there is ready at once', async () => {
    const store = createAssetStore({ a: [image('x', 1)], b: [image('x', 1)], empty: [] }, { load: (es, settle) => { for (const e of es) settle(e.key, true); }, release: () => undefined });
    await store.ensure('a');
    void store.ensure('b'); void store.ensure('empty');
    expect([store.state('b'), store.state('empty')]).toEqual(['ready', 'ready']);
  });
});

describe('ASSET-R3 failures', () => {
  it('ASSET-R3 a failed file never blocks: the bundle ends as gaps', async () => {
    const { store, finish } = setup();
    const p = store.ensure('home');
    finish(true, 'bg', 'mango'); finish(false, 'logo');
    await p;
    expect(store.state('home')).toBe('gaps');
  });
  it('ASSET-R3 a later request asks only for the missing files', async () => {
    const { store, loads, finish } = setup();
    const p = store.ensure('home');
    finish(true, 'bg', 'mango'); finish(false, 'logo');
    await p;
    const again = store.ensure('home');
    expect(loads[1]).toEqual(['logo']);
    finish(true, 'logo');
    await again;
    expect(store.state('home')).toBe('ready');
  });
});

describe('state follows the files', () => {
  it('a bundle with a missing file is loading again while any bundle retries that file', async () => {
    const { store, finish } = setup();
    const p = store.ensure('home');
    finish(true, 'bg', 'logo'); finish(false, 'mango'); await p;
    void store.ensure('run');
    expect(store.state('home')).toBe('loading');
    finish(true, 'mango', 'hud');
    expect(store.state('home')).toBe('ready');
  });
});

describe('ASSET-R4 progress by size', () => {
  it('ASSET-R4 weighs files by size, counts shared files once and never goes back', () => {
    const { store, finish } = setup();
    expect(store.progress(['home', 'run'])).toBe(0);
    void store.ensure('home'); void store.ensure('run');
    finish(true, 'bg');
    expect(store.progress(['home', 'run'])).toBeCloseTo(30 / 55);
    finish(false, 'logo'); // a failed file is over too: the bar must reach the end
    expect(store.progress(['home', 'run'])).toBeCloseTo(40 / 55);
    void store.ensure('marble');
    expect(store.progress(['home', 'run'])).toBeCloseTo(40 / 55);
    finish(true, 'mango', 'hud');
    expect(store.progress(['home', 'run'])).toBe(1);
  });
  it('ASSET-R4 does not go back while a failed file is tried again', () => {
    const { store, finish } = setup();
    void store.ensure('home');
    finish(true, 'bg', 'logo'); finish(false, 'mango');
    expect(store.progress(['home'])).toBe(1);
    void store.ensure('run'); // shares mango: asks for it again
    expect(store.progress(['home'])).toBe(1);
  });
});

describe('MEC-011 a bundle can change its files', () => {
  it('loads only the new files, and nothing again when it changes back', async () => {
    const { store, loads, finish } = setup();
    const p = store.ensure('run'); finish(true, 'hud', 'mango'); await p;
    store.define('run', [image('hud2', 1), image('mango', 10)]);
    const next = store.ensure('run');
    expect(loads.at(-1)).toEqual(['hud2']);
    finish(true, 'hud2'); await next;
    store.define('run', BUNDLES.run);
    await store.ensure('run');
    expect(loads).toHaveLength(2);
  });
  it('whoever waits during the change waits for the new files', async () => {
    const { store, loads, finish } = setup();
    const p = store.ensure('run');
    store.define('run', [image('hud2', 1)]);
    expect(loads.at(-1)).toEqual(['hud2']);
    finish(true, 'hud', 'mango');
    expect(await settled(p)).toBe(false);
    finish(true, 'hud2'); await p;
    expect(store.state('run')).toBe('ready');
  });
  it('a change to files that are all there ends the wait', async () => {
    const { store, finish } = setup();
    const home = store.ensure('home'); finish(true, 'bg', 'logo', 'mango'); await home;
    const p = store.ensure('run');
    store.define('run', [image('mango', 10)]);
    await p;
  });
});

describe('ASSET release: owners', () => {
  it('releases after the last owner lets go, and loads again when asked', async () => {
    const { store, released, loads, finish } = setup();
    const a = store.hold('marble'), b = store.hold('marble');
    finish(true, 'frame'); await a.ready;
    a.drop(); a.drop(); // dropping twice counts once
    expect(released).toEqual([]);
    b.drop();
    expect(released).toEqual(['frame']);
    expect(store.state('marble')).toBe('idle');
    void store.ensure('marble');
    expect(loads).toHaveLength(2);
  });
  it('keeps a file that another held bundle still uses', async () => {
    const { store, released, finish } = setup();
    void store.ensure('home');
    const run = store.hold('run');
    finish(true, 'bg', 'logo', 'mango', 'hud'); await run.ready;
    run.drop();
    expect(released).toEqual(['hud']);
  });
  it('keeps a file that another bundle is still loading', async () => {
    const { store, released, finish } = setup();
    const home = store.hold('home'), run = store.hold('run');
    finish(true, 'mango', 'hud'); await run.ready;
    home.drop(); // nobody owns home now, but its load still runs
    run.drop();
    expect(released).toEqual(['hud']);
    finish(true, 'bg', 'logo'); await home.ready;
    expect(released).toEqual(['hud', 'bg', 'logo', 'mango']);
  });
  it('a release that throws never leaves a caller waiting', async () => {
    let settle: (key: string, ok: boolean) => void = () => undefined;
    const store = createAssetStore({ a: [image('x', 1)] }, { load: (_e, s) => { settle = s; }, release: () => { throw new Error('gpu'); } });
    const a = store.hold('a');
    a.drop();
    expect(() => settle('x', true)).toThrow('gpu');
    await a.ready;
  });
  it('a bundle dropped while it loads is released when the load ends', async () => {
    const { store, released, finish } = setup();
    const m = store.hold('marble');
    m.drop();
    expect(released).toEqual([]);
    finish(true, 'frame'); await m.ready;
    expect(released).toEqual(['frame']);
    expect(store.state('marble')).toBe('idle');
  });
  it('a bundle taken again before its load ends is kept', async () => {
    const { store, released, loads, finish } = setup();
    store.hold('marble').drop();
    const p = store.ensure('marble');
    finish(true, 'frame'); await p;
    expect(released).toEqual([]);
    expect(loads).toHaveLength(1);
    expect(store.state('marble')).toBe('ready');
  });
});
