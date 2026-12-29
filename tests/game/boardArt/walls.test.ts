// BOARD-ART-R1, R3, R6 the wall of Tail Snip (MEC-006).
import { expect, it } from 'vitest';
import type { SimSnapshot } from '../../../src/core';
import { wallPoses } from '../../../src/game/art/boardArt/walls';
import { telegraphCtx } from '../../../src/game/render/telegraph';
import { loadBalance } from '../../support/balance';

const b = loadBalance(), cfg = b.ui.boardArt, crumbleMs = b.hazard.crumbleMs;
const poses = (state: 'solid' | 'crumble', leftMs: number, reduced = false) => wallPoses(
  { hazards: [], snipWall: [{ x: 2, y: 5, state, leftMs }] } as unknown as SimSnapshot, { tel: telegraphCtx(b), reduced, cfg, crumbleMs });

it('BOARD-ART-R3 a standing wall cell shows its full picture on its cell', () => {
  expect(poses('solid', 10)).toMatchObject([{ frame: 'snip_wall', x: 2, y: 5, scaleX: cfg.snipSize, alpha: 1 }]);
  expect(cfg.snipSize).toBeGreaterThanOrEqual(0.9);
});
it('BOARD-ART-R3 a crumbling cell is pale and smaller from its first frame, and shrinks away', () => {
  const [first] = poses('crumble', crumbleMs), [late] = poses('crumble', crumbleMs / 4);
  expect(first!.alpha).toBe(cfg.fadeAlpha);
  expect(first!.scaleX).toBeLessThan(0.9);
  expect(late!.scaleX).toBeLessThan(first!.scaleX);
});
it('BOARD-ART-R6 Reduce Motion: a crumbling cell is one still picture', () => {
  expect(poses('crumble', 20, true)).toEqual(poses('crumble', crumbleMs, true));
});
