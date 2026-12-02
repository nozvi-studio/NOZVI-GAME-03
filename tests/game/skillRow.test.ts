import { afterEach, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { perimeterPath } from '../../src/game/hud/gaugeGeometry';
import { SkillRow } from '../../src/game/hud/SkillRow';
import { D3_RUN, d3HudLayout } from '../../src/game/hud/d3HudLayout';
import { d3 } from '../../src/game/ui/layout';
import { TOKENS, toInt } from '../../src/game/uiTokens';
import { contrastRatio } from '../../src/game/render/biomePalette';
import { skillRowView } from '../../src/game/hud/skillRowModel';
import type { SkillState, SkillView } from '../../src/game/hud/hudModel';
import { loadBalance } from '../support/balance';
import { sceneHarness } from '../support/scene';

vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  Geom: { Rectangle: Object.assign(class { constructor(..._a: number[]) {} }, { Contains: () => false }) } } }));
afterEach(() => vi.unstubAllGlobals());
const b = loadBalance();
const COST = 40, LEVEL = 11;
const skill = (state: SkillState, charge: number): SkillView => ({ slot: 0, id: 'slowmo', cost: COST, state, ring: null, charge, leftMs: 0 });
const view = (k: SkillView) => skillRowView(LEVEL, Math.round(k.charge * COST), [k, null], b);
const fixture = (reduced = false) => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: reduced }) });
  const h = sceneHarness();
  const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {}, b);
  return { row, h, adds: h.adds, apply: (k: SkillView) => row.apply(view(k)) };
};

it('HUD-TOP-R11 perimeterPath starts at top-centre, runs clockwise, frac 1 closes the loop', () => {
  const full = perimeterPath(48, 48, 12, 1, 64);
  expect(full[0]).toEqual({ x: 0, y: -24 });
  expect(full.at(-1)!.x).toBeCloseTo(0); expect(full.at(-1)!.y).toBeCloseTo(-24);
  const quarter = perimeterPath(48, 48, 12, 0.25, 64);
  expect(quarter.at(-1)!.x).toBeGreaterThan(20);             // reached the right side
  expect(perimeterPath(48, 48, 12, 0, 64)).toEqual([{ x: 0, y: -24 }]);
});

it('MOT-4-R11 HUD-SKILL-R3 off -> ready pops the tile (scale to releaseOvershoot over tapUpMs) and switches cost pill styling', () => {
  const { adds, apply, h } = fixture();
  apply(skill('off', 0.5));
  const offCmds = JSON.stringify(h.find('skill-0-chip').commands);
  expect(h.find('skill-0-chip').commands.some(c => c[0] === 'fillStyle' && c[1] === toInt(TOKENS.d4run.skill.costOffBg))).toBe(true);
  apply(skill('ready', 1));
  expect(adds.some(a => a.scaleX === b.motion.releaseOvershoot)).toBe(true);
  expect(h.find('skill-0-chip').commands.some(c => c[0] === 'fillStyle' && c[1] === toInt(TOKENS.d4run.skill.costReadyBg))).toBe(true);
  expect(JSON.stringify(h.find('skill-0-chip').commands)).not.toBe(offCmds);
});
it('MOT-4-R11 ready -> off dips alpha for readyDipMs with no scale change', () => {
  const { adds, apply } = fixture();
  apply(skill('ready', 1)); apply(skill('off', 0.5));
  expect(adds.some(a => a.duration === b.motion.readyDipMs && !('scaleX' in a))).toBe(true);
});
it('MOT-4-R11 the first paint, active and unchanged states do not animate; reduced motion pops nothing', () => {
  const a = fixture();
  a.apply(skill('ready', 1)); expect(a.adds.length).toBe(0);                 // first paint
  a.apply(skill('active', 1)); expect(a.adds.some(x => x.scaleX === b.motion.releaseOvershoot)).toBe(false);   // ready -> active: no pop
  a.apply(skill('active', 1));
  const r = fixture(true);
  r.apply(skill('off', 0.5)); r.apply(skill('ready', 1)); r.apply(skill('off', 0.2));
  expect(r.adds.length).toBe(0);
});
it('MOT-4-R11 HUD-SKILL-R2 each energy half eases over barEaseMs (spend: barSpendMs)', () => {
  const { apply, adds } = fixture();
  apply(skill('off', 0.2)); apply(skill('off', 0.6));
  expect(adds.some(a => a.duration === b.motion.barEaseMs)).toBe(true);
  apply(skill('off', 0.1));
  expect(adds.some(a => a.duration === b.motion.barSpendMs)).toBe(true);
});
it('HUD-SKILL-R2 an unchanged per-frame apply redraws nothing and sets no text', () => {
  const { apply, h } = fixture();
  apply(skill('off', 0.5));
  const spies = h.objects.flatMap(o => [vi.spyOn(o, 'clear'), vi.spyOn(o, 'setText'), vi.spyOn(o, 'setColor')]);
  apply(skill('off', 0.5)); apply(skill('off', 0.5));
  for (const s of spies) expect(s).not.toHaveBeenCalled();
});
it('HUD-TOP-R11 the active countdown strokes a perimeter path and the timer chip replaces the cost', () => {
  const { row, h } = fixture();
  row.apply(skillRowView(LEVEL, 10, [{ ...skill('active', 0.25), ring: 0.5, leftMs: 2100 }, null], b));
  expect(h.find('skill-0-timer').text).toBe('3s'); expect(h.find('skill-0-timer').visible).toBe(true);
  expect(h.find('skill-0-cost').visible).toBe(false);
  expect(h.find('skill-0-ring').commands.some(c => c[0] === 'lineStyle')).toBe(true);
});
it('HUD-SKILL-R3 the cost chip stays inside the row and both short and ready cost pills keep >= 4.5:1 contrast', () => {
  const { apply, h } = fixture();
  const half = d3(D3_RUN.skillRow.tile) / 2;
  for (const state of ['off', 'ready'] as const) {
    apply(skill(state, state === 'off' ? 0.5 : 1));
    const box = h.find('skill-0-chip').commands.find(c => c[0] === 'strokeRoundedRect')!;
    const [, , py, , ph] = box as [string, number, number, number, number];
    expect(py).toBeGreaterThanOrEqual(-half);
    expect(py + ph).toBeLessThanOrEqual(half + 1e-6);
    expect(h.find('skill-0-cost').y).toBeCloseTo(py + ph / 2);
  }
  expect(d3HudLayout(700, false).skillRow.h).toBe(D3_RUN.skillRow.tile);
  const S = TOKENS.d4run.skill;
  expect(contrastRatio(toInt(S.costOffText), toInt(S.costOffBg))).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(toInt(S.costReadyText), toInt(S.costReadyBg))).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(toInt(S.timerGold), toInt(S.timerBg))).toBeGreaterThanOrEqual(4.5);
});
it('HUD-SKILL-R2 Direction A conduit draws visible tick segments even at 0 energy with locked sockets', () => {
  const { row, h } = fixture();
  row.apply(skillRowView(2, 0, [null, null], b));
  const fillRects = h.find('energy-bar').commands.filter(c => c[0] === 'fillRect');
  expect(fillRects.length).toBeGreaterThan(4);
});
