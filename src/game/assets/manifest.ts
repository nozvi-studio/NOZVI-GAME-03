// ASSET-R1 the shape of every asset the game loads. Pure: no Phaser, no DOM.

interface EntryBase {
  /** Texture or cache key; the same key in two bundles is the same file. */
  readonly key: string;
  /** File size in KB (all files of a rig together): the weight in the loading bar (ASSET-R4). */
  readonly kb: number;
}
export interface ImageEntry extends EntryBase {
  readonly kind: 'image';
  readonly url: string;
  /** Files to try, in this order, when `url` cannot be loaded. */
  readonly fallbacks?: readonly string[];
}
export interface SvgEntry extends EntryBase { readonly kind: 'svg'; readonly url: string; readonly width: number; readonly height: number }
export interface JsonEntry extends EntryBase { readonly kind: 'json'; readonly url: string }
/** A Rigby2D rig: skeleton JSON, atlas and the page images the atlas names. */
export interface RigEntry extends EntryBase { readonly kind: 'rig'; readonly skeleton: string; readonly atlas: string }

/** A picture only the page (DOM) shows: it goes into the browser's cache, never to the GPU (ASSET-R11). */
export interface PageEntry extends EntryBase { readonly kind: 'page'; readonly url: string }

export type AssetEntry = ImageEntry | SvgEntry | JsonEntry | RigEntry | PageEntry;
