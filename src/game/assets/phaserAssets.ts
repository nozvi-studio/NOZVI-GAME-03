// ASSET-R2 ASSET-R3 ASSET-R6 runs the asset store on one Phaser loader. The scene must live as long as the game (RigLoaderScene).
import type { AssetBackend } from './assetStore';
import type { AssetEntry, PageEntry } from './manifest';
import { createPageImages } from './pageImages';
import { dropPartialRig, isRigLoaded, rigFilePrefix, type RigCaches } from './rigCache';
import type { UploadPacer } from './uploadPacer';

// Phaser.Loader.Events, kept as strings so this module needs no Phaser import.
const FILE_COMPLETE = 'filecomplete';
const FILE_ERROR = 'loaderror';
const LOADER_COMPLETE = 'complete';

interface LoadedFile { readonly key: string; readonly data?: unknown }
interface PhaserLoader {
  on(event: string, fn: (arg: never) => void): unknown;
  image(key: string, url: string): unknown;
  svg(key: string, url: string, size: { width: number; height: number }): unknown;
  json(key: string, url: string): unknown;
  /** Added by the vendored Rigby2D plugin. */
  rigby(key: string, skeleton: string, atlas: string): unknown;
  start(): void;
  isLoading(): boolean;
  /** Phaser starts new downloads once per frame, up to this many at a time. */
  maxParallelDownloads: number;
  /** Phaser's own last step for a file: put it in its cache (which uploads an image) and report it. */
  fileProcessComplete(file: LoadedFile): void;
}
/** The parts of a Phaser scene the adapter uses. */
export interface AssetScene extends RigCaches {
  readonly load: PhaserLoader;
  readonly textures: { exists(key: string): boolean; remove(key: string): unknown };
  readonly cache: RigCaches['cache'] & { readonly json: { exists(key: string): boolean; remove(key: string): unknown } };
}

/** ASSET-R6 hold finished images back for the pacer. Only on this loader instance: Phaser's prototype stays untouched. */
function paceImages(load: PhaserLoader, pacer: UploadPacer): void {
  const original = load.fileProcessComplete;
  if (typeof original !== 'function') throw new Error('Phaser loader has no fileProcessComplete: check uploadPacer against this Phaser version');
  load.fileProcessComplete = file => {
    const finish = (): void => { original.call(load, file); };
    if (file.data instanceof HTMLImageElement) pacer.push(finish);
    else finish();
  };
}

/** While a cover hides the screen every file goes out at once: with a limit, small files would wait for one slow frame after another. */
const PARALLEL_COVERED = 64;

export interface PhaserAssetsOptions {
  readonly webgl: boolean;
  /** Files on their way at the same time while the player watches the screen: fewer files, less work per frame. */
  readonly parallelVisible: number;
}
export interface PhaserAssets extends AssetBackend {
  /** ASSET-R6 true while a cover hides the screen: downloads and image work then run at full speed. */
  cover(on: boolean): void;
}

export function createPhaserAssets(scene: AssetScene, pacer: UploadPacer, opts: PhaserAssetsOptions): PhaserAssets {
  const { load, textures, cache } = scene;
  const open = new Map<string, { readonly entry: AssetEntry; readonly settle: (key: string, ok: boolean) => void; queued: boolean; readonly fallbacks: string[] }>();
  const pages = createPageImages(opts.parallelVisible);
  const brokenRigs = new Set<string>(); // rigs whose last try failed and may have left files behind
  paceImages(load, pacer);
  load.maxParallelDownloads = opts.parallelVisible;

  const present = (e: AssetEntry): boolean => {
    switch (e.kind) {
      case 'image': case 'svg': return textures.exists(e.key);
      case 'json': return cache.json.exists(e.key);
      case 'page': return pages.has(e.url);
      case 'rig': return !opts.webgl || isRigLoaded(scene, e.key); // SKA-R10 rigs need WebGL
    }
  };
  const close = (key: string, ok: boolean): void => {
    const o = open.get(key);
    if (!o) return;
    open.delete(key);
    if (!ok && o.entry.kind === 'rig') brokenRigs.add(key);
    o.settle(key, ok);
  };
  const closePresent = (): void => { for (const { entry } of [...open.values()]) if (present(entry)) close(entry.key, true); };
  const queue = (e: Exclude<AssetEntry, PageEntry>): void => {
    const o = open.get(e.key);
    if (o) o.queued = true;
    add(e);
    if (!load.isLoading()) load.start();
  };
  const add = (e: Exclude<AssetEntry, PageEntry>): void => {
    switch (e.kind) {
      case 'image': load.image(e.key, e.url); return;
      case 'svg': load.svg(e.key, e.url, { width: e.width, height: e.height }); return;
      case 'json': load.json(e.key, e.url); return;
      case 'rig':
        if (brokenRigs.delete(e.key)) dropPartialRig(scene, e.key);
        load.rigby(e.key, e.skeleton, e.atlas);
        return;
    }
  };

  load.on(FILE_COMPLETE, closePresent);
  load.on(FILE_ERROR, (file: LoadedFile) => {
    for (const [key, o] of [...open]) {
      if (file.key !== key && !file.key.startsWith(rigFilePrefix(key))) continue;
      const next = o.fallbacks.shift();
      if (next !== undefined) load.image(key, next);
      else close(key, false);
    }
  });
  // A file can end without an event of its own (an image that does not decode): the loader's end closes what is left.
  load.on(LOADER_COMPLETE, () => {
    if (load.isLoading()) return; // another listener of this event already started the next load
    closePresent();
    for (const [key, o] of [...open]) if (o.queued) close(key, false);
  });

  return {
    cover(on) {
      pacer.cover(on);
      pages.cover(on);
      load.maxParallelDownloads = on ? PARALLEL_COVERED : opts.parallelVisible;
    },
    load(entries, settle) {
      for (const entry of entries) {
        if (present(entry)) { settle(entry.key, true); continue; }
        if (entry.kind === 'page') { pages.load(entry.url, ok => { settle(entry.key, ok); }); continue; }
        open.set(entry.key, { entry, settle, queued: false, fallbacks: [...(entry.kind === 'image' && entry.fallbacks || [])] });
        // Phaser turns inline SVG into pictures the moment it is queued, whatever the download limit: one per frame, too.
        if (entry.kind === 'svg') pacer.push(() => { queue(entry); });
        else queue(entry);
      }
    },
    release(entries) {
      for (const e of entries) {
        if (e.kind === 'json') cache.json.remove(e.key);
        else if (e.kind !== 'rig' && e.kind !== 'page') textures.remove(e.key); // a rig stays: Rigby2D holds its own GPU copy until ASSET-R10; page pictures are the browser's
      }
    },
  };
}
