import { expect, it } from 'vitest';
import { TOKENS } from '../../src/game/uiTokens';
import { bootRects, logoSpec } from '../../src/game/ui/menuLayout';

it('D3-R11 logoSpec: MANGO yellow with mango line, SNAKE white with ink line, ink drop under both', () => {
  const s = logoSpec(0.92);
  expect(s.lines.map(l => l.key)).toEqual(['logo.mango', 'logo.snake']);
  expect(s.lines[0]).toMatchObject({ fill: TOKENS.d3.logo.mango, stroke: TOKENS.d3.logo.mangoLine });
  expect(s.lines[1]).toMatchObject({ fill: TOKENS.d3.white, stroke: TOKENS.d3.ink });
  for (const l of s.lines) { expect(l.back).toBe(TOKENS.d3.inkDeep); expect(l.backY - l.y).toBeCloseTo(6 * 0.92); }
  expect(s.fontPx).toBeCloseTo(70 * 0.92); expect(s.h).toBeCloseTo(150 * 0.92);
  expect(s.lines[0]!.y).toBeCloseTo((64 - 0.35 * 70) * 0.92); // centre of the caps, mock px from the logo top
});

it('D3-R10 bootRects: board positions at 640, group centred on taller canvases, all inside', () => {
  const a = bootRects(640);
  expect(a.bar).toEqual({ x: 60, y: 420, w: 240, h: 26 });
  const b = bootRects(780);
  expect(b.bar.y - a.bar.y).toBeCloseTo(70); expect(b.logo.y - a.logo.y).toBeCloseTo(70);
  for (const hm of [640, 779, 800]) { const r = bootRects(hm); expect(r.text.y + r.text.h).toBeLessThanOrEqual(hm); }
});
