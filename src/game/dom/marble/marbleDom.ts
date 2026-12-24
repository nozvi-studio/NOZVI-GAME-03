// MEC-010 what the parts of the Marble screen share: nodes placed in cabinet space and the presentation numbers.
import type { Session } from '../../../session';
import type { GameBalance } from '../../config/gameBalance';
import { toPct } from '../../flow/marbleView';
import { marbleAsset } from '../../marble/marbleAssets';
import { CANVAS_SIZE } from '../../marble/marbleLayout';
import { el } from '../screens/screenParts';

export type MarbleModel = ReturnType<Session['marbleModel']>;
export type MarbleCfg = GameBalance['ui']['marble'];
export type MarbleAssetName = Parameters<typeof marbleAsset>[0];

const { width: W, height: H } = CANVAS_SIZE;

export const place = (node: HTMLElement, x: number, y: number, w: number, h: number): HTMLElement => {
  Object.assign(node.style, { left: toPct(x, W), top: toPct(y, H), width: toPct(w, W), height: toPct(h, H) });
  return node;
};

export const image = (asset: MarbleAssetName, cls: string): HTMLImageElement =>
  el('img', cls, { src: marbleAsset(asset), alt: '', draggable: 'false' });

/** Writes only when the source really changes: assigning the same src re-runs image loading. */
export const setSrc = (img: HTMLImageElement, asset: MarbleAssetName): void => {
  const src = marbleAsset(asset);
  if (img.getAttribute('src') !== src) img.src = src;
};
