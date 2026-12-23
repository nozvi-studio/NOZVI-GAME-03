// ASSET-R2..R4 the one owner of asset bundles: what is loading, what is ready, who still needs it. Pure: a backend does the real work.
import type { AssetEntry } from './manifest';

export interface AssetBackend {
  /** Load these files; call `settle` exactly once per key, also when a file failed for good. */
  load(entries: readonly AssetEntry[], settle: (key: string, ok: boolean) => void): void;
  release(entries: readonly AssetEntry[]): void;
}

/** `gaps`: the load is over but a file is missing; the game runs on its fallbacks and the next request tries again (ASSET-R3). */
export type BundleState = 'idle' | 'loading' | 'ready' | 'gaps';

export interface Hold {
  readonly ready: Promise<void>;
  /** Let go; the files are freed once no owner is left. */
  drop(): void;
}

export interface AssetStore<Id extends string> {
  /** Load a bundle and keep it for the whole session. Never rejects. */
  ensure(id: Id): Promise<void>;
  /** Load a bundle for as long as the caller holds it. */
  hold(id: Id): Hold;
  /** Read from the bundle's files, so a file shared with another bundle counts for both. */
  state(id: Id): BundleState;
  /** Give a bundle other files. Whoever waits for it now waits for these; files of the old list stay. */
  define(id: Id, entries: readonly AssetEntry[]): void;
  /** 0..1 by file size over these bundles. Failed files count as done; a retry does not take the bar back. */
  progress(ids: readonly Id[]): number;
}

interface Bundle {
  entries: readonly AssetEntry[];
  owners: number;
  pinned: boolean;
  load: { readonly promise: Promise<void>; readonly resolve: () => void } | null;
}

export function createAssetStore<Id extends string>(manifest: Record<Id, readonly AssetEntry[]>, backend: AssetBackend): AssetStore<Id> {
  const files = new Map<string, 'loading' | 'ready' | 'failed'>(); // absent = never asked for, or released
  const finished = new Set<string>(); // files whose first try is over
  const bundles = new Map<Id, Bundle>();
  for (const id of Object.keys(manifest) as Id[]) bundles.set(id, { entries: manifest[id], owners: 0, pinned: false, load: null });

  const inUse = (b: Bundle): boolean => b.pinned || b.owners > 0;

  const release = (b: Bundle): void => {
    const kept = new Set([...bundles.values()].filter(o => o !== b && (inUse(o) || o.load)).flatMap(o => o.entries.map(e => e.key)));
    const free = b.entries.filter(e => !kept.has(e.key));
    const loaded = free.filter(e => files.get(e.key) === 'ready');
    for (const e of free) { files.delete(e.key); finished.delete(e.key); }
    if (loaded.length > 0) backend.release(loaded);
  };

  const finishIfDone = (b: Bundle): void => {
    if (!b.load || b.entries.some(e => files.get(e.key) === 'loading')) return;
    const { resolve } = b.load;
    b.load = null;
    resolve(); // before the release: a release that throws must not leave a caller waiting
    if (!inUse(b)) release(b);
  };

  const settle = (key: string, ok: boolean): void => {
    files.set(key, ok ? 'ready' : 'failed');
    finished.add(key);
    for (const b of bundles.values()) finishIfDone(b);
  };

  const request = (b: Bundle): void => {
    const wanted = b.entries.filter(e => { const f = files.get(e.key); return f !== 'ready' && f !== 'loading'; });
    for (const e of wanted) files.set(e.key, 'loading');
    if (wanted.length > 0) backend.load(wanted, settle);
  };

  const start = (b: Bundle): Promise<void> => {
    if (b.load) return b.load.promise;
    if (b.entries.every(e => files.get(e.key) === 'ready')) return Promise.resolve();
    let resolve = (): void => undefined;
    const promise = new Promise<void>(done => { resolve = done; });
    b.load = { promise, resolve };
    request(b);
    return promise;
  };

  const get = (id: Id): Bundle => bundles.get(id)!;

  return {
    ensure(id) {
      const b = get(id);
      b.pinned = true;
      return start(b);
    },
    hold(id) {
      const b = get(id);
      let held = true;
      b.owners++;
      const ready = start(b);
      return {
        ready,
        drop() {
          if (!held) return;
          held = false;
          b.owners--;
          if (!inUse(b) && !b.load) release(b);
        },
      };
    },
    define(id, entries) {
      const b = get(id);
      b.entries = entries;
      if (!b.load) return;
      request(b);
      finishIfDone(b);
    },
    state(id) {
      const states = get(id).entries.map(e => files.get(e.key));
      if (states.includes('loading')) return 'loading';
      if (states.every(s => s === 'ready')) return 'ready';
      return states.includes('failed') ? 'gaps' : 'idle';
    },
    progress(ids) {
      const entries = new Map(ids.flatMap(id => get(id).entries.map(e => [e.key, e] as const)));
      let total = 0, done = 0;
      for (const e of entries.values()) {
        total += e.kb;
        if (finished.has(e.key)) done += e.kb;
      }
      return total === 0 ? 1 : done / total;
    },
  };
}
