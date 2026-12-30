// ECO-R23 draws one shard: the frame of the tier with a part of the avatar in it, as the CSS of mockup B2 (piece V2) puts it together.
import type { ShardArtBalance } from '../config/types';

const load = async (src: string): Promise<HTMLImageElement> => {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
};

function board(px: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('shard: no canvas');
  return { canvas, ctx };
}

/** URL of the finished picture. It lives as long as the page: there is one per tier and skin. Rejects when it cannot be drawn. */
export async function composeShard(frameUrl: string, avatarUrl: string, art: ShardArtBalance): Promise<string> {
  const [frame, avatar] = await Promise.all([load(frameUrl), load(avatarUrl)]);
  const px = art.picturePx, area = px * art.scale, inset = (px - area) / 2;
  const face = board(px), size = area * art.avatarSize;
  face.ctx.drawImage(avatar, inset + area * art.avatarLeft, inset + area * art.avatarTop, size, size);
  face.ctx.globalCompositeOperation = 'destination-in'; // cut by the frame: the smaller one, and never over the edge of the real one
  face.ctx.drawImage(frame, inset, inset, area, area);
  face.ctx.drawImage(frame, 0, 0, px, px);
  const { canvas, ctx } = board(px);
  ctx.drawImage(frame, 0, 0, px, px);
  ctx.globalCompositeOperation = 'luminosity'; // the light of the face, the colour of the tier
  ctx.globalAlpha = art.alpha;
  ctx.drawImage(face.canvas, 0, 0);
  const blob = await new Promise<Blob | null>(done => { canvas.toBlob(done); });
  if (!blob) throw new Error('shard: empty picture');
  return URL.createObjectURL(blob);
}
