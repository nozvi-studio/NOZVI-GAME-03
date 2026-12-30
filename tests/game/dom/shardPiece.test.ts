// @vitest-environment happy-dom
import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import json from '../../../config/balance.json';

const compose = vi.hoisted(() => vi.fn<(frame: string, avatar: string) => Promise<string>>());
vi.mock('../../../src/game/assets/shardCanvas', () => ({ composeShard: compose }));

const load = () => import('../../../src/game/dom/shardPiece');
const src = (piece: HTMLElement): string | null | undefined => piece.querySelector('img')?.getAttribute('src');
const settle = () => new Promise(done => { setTimeout(done, 0); });

describe('ECO-R23 the shard piece', () => {
  beforeEach(() => {
    vi.resetModules(); // the pictures live as long as the page
    compose.mockReset();
    compose.mockImplementation((frame, avatar) => Promise.resolve(`blob:${frame}+${avatar}`));
  });

  it('ECO-R23 the plain pictures are shipped', async () => {
    const { SHARD_FRAME_URL } = await load();
    for (const url of Object.values(SHARD_FRAME_URL)) expect(existsSync(`public${url}`), url).toBe(true);
  });
  it('ECO-R23 shows the plain frame until the picture with the avatar is ready', async () => {
    const { shardPiece, SHARD_FRAME_URL } = await load();
    const piece = shardPiece({ tier: 'rare', skinId: 'otter', sizePx: 48 });
    expect(src(piece)).toBe(SHARD_FRAME_URL.rare);
    expect(piece.style.width).toBe('48px');
    expect(piece.getAttribute('aria-hidden')).toBe('true');
    await settle();
    expect(src(piece)).toBe('blob:/ui/currency/shard-rare.webp+/skins/otter/portrait.webp');
  });
  it('ECO-R23 draws a tier and skin once, and later pieces show it at once', async () => {
    const { shardPiece, shardPicture } = await load();
    const pieces = Array.from({ length: 10 }, () => shardPiece({ tier: 'rare', skinId: 'otter', sizePx: 36 }));
    const url = await shardPicture('rare', 'otter');
    await settle();
    expect(pieces.every(p => src(p) === url)).toBe(true);
    expect(src(shardPiece({ tier: 'rare', skinId: 'otter', sizePx: 36 }))).toBe(url);
    expect(compose).toHaveBeenCalledTimes(1);
    await shardPicture('epic', 'otter');
    expect(compose).toHaveBeenCalledTimes(2);
  });
  it('ECO-R23 stays plain without a skin, for "?" and below avatarFromPx', async () => {
    const { shardPiece, SHARD_FRAME_URL } = await load();
    const small = json.ui.shards.avatarFromPx - 1;
    const plain = [shardPiece({ tier: 'epic', skinId: null, sizePx: 150 }), shardPiece({ tier: 'wild', skinId: 'otter', sizePx: 150 }),
      shardPiece({ tier: 'rare', skinId: 'otter', sizePx: small })];
    await settle();
    expect(plain.map(src)).toEqual([SHARD_FRAME_URL.epic, SHARD_FRAME_URL.wild, SHARD_FRAME_URL.rare]);
    expect(compose).not.toHaveBeenCalled();
  });
  it('ECO-R23 a picture that cannot be drawn leaves the plain frame, and the next piece tries again', async () => {
    const { shardPicture, shardPiece, SHARD_FRAME_URL } = await load();
    compose.mockRejectedValueOnce(new Error('no canvas'));
    const piece = shardPiece({ tier: 'rare', skinId: 'otter', sizePx: 48 });
    await settle();
    expect(src(piece)).toBe(SHARD_FRAME_URL.rare);
    expect(await shardPicture('rare', 'otter')).toMatch(/^blob:/);
  });
});
