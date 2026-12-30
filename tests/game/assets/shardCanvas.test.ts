// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import json from '../../../config/balance.json';
import { composeShard } from '../../../src/game/assets/shardCanvas';

const ART = json.ui.shards;

describe('ECO-R23 a shard drawn on a canvas', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('ECO-R23 puts the face into the frame as mockup B2 does: cut by the frame, its light only, over the colour of the tier', async () => {
    const calls: string[] = [];
    let boards = 0;
    vi.stubGlobal('Image', class { src = ''; decode = () => Promise.resolve(); });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function () {
      const name = `board${++boards}`;
      const ctx = {
        globalCompositeOperation: 'source-over', globalAlpha: 1,
        drawImage(img: { src?: string }, ...at: number[]) {
          calls.push(`${name} ${ctx.globalCompositeOperation} ${ctx.globalAlpha} ${img.src ?? 'face'} ${at.map(n => Math.round(n)).join(' ')}`);
        },
      };
      return ctx as never;
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(done => { done(new Blob(['x'])); });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:piece');
    expect(await composeShard('frame', 'avatar', ART)).toBe('blob:piece');
    // 320 px: the tinted area is 288 px, 16 px from each edge; the avatar is 432 px wide and starts 46 % / 14 % before it
    expect(calls).toEqual([
      'board1 source-over 1 avatar -116 -24 432 432',
      'board1 destination-in 1 frame 16 16 288 288',
      'board1 destination-in 1 frame 0 0 320 320',
      'board2 source-over 1 frame 0 0 320 320',
      'board2 luminosity 0.62 face 0 0',
    ]);
  });
  it('ECO-R23 rejects without a canvas', async () => {
    vi.stubGlobal('Image', class { src = ''; decode = () => Promise.resolve(); });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    await expect(composeShard('frame', 'avatar', ART)).rejects.toThrow('no canvas');
  });
});
