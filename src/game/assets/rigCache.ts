// SKA-R16 what the vendored Rigby2D loader leaves in Phaser's game-wide caches, shared by the asset store and the skin loader. No Phaser import.

/** Vendored Rigby2D cache name (`game.cache.custom.rigby2d`). */
export const RIGBY_CACHE = 'rigby2d';

/** Start of the loader key of every file of one rig: `rigby2d:<rig>:skeleton`, `:atlas`, `:page:<name>`. */
export const rigFilePrefix = (rig: string): string => `${RIGBY_CACHE}:${rig}:`;

/** One Rigby2D cache value (vendored loader): page name -> Phaser texture key, atlas regions, and the renderer's lazily built GL lookup. */
export interface RigbyCacheEntry {
  readonly pages?: ReadonlyMap<string, string>;
  readonly atlas?: { readonly pages?: readonly { readonly regions?: readonly { readonly name: string; readonly index: number }[] }[] };
  readonly textures?: ((region: string) => { readonly tex?: unknown } | null) | null;
}
interface RigbyCache { get(key: string): RigbyCacheEntry | undefined; remove?(key: string): unknown }
/** The game-wide managers a rig lives in. */
export interface RigCaches {
  readonly cache?: {
    readonly custom?: Record<string, RigbyCache | undefined>;
    /** Vendored Rigby2D parks the skeleton JSON / atlas text here until both land (`rigby2d:<key>:skeleton|atlas`). */
    readonly binary?: { remove?(key: string): unknown };
    readonly text?: { remove?(key: string): unknown };
  };
  readonly textures?: { remove(key: string): unknown; exists?(key: string): boolean };
}

/** SKA-R16 the vendored loader caches a rig once its JSON and atlas land, before (or without) the page PNGs: usable only when every page texture exists. */
export function rigPagesLoaded(data: RigbyCacheEntry | undefined, exists: ((key: string) => boolean) | undefined): boolean {
  if (!data) return false;
  if (!data.pages || !exists) return true;
  if (data.pages.size === 0) return false;   // an empty or corrupt atlas lists no page
  for (const key of data.pages.values()) if (!exists(key)) return false;
  return true;
}

/** SKA-R16 RIG-BOARD-R8 a rig can be drawn: its JSON, its atlas and all its page images are in. */
export function isRigLoaded(home: RigCaches, key: string): boolean {
  return rigPagesLoaded(home.cache?.custom?.[RIGBY_CACHE]?.get(key), home.textures?.exists ? k => home.textures!.exists!(k) : undefined);
}

/** SKA-R16 forget a half-loaded rig (a page image failed) and the pages that did land, so a later request reloads cleanly. */
export function dropPartialRig(home: RigCaches, key: string): void {
  // A split failure (JSON landed, atlas failed) builds no entry but leaves the temp key: Phaser would skip it on retry.
  home.cache?.binary?.remove?.(`${rigFilePrefix(key)}skeleton`);
  home.cache?.text?.remove?.(`${rigFilePrefix(key)}atlas`);
  const rigs = home.cache?.custom?.[RIGBY_CACHE];
  const data = rigs?.get(key);
  if (!data) return;
  for (const page of data.pages?.values() ?? []) if (home.textures?.exists?.(page)) home.textures.remove(page);
  rigs?.remove?.(key);
}
