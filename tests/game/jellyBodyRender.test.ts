import { describe, expect, it } from 'vitest';
import type { SimSnapshot } from '../../src/core';
import { SKIN_IDS, skinBody } from '../../src/game/art/skins';
import { boardLook } from '../../src/game/render/biomePalette';
import { createJellyBodyState, triggerGulp } from '../../src/game/render/jellyBodyModel';
import { drawSnake } from '../../src/game/render/snake';
import { loadBalance } from '../support/balance';
import { gfx } from '../support/gfx';

const balance = loadBalance();
const cfg = balance.ui.jellyBody;

function makeSnap(len = 6): SimSnapshot {
  const snake = Array.from({ length: len }, (_, i) => ({ x: 10 - i, y: 5 }));
  return {
    snake,
    headFrom: { x: 9, y: 5 },
    tailFrom: { x: 10 - len, y: 5 },
    tickAlpha: 1,
    dir: { x: 1, y: 0 },
    status: 'playing',
    outcome: null,
  } as unknown as SimSnapshot;
}

describe('BODY-JELLY-R8/R9 capsule renderer', () => {
  it('BODY-JELLY-R9 renders all 5 skins with alternating capsules, tip colour, and skin markings', () => {
    const snap = makeSnap(8);
    for (const skin of SKIN_IDS) {
      const look = boardLook(1, skin);
      const state = createJellyBodyState();
      const { g, calls } = gfx();
      drawSnake(g, snap, 36, look, 0, 1.6, false, 0, { state, cfg, timeMs: 500, reduced: false, manaReady: false });

      const fills = calls.filter(c => c[0] === 'fillStyle').map(c => c[1]);
      expect(fills).toContain(look.outline.snake);
      expect(fills).toContain(look.snake.body);
      expect(fills).toContain(look.snake.bodyB);
      expect(fills).toContain(look.snake.tip);

      if (skin === 'ginger') {
        expect(calls.some(c => c[0] === 'fillRoundedRect')).toBe(true);
      }
      if (skin === 'pup' || skin === 'capy') {
        expect(fills).toContain(look.snake.pattern);
      }
    }
  });

  it('BODY-JELLY-R6/R9 golden gulp triggers golden glow and tip pop ring on arrival', () => {
    const snap = makeSnap(8);
    const look = boardLook(1, 'snake');
    const state = createJellyBodyState();
    triggerGulp(state, 1000, true, cfg);

    // Mid-wave: golden glow present
    const mid = gfx();
    drawSnake(mid.g, snap, 36, look, 0, 1.6, false, 0, { state, cfg, timeMs: 1250, reduced: false, manaReady: false });
    expect(mid.calls.some(c => c[0] === 'fillStyle' && c[1] === 0xffe66d)).toBe(true);

    // Arrival: tip pop strokeCircle present
    const durSec = Math.min(cfg.gulpMaxDurSec, cfg.gulpBaseDurSec + 8 * cfg.gulpPerCellSec);
    const pop = gfx();
    drawSnake(pop.g, snap, 36, look, 0, 1.6, false, 0, { state, cfg, timeMs: 1000 + durSec * 1000 + 80, reduced: false, manaReady: false });
    expect(pop.calls.some(c => c[0] === 'strokeCircle')).toBe(true);
  });

  it('BODY-JELLY-R7/R8 manaReady draws cyan sheen when motion is enabled, suppressed in Reduce Motion', () => {
    const snap = makeSnap(8);
    const look = boardLook(1, 'snake');
    const sOn = createJellyBodyState();
    const on = gfx();
    drawSnake(on.g, snap, 36, look, 0, 1.6, false, 0, { state: sOn, cfg, timeMs: 500, reduced: false, manaReady: true });
    expect(on.calls.some(c => c[0] === 'fillStyle' && c[1] === 0x00e5ff)).toBe(true);

    const sOff = createJellyBodyState();
    const off = gfx();
    drawSnake(off.g, snap, 36, look, 0, 1.6, false, 0, { state: sOff, cfg, timeMs: 500, reduced: true, manaReady: true });
    expect(off.calls.some(c => c[0] === 'fillStyle' && c[1] === 0x00e5ff)).toBe(false);
  });

  it('BODY-JELLY-R8 capybara soft tip glow is suppressed under Reduce Motion', () => {
    const snap = makeSnap(8);
    const look = boardLook(1, 'capy');
    const a = gfx();
    drawSnake(a.g, snap, 36, look, 0, 1.6, false, 0, { state: createJellyBodyState(), cfg, timeMs: 400, reduced: false, manaReady: false });
    const b = gfx();
    drawSnake(b.g, snap, 36, look, 0, 1.6, false, 0, { state: createJellyBodyState(), cfg, timeMs: 400, reduced: true, manaReady: false });
    expect(a.count('fillCircle')).toBeGreaterThan(b.count('fillCircle'));
  });
});

describe('SKA-W1-R12 patches marking', () => {
  it('SKA-W1-R12 patches adds exactly one pattern-coloured fillEllipse on odd beads 1, 3, 5 only', () => {
    const snap = makeSnap(6);
    const spec = skinBody('ginger') as { marking: string };
    const orig = spec.marking;
    const render = (): { ellipses: number; patches: number } => {
      const look = boardLook(1, 'ginger');
      const { g, calls } = gfx();
      drawSnake(g, snap, 36, look, 0, 1.6, false, 0, { state: createJellyBodyState(), cfg, timeMs: 500, reduced: false, manaReady: false });
      const patches = calls.filter((c, i) => c[0] === 'fillStyle' && c[1] === look.snake.pattern && c[2] === cfg.patchAlpha && calls[i + 1]![0] === 'fillEllipse').length;
      return { ellipses: calls.filter(c => c[0] === 'fillEllipse').length, patches };
    };
    try {
      spec.marking = 'none';
      const base = render();
      spec.marking = 'patches';
      const withP = render();
      expect(base.patches).toBe(0);
      expect(withP.patches).toBe(3);
      expect(withP.ellipses - base.ellipses).toBe(3);
    } finally {
      spec.marking = orig;
    }
  });
});
