// RUN-LOOK-R4 the one recipe behind every HUD part.
import { describe, expect, it } from 'vitest';
import { bundles } from '../../src/game/assets/bundles';
import { HUD_PART, HUD_PART_SCALE, hudPartKey, hudPartSvg, type HudPart } from '../../src/game/hud/hudArt';
import { TOKENS } from '../../src/game/uiTokens';

const PARTS = Object.keys(HUD_PART) as HudPart[];
const F = TOKENS.d4run.family;

describe('RUN-LOOK-R4 one HUD family', () => {
  it.each(PARTS)('%s fills exactly its own size', p => {
    const { w, h } = HUD_PART[p];
    expect(hudPartSvg(p)).toContain(`viewBox="0 0 ${w} ${h}"`);
  });
  it.each(['pauseDisc', 'levelPill', 'levelBadge', 'scorePill', 'socket', 'socketLocked', 'rail', 'energyBadge'] as const)(
    '%s has the dark outline and the hard bottom lip', p => {
      expect(hudPartSvg(p)).toContain(F.outline);
      expect(hudPartSvg(p)).toContain(F.lip);
    });
  it('level badge and energy badge have a gold rim, the others a turquoise one', () => {
    for (const p of ['levelBadge', 'energyBadge'] as const) {
      expect(hudPartSvg(p), p).toContain(F.gold[1]);
      expect(hudPartSvg(p), p).not.toContain(F.rim[1]);
    }
    for (const p of ['pauseDisc', 'levelPill', 'scorePill', 'socket', 'rail'] as const) expect(hudPartSvg(p), p).toContain(F.rim[1]);
  });
  it('RUN-LOOK-R7 the socket without energy is a muted copy: same shapes, other colours', () => {
    const shape = (s: string): string => s.replace(/#[0-9a-f]{6}/gi, '');
    expect(shape(hudPartSvg('socketOff'))).toBe(shape(hudPartSvg('socket')));
    expect(hudPartSvg('socketOff')).not.toContain(F.rim[1]);
  });
  it('no part uses an SVG filter or an outside file', () => {
    for (const p of PARTS) expect(hudPartSvg(p), p).not.toMatch(/<filter|<image|href/);
  });
  it('RUN-LOOK-R11 the run bundle rasterises every part once, sharp enough for the phone', () => {
    const run = bundles('snake').run;
    for (const p of PARTS) {
      expect(run.filter(e => e.key === hudPartKey(p)), p).toEqual([expect.objectContaining(
        { kind: 'svg', width: HUD_PART[p].w * HUD_PART_SCALE, height: HUD_PART[p].h * HUD_PART_SCALE })]);
    }
  });
});
