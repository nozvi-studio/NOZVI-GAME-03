import { expect, it } from 'vitest';
import { doubleTapSlot, newTagsAt, newTagsOnCast, newTagsOnUnlock, NO_NEW_TAGS, skillRowView } from '../../src/game/hud/skillRowModel';
import type { SkillView } from '../../src/game/hud/hudModel';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const sk = (slot: 0 | 1, id: SkillView['id'], cost: number, state: SkillView['state'] = 'off'): SkillView => ({ slot, id, cost, state, ring: null, charge: 0, leftMs: 0 });   // leftMs added in Task 6
const none = new Set<0 | 1>();

it('HUD-SKILL-R2 each half = min(1, energy / cost of that side), display-only cap', () => {
  const v = skillRowView(11, 30, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30, 'ready')], none, b);
  expect(v.halves).toEqual([0.75, 1]);
  expect(skillRowView(11, 100, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30)], none, b).halves).toEqual([1, 1]);
  expect(v.energy).toBe(30);
});
it('HUD-SKILL-R5 one skill: the other cell is a locked socket with its unlock level, its half is null, single = that slot', () => {
  const v = skillRowView(4, 20, [sk(0, 'slowmo', 40), null], none, b);
  expect(v.cells[1]).toEqual({ kind: 'locked', unlockLevel: b.loadout.secondSlotLevel });
  expect(v.halves).toEqual([0.5, null]);
  expect(v.single).toBe(0);
});
it('HUD-SKILL-R6 L1 hides the row; from orbFromLevel the row shows two locked sockets', () => {
  expect(skillRowView(1, 0, [null, null], none, b).visible).toBe(false);
  const v = skillRowView(b.energy.orbFromLevel, 15, [null, null], none, b);
  expect(v.visible).toBe(true);
  expect(v.cells).toEqual([{ kind: 'locked', unlockLevel: b.skills[b.loadout.order[0]!].unlockLevel }, { kind: 'locked', unlockLevel: b.loadout.secondSlotLevel }]);
});
it('HUD-SKILL-R5 an empty slot already past its unlock level shows no level label', () => {
  expect(skillRowView(12, 0, [sk(0, 'slowmo', 40), null], none, b).cells[1]).toEqual({ kind: 'locked', unlockLevel: null });
});
it('HUD-SKILL-R4/R5 double-tap side -> slot: own skill, else the single skill, else the side (denied later)', () => {
  const two = skillRowView(11, 0, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30)], none, b);
  expect(doubleTapSlot(0, two)).toBe(0); expect(doubleTapSlot(1, two)).toBe(1);
  const one = skillRowView(4, 0, [sk(0, 'slowmo', 40), null], none, b);
  expect(doubleTapSlot(1, one)).toBe(0);
  const zero = skillRowView(2, 0, [null, null], none, b);
  expect(doubleTapSlot(1, zero)).toBe(1);
});
it('HUD-TOP-R10 NEW tag: shown from unlock through the next level, cleared by the first cast', () => {
  let s = newTagsOnUnlock(NO_NEW_TAGS, 1, 6);
  expect([...newTagsAt(s, 6)]).toEqual([1]); expect([...newTagsAt(s, 7)]).toEqual([1]); expect([...newTagsAt(s, 8)]).toEqual([]);
  s = newTagsOnCast(s, 1); expect([...newTagsAt(s, 6)]).toEqual([]);
  const v = skillRowView(6, 0, [sk(0, 'slowmo', 40), sk(1, 'tailSnip', 30)], new Set([1 as const]), b);
  expect(v.cells[1]).toMatchObject({ kind: 'skill', isNew: true });
});
