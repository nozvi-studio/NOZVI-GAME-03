// SKA-R11..R14 / SKA-R12b thin Phaser adapter over the pure rig LRU: one loader per game (registry), shared by MetaBgScene and GameScene.
import type { Balance } from '../../core';
import { activeSkin, onActiveSkinChange } from './skins';
import {
  adoptRig, createRigLru, isRigReady, pinRig, requestRig, residentRigs, rigFailed, rigLoaded, touchRig, type RigLru, type RigLruStep,
} from './skinRigLoaderModel';
import { RIGGED_SKINS, isRiggedSkin, skinRigEntry } from './snakeRigModel';

export const SKIN_RIG_LOADER_KEY = 'skinRigLoader';
/** SKA-R12b Phaser key of the persistent RigLoaderScene that runs every runtime rig download (kept here: importers need no scene module). */
export const RIG_LOADER_KEY = 'RigLoader';
/** Vendored Rigby2D cache name (`game.cache.custom.rigby2d`). */
const RIGBY_CACHE = 'rigby2d';
/** Phaser.Loader.Events.COMPLETE (string kept here so the adapter needs no Phaser import). */
const LOADER_COMPLETE = 'complete';
/** Phaser.Core.Events.DESTROY. */
const GAME_DESTROY = 'destroy';

/** One Rigby2D cache value (vendored loader): page name -> Phaser texture key, atlas regions, and the renderer's lazily built GL lookup. */
export interface RigbyCacheEntry {
  readonly pages?: ReadonlyMap<string, string>;
  readonly atlas?: { readonly pages?: readonly { readonly regions?: readonly { readonly name: string; readonly index: number }[] }[] };
  readonly textures?: ((region: string) => { readonly tex?: unknown } | null) | null;
}
interface RigbyCache { get(key: string): RigbyCacheEntry | undefined; remove?(key: string): unknown }
/** The parts of a Phaser scene the adapter uses (cache, textures and registry are the game-wide managers). */
export interface RigLoaderScene {
  readonly cache?: {
    readonly custom?: Record<string, RigbyCache | undefined>;
    /** Vendored Rigby2D parks the skeleton JSON / atlas text here until both land (`rigby2d:<key>:skeleton|atlas`). */
    readonly binary?: { remove?(key: string): unknown };
    readonly text?: { remove?(key: string): unknown };
  };
  readonly textures?: { remove(key: string): unknown; exists?(key: string): boolean };
  readonly registry: { get(key: string): unknown; set(key: string, value: unknown): unknown };
  readonly load?: {
    rigby?(key: string, skeleton: string, atlas: string): void;
    once?(event: string, fn: () => void): unknown;
    off?(event: string, fn: () => void): unknown;
    start?(): void;
    isLoading?(): boolean;
  };
  readonly game?: { readonly renderer?: unknown; readonly events?: { once?(event: string, fn: () => void): unknown } };
}
type Listener = (id: string) => void;

/** SKA-R16 the vendored loader caches a rig once its JSON and atlas land, before (or without) the page PNGs: usable only when every page texture exists. */
export function rigPagesLoaded(data: RigbyCacheEntry | undefined, exists: ((key: string) => boolean) | undefined): boolean {
  if (!data) return false;
  if (!data.pages || !exists) return true;
  if (data.pages.size === 0) return false;   // an empty or corrupt atlas lists no page
  for (const key of data.pages.values()) if (!exists(key)) return false;
  return true;
}

/** SKA-R11 the vendored Rigby2D renderer (`renderer.rigby2d`) uploads its own GL copy of each atlas page into `entry.textures`; delete it with the page. */
export function freeRigbyGlTextures(renderer: unknown, data: RigbyCacheEntry): number {
  const gl = (renderer as { rigby2d?: { deleteTexture?(t: unknown): void } } | null | undefined)?.rigby2d;
  const lookup = data.textures;
  if (!gl?.deleteTexture || typeof lookup !== 'function') return 0;
  const seen = new Set<unknown>();
  for (const page of data.atlas?.pages ?? []) {
    for (const r of page.regions ?? []) {
      const tex = lookup(r.index >= 0 ? `${r.name}${r.index}` : r.name)?.tex;
      if (tex !== undefined && !seen.has(tex)) { seen.add(tex); gl.deleteTexture(tex); }
    }
  }
  return seen.size;
}

export class SkinRigLoader {
  private lru: RigLru;
  private runtime: RigLoaderScene | null = null;
  /** Loads that wait for a scene (only the pinned rig before any scene preloads it). */
  private readonly waiting = new Set<string>();
  /** Loads queued on a Phaser loader, with the scene that owns it. */
  private readonly loading = new Map<string, RigLoaderScene>();
  /** SKA-R11 / SKA-R12b the one 'complete' listener armed per scene loader batch. */
  private readonly armed = new Map<RigLoaderScene, () => void>();
  private readonly readyFns = new Set<Listener>();
  private readonly evictFns = new Set<Listener>();
  private readonly offActive: () => void;

  constructor(private readonly home: RigLoaderScene, extra: number, pinned: string) {
    this.lru = createRigLru(extra);
    if (isRiggedSkin(pinned)) this.apply(pinRig(this.lru, pinned), null);
    for (const id of RIGGED_SKINS) if (this.complete(id)) this.apply(adoptRig(this.lru, id), null);
    this.offActive = onActiveSkinChange(id => this.pin(id));
  }

  /** SKA-R12b the persistent RigLoaderScene whose loader serves runtime requests; the boot pin still waits for the first scene preload (Q9). */
  attach(scene: RigLoaderScene): void {
    this.runtime = scene;
  }

  /** SKA-R11 the scene shut down: its loader dropped in-flight files, so forget them and any partial cache entry (a later request retries). */
  detach(scene: RigLoaderScene): void {
    if (this.runtime === scene) this.runtime = null;
    this.disarm(scene);
    for (const [id, s] of [...this.loading]) {
      if (s !== scene) continue;
      this.dropPartial(id);
      this.settle(id, false);
    }
  }

  /** SKA-R12 queue the pinned rig on a scene's preload (MetaBgScene / GameScene); Phaser starts that loader itself. */
  preloadInto(scene: RigLoaderScene): void {
    const pinned = this.lru.pinned;
    if (pinned === null || this.loading.has(pinned) || this.lru.status[pinned] === 'ready') return;
    if (this.lru.status[pinned] === undefined) this.lru = requestRig(this.lru, pinned).lru;
    this.waiting.delete(pinned);
    if (!this.queue(pinned, scene, false)) this.waiting.add(pinned);
  }

  /** SKA-R11 / SKA-R13 / SKA-R14 make a rig resident (load on demand); false without a live scene or for an unrigged skin. */
  request(id: string): boolean {
    if (!isRiggedSkin(id) || !this.runtime) return false;
    this.apply(requestRig(this.lru, id), this.runtime);
    return true;
  }

  /** SKA-R11 the hero slot shows this resident rig: keep it most recently used (never loads). */
  touch(id: string): void { this.lru = touchRig(this.lru, id); }

  /** SKA-R12 equip re-pins; the old pin becomes a normal LRU entry. */
  pin(id: string): void {
    if (!isRiggedSkin(id)) return;
    const old = this.lru.pinned;
    if (old !== null && old !== id && this.waiting.has(old)) {   // never started: forget it instead of leaving a stale entry
      this.waiting.delete(old);
      this.lru = rigFailed(this.lru, old).lru;
    }
    this.apply(pinRig(this.lru, id), this.runtime);
  }

  isReady(id: string): boolean { return isRigReady(this.lru, id) && this.complete(id); }
  /** SKA-R11 resident ids, pinned first (QA and the memory gate). */
  resident(): readonly string[] { return residentRigs(this.lru); }
  /** SKA-R12b rigReady(id). Returns unsubscribe. */
  onReady(fn: Listener): () => void { this.readyFns.add(fn); return () => { this.readyFns.delete(fn); }; }
  /** SKA-R11 called before a rig's assets are freed: destroy every game object that uses it. Returns unsubscribe. */
  onEvict(fn: Listener): () => void { this.evictFns.add(fn); return () => { this.evictFns.delete(fn); }; }
  dispose(): void { this.offActive(); this.readyFns.clear(); this.evictFns.clear(); }

  private cached(id: string): RigbyCacheEntry | undefined {
    const entry = skinRigEntry(id);
    return entry ? this.home.cache?.custom?.[RIGBY_CACHE]?.get(entry.key) : undefined;
  }

  /** SKA-R16 JSON, atlas and every page texture are present. */
  private complete(id: string): boolean {
    const textures = this.home.textures;
    return rigPagesLoaded(this.cached(id), textures?.exists ? k => textures.exists!(k) : undefined);
  }

  /** SKA-R16 drop a partial cache entry (a page PNG failed) and the page textures that did land, so a later request reloads cleanly. */
  private dropPartial(id: string): void {
    const entry = skinRigEntry(id);
    if (!entry) return;
    // A split failure (JSON landed, atlas failed) builds no entry but leaves the temp key: Phaser would skip it on retry.
    this.home.cache?.binary?.remove?.(`${RIGBY_CACHE}:${entry.key}:skeleton`);
    this.home.cache?.text?.remove?.(`${RIGBY_CACHE}:${entry.key}:atlas`);
    const data = this.cached(id);
    if (!data) return;
    const textures = this.home.textures;
    for (const key of data.pages?.values() ?? []) if (textures?.exists?.(key)) textures.remove(key);
    this.home.cache?.custom?.[RIGBY_CACHE]?.remove?.(entry.key);
  }

  private apply(step: RigLruStep, scene: RigLoaderScene | null): void {
    this.lru = step.lru;
    for (const id of step.evict) this.free(id);
    for (const id of step.load) this.waiting.add(id);
    this.flush(scene, true);
    for (const id of step.ready) {
      this.waiting.delete(id);
      for (const fn of [...this.readyFns]) fn(id);
    }
  }

  private flush(scene: RigLoaderScene | null, start: boolean): void {
    const target = scene ?? this.runtime;
    if (!target) return;
    for (const id of [...this.waiting]) {
      this.waiting.delete(id);
      if (!this.queue(id, target, start)) this.lru = rigFailed(this.lru, id).lru;
    }
  }

  private queue(id: string, scene: RigLoaderScene, start: boolean): boolean {
    const entry = skinRigEntry(id);
    const load = scene.load;
    if (!entry || typeof load?.rigby !== 'function' || typeof load.once !== 'function') return false;
    load.rigby(entry.key, entry.skeleton, entry.atlas);
    this.loading.set(id, scene);
    if (!this.armed.has(scene)) {
      const fn = (): void => { this.armed.delete(scene); this.onComplete(scene); };
      this.armed.set(scene, fn);
      load.once(LOADER_COMPLETE, fn);
    }
    if (start && !(load.isLoading?.() ?? false)) load.start?.();
    return true;
  }

  private disarm(scene: RigLoaderScene): void {
    const fn = this.armed.get(scene);
    if (!fn) return;
    this.armed.delete(scene);
    scene.load?.off?.(LOADER_COMPLETE, fn);
  }

  private onComplete(scene: RigLoaderScene): void {
    for (const [id, s] of [...this.loading]) {
      if (s !== scene) continue;
      const ok = this.complete(id);
      if (!ok) this.dropPartial(id);
      this.settle(id, ok);
    }
  }

  private settle(id: string, ok: boolean): void {
    this.loading.delete(id);
    this.apply(ok ? rigLoaded(this.lru, id) : rigFailed(this.lru, id), null);
  }

  /** SKA-R11 evict: listeners destroy their rig objects first, then the Rigby2D GL textures, the Phaser page textures and the cache entry go. */
  private free(id: string): void {
    for (const fn of [...this.evictFns]) fn(id);
    const entry = skinRigEntry(id);
    const cache = this.home.cache?.custom?.[RIGBY_CACHE];
    const data = entry ? cache?.get(entry.key) : undefined;
    if (!entry || !data) return;
    freeRigbyGlTextures(this.home.game?.renderer, data);
    for (const key of data.pages?.values() ?? []) this.home.textures?.remove(key);
    cache?.remove?.(entry.key);
  }
}

/** SKA-R12b the one loader per game (registry key skinRigLoader), created on first use with the equipped skin pinned; null without balance. */
export function skinRigLoaderOf(scene: RigLoaderScene): SkinRigLoader | null {
  // Optional chaining: some scene test harnesses have no registry; production scenes always do.
  const existing = scene.registry?.get(SKIN_RIG_LOADER_KEY);
  if (existing instanceof SkinRigLoader) return existing;
  const balance = scene.registry?.get('balance') as Balance | undefined;
  if (!balance?.skinAnim) return null;
  const loader = new SkinRigLoader(scene, balance.skinAnim.load.lruExtra, activeSkin());
  scene.registry.set(SKIN_RIG_LOADER_KEY, loader);
  scene.game?.events?.once?.(GAME_DESTROY, () => loader.dispose()); // stop following equips once the game is gone
  return loader;
}
