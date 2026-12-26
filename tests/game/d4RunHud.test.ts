import { describe, expect, it } from 'vitest';
import { boardRect, D3_RUN, D4_RUN, d3HudLayout } from '../../src/game/hud/d3HudLayout';
import skillRowRaw from '../../src/game/hud/SkillSlot.ts?raw';

const hudRaw = import.meta.glob('../../src/game/hud/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('D4-P5-R1 / R2 flat in-run HUD & board frame rules', () => {
  it('D4-P5-R1 board frame lip is 4px and the board stays 340 wide at 640, 700 and 780', () => {
    expect(D4_RUN.board.lip).toBe(4);
    for (const hm of [640, 700, 780]) expect(boardRect(hm).size).toBe(D3_RUN.boardSize);
  });

  it('D4-P5-R2 HUD-TOP-R1 the pause button is at least 48px and hud sources have no ribbon skin', () => {
    expect(d3HudLayout(640, false).pause.w).toBeGreaterThanOrEqual(48);
    const allHud = Object.values(hudRaw).join('\n');
    expect(allHud).not.toMatch(/'ribbon'/);
  });

  it('D4-P5-R2 HUD-SKILL-R3 the skill row uses no danger tone', () => {
    expect(skillRowRaw).not.toMatch(/danger/);
  });
});
