import { describe, expect, it } from 'vitest';
import { boardRect, D3_RUN, D4_RUN, d3HudLayout } from '../../src/game/hud/d3HudLayout';
import { contrastRatio } from '../../src/game/render/biomePalette';
import { TOKENS, toInt } from '../../src/game/uiTokens';
import skillRowRaw from '../../src/game/hud/SkillRow.ts?raw';

const hudRaw = import.meta.glob('../../src/game/hud/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('D4-P5-R1 / R2 flat in-run HUD & board frame rules', () => {
  it('D4-P5-R1 board frame lip is 4px and the board stays 340 wide at 640, 700 and 780', () => {
    expect(D4_RUN.board.lip).toBe(4);
    for (const hm of [640, 700, 780]) expect(boardRect(hm).size).toBe(D3_RUN.boardSize);
  });

  it('D4-P5-R2 HUD-TOP-R1 layout exposes the level bar at pill height, 48px pause button, and no ribbon skin in hud sources', () => {
    const l = d3HudLayout(640, false);
    expect(l.levelBar.h).toBe(D4_RUN.top.pillH);
    expect(l.pause.w).toBe(48);
    expect(l.pause.h).toBe(48);
    const allHud = Object.values(hudRaw).join('\n');
    expect(allHud).not.toMatch(/'ribbon'/);
  });

  it('D4-P5-R2 top bar, energy and semantic badge tokens match Mystic palette with >= 3:1 badge text contrast', () => {
    const { hud, badge, energy } = TOKENS.d4run;
    expect(hud.surface).toBe('#FFFFFF');
    expect(hud.mango).toBe('#FFD43B');
    expect(hud.track).toBe('#0A3E44');
    expect(energy.fill).toBe('#00E5FF');
    expect(energy.track).toBe('#0A3E44');
    expect(badge.ready).toBe('#18D2F5');
    expect(badge.short).toBe('#D9F1F0');
    expect(badge.ready).not.toBe(TOKENS.danger.text);
    expect(badge.short).not.toBe(TOKENS.danger.text);
    expect(contrastRatio(toInt(badge.text), toInt(badge.ready))).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(toInt(badge.text), toInt(badge.short))).toBeGreaterThanOrEqual(3);
  });

  it('D4-P5-R2 HUD-SKILL-R3 SkillRow tiles have a 4px lip, no danger tone and no glossBand', () => {
    expect(D4_RUN.skill.lip).toBe(4);
    expect(skillRowRaw).not.toMatch(/danger/);
    expect(skillRowRaw).not.toMatch(/glossBand/);
  });
});
