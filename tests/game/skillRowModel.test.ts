import { expect, it } from 'vitest';
import { doubleTapSlot, skillRowView } from '../../src/game/hud/skillRowModel';
import type { SkillView } from '../../src/game/hud/hudModel';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const sk = (slot: 0 | 1, id: SkillView['id'], cost: number, state: SkillView['state'] = 'off'): SkillView => ({ slot, id, cost, state, ring: null, charge: 0, leftMs: 0 });

it('HUD-SKILL-R2 each half = min(1, energy / cost of that side), display-only cap', () => {
  const v = skillRowView(11, 30, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30, 'ready')], b);
  expect(v.halves).toEqual([0.75, 1]);
  expect(skillRowView(11, 100, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30)], b).halves).toEqual([1, 1]);
  expect(v.energy).toBe(30);
});
it('HUD-SKILL-R5 one skill: the other cell is a locked socket with its unlock level, its half is null, single = that slot', () => {
  const v = skillRowView(4, 20, [sk(0, 'slowmo', 40), null], b);
  expect(v.cells[1]).toEqual({ kind: 'locked', unlockLevel: b.loadout.secondSlotLevel });
  expect(v.halves).toEqual([0.5, null]);
  expect(v.single).toBe(0);
});
it('HUD-SKILL-R6 L1 hides the row; from orbFromLevel the row shows two locked sockets', () => {
  expect(skillRowView(1, 0, [null, null], b).visible).toBe(false);
  const v = skillRowView(b.energy.orbFromLevel, 15, [null, null], b);
  expect(v.visible).toBe(true);
  expect(v.cells).toEqual([{ kind: 'locked', unlockLevel: null }, { kind: 'locked', unlockLevel: b.loadout.secondSlotLevel }]);
});
it('HUD-SKILL-R5 an empty slot already past its unlock level shows no level label', () => {
  expect(skillRowView(12, 0, [sk(0, 'slowmo', 40), null], b).cells[1]).toEqual({ kind: 'locked', unlockLevel: null });
});
it('HUD-SKILL-R4/R5 double-tap side -> slot: own skill, else the single skill, else the side (denied later)', () => {
  const two = skillRowView(11, 0, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30)], b);
  expect(doubleTapSlot(0, two)).toBe(0); expect(doubleTapSlot(1, two)).toBe(1);
  const one = skillRowView(4, 0, [sk(0, 'slowmo', 40), null], b);
  expect(doubleTapSlot(1, one)).toBe(0);
  const zero = skillRowView(2, 0, [null, null], b);
  expect(doubleTapSlot(1, zero)).toBe(1);
});
it('HUD-TOP-R10 skill unlock cell carries no NEW tag flag', () => {
  const v = skillRowView(6, 0, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30)], b);
  expect(v.cells[1]).toEqual({ kind: 'skill', view: sk(1, 'tailSnip', 30) });
  expect('isNew' in v.cells[1]).toBe(false);
});
it('ONB-R9 a run without skills never shows the row, whatever the level', () => {
  for (const level of [1, b.energy.orbFromLevel, 6, 12]) expect(skillRowView(level, 0, [null, null], b, true).visible).toBe(false);
});
