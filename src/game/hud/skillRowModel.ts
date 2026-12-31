import type { Balance } from '../../core';
import type { SkillView } from './hudModel';

export type SlotCell = { kind: 'skill'; view: SkillView } | { kind: 'locked'; unlockLevel: number | null };
export interface SkillRowView { visible: boolean; energy: number; cells: readonly [SlotCell, SlotCell]; halves: readonly [number | null, number | null]; single: 0 | 1 | null }
const half = (energy: number, k: SkillView | null): number | null => (k ? (k.cost > 0 ? Math.min(1, Math.max(0, energy / k.cost)) : 1) : null);

// HUD-SKILL-R1..R6 everything the skill row shows, as plain data.
export function skillRowView(level: number, energy: number, skills: readonly [SkillView | null, SkillView | null], b: Balance, skillsOff = false): SkillRowView {
  const firstUnlock = b.skills[b.loadout.order[0]!].unlockLevel;
  const unlockAt = [firstUnlock, b.loadout.secondSlotLevel] as const;
  const cell = (slot: 0 | 1): SlotCell => {
    const k = skills[slot];
    if (k) return { kind: 'skill', view: k };
    return { kind: 'locked', unlockLevel: level < unlockAt[slot] ? unlockAt[slot] : null };
  };
  const has = [skills[0] !== null, skills[1] !== null] as const;
  return {
    visible: !skillsOff && (level >= b.energy.orbFromLevel || has[0] || has[1]), // ONB-R9
    energy,
    cells: [cell(0), cell(1)],
    halves: [half(energy, skills[0]), half(energy, skills[1])],
    single: has[0] && !has[1] ? 0 : has[1] && !has[0] ? 1 : null,
  };
}
// HUD-SKILL-R4/R5 which slot a double-tap on a screen half fires.
export function doubleTapSlot(side: 0 | 1, row: SkillRowView): 0 | 1 {
  if (row.cells[side].kind === 'skill') return side;
  return row.single ?? side;
}
