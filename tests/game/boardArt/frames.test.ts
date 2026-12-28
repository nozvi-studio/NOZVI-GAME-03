// @vitest-environment node
// BOARD-ART-R10 the atlas of the board pieces and its frame table.
import { readFileSync, statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { bundles } from '../../../src/game/assets/bundles';
import { BOARD_ART, BOARD_ART_FRAMES } from '../../../src/game/art/boardArt/frames';

type Rect = { x: number; y: number; w: number; h: number };
const table = JSON.parse(readFileSync(`public/${BOARD_ART.frames.url}`, 'utf8')) as Record<string, Rect>;
const master = readFileSync('assets/raw/png/board/board.png');
const [W, H] = [master.readUInt32BE(16), master.readUInt32BE(20)];

it('BOARD-ART-R10 the run bundle holds the atlas and its frame table', () => {
  const run = bundles('snake').run;
  expect(run.find(e => e.key === BOARD_ART.key)).toMatchObject({ kind: 'image', url: BOARD_ART.url });
  expect(run.find(e => e.key === BOARD_ART.frames.key)).toMatchObject({ kind: 'json', url: BOARD_ART.frames.url });
});
it('BOARD-ART-R1 board.json has exactly the names of BOARD_ART_FRAMES', () => {
  expect(Object.keys(table).sort()).toEqual([...BOARD_ART_FRAMES].sort());
});
it('BOARD-ART-R10 every frame lies inside the atlas and no two overlap', () => {
  const all = Object.entries(table);
  for (const [n, r] of all) expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H, n).toBe(true);
  for (const [i, [n, a]] of all.entries()) for (const [m, b] of all.slice(i + 1))
    expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${n} / ${m}`).toBe(true);
});
it('BOARD-ART-R10 the atlas is at most 1024 x 1024 px and 200 KB', () => {
  expect(Math.max(W, H)).toBeLessThanOrEqual(1024);
  expect(statSync(`public/${BOARD_ART.url}`).size).toBeLessThanOrEqual(200 * 1024);
});
