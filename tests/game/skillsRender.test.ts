import { expect, it } from 'vitest';
import { createSim } from '../../src/core';
import { DEFAULT_LOOK } from '../../src/game/render/biomePalette';
import { LIGHT } from '../../src/game/render/palette';
import { drawSkillObjects } from '../../src/game/render/skills';
import { loadBalance } from '../support/balance';
import { gfx } from '../support/gfx';

it('RIG-BOARD-R7 rigged orbs and rain mangoes are skipped while the snip wall still draws', () => {
  const balance = loadBalance();
  const snapshot = {
    ...createSim(balance, 1).snapshot(),
    orbs: [{ x: 1, y: 1, leftMs: 1000 }],
    rainMangoes: [{ x: 2, y: 2, leftMs: 1000 }],
    snipWall: [{ x: 3, y: 3, state: 'solid' as const, leftMs: 1000 }],
  };
  const { g, calls } = gfx();
  drawSkillObjects(g, snapshot, 30, LIGHT, DEFAULT_LOOK, balance, 0, new Set(['pk:orb:1,1', 'pk:mango:2,2']));

  expect(calls.some(([method, x, y]) => method === 'strokeCircle' && x === 45 && y === 45)).toBe(false);
  expect(calls.some(([method, x, y]) => method === 'fillEllipse' && x === 75 && y === 75)).toBe(false);
  expect(calls.some(([method, x]) => method === 'fillRect' && x === 96)).toBe(true);
});
