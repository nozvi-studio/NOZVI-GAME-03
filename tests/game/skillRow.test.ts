import { afterEach, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { SkillRow } from '../../src/game/hud/SkillRow';
import { d3HudLayout } from '../../src/game/hud/d3HudLayout';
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

it('MOT-4-R11 HUD-SKILL-R3 off -> ready pops the tile once (scale to releaseOvershoot over tapUpMs)', () => {
  const { adds, apply } = fixture();
  apply(skill('off', 0.5));
  apply(skill('ready', 1)); apply(skill('ready', 1));
  expect(adds.filter(a => a.scaleX === b.motion.releaseOvershoot)).toHaveLength(1);
});
it('MOT-4-R11 ready -> off dips alpha for readyDipMs with no scale change', () => {
  const { adds, apply } = fixture();
  apply(skill('ready', 1)); apply(skill('off', 0.5));
  expect(adds.some(a => a.duration === b.motion.readyDipMs && !('scaleX' in a))).toBe(true);
});
it('MOT-4-R11 the first paint, active and unchanged states do not animate; reduced motion pops nothing', () => {
  const a = fixture();
  a.apply(skill('ready', 1)); expect(a.adds.filter(x => x.repeat !== -1)).toEqual([]);   // first paint: only the breathing loop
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
