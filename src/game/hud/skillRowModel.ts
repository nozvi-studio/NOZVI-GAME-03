import type { Balance } from '../../core';
import type { SkillView } from './hudModel';

export type SlotCell = { kind: 'skill'; view: SkillView; isNew: boolean } | { kind: 'locked'; unlockLevel: number | null };
export interface SkillRowView { visible: boolean; energy: number; cells: readonly [SlotCell, SlotCell]; halves: readonly [number | null, number | null]; single: 0 | 1 | null }
const half = (energy: number, k: SkillView | null): number | null => (k ? (k.cost > 0 ? Math.min(1, Math.max(0, energy / k.cost)) : 1) : null);

// HUD-SKILL-R1..R6 everything the skill row shows, as plain data.
export function skillRowView(level: number, energy: number, skills: readonly [SkillView | null, SkillView | null], newSlots: ReadonlySet<0 | 1>, b: Balance): SkillRowView {
  const firstUnlock = b.skills[b.loadout.order[0]!].unlockLevel;
  const unlockAt = [firstUnlock, b.loadout.secondSlotLevel] as const;
  const cell = (slot: 0 | 1): SlotCell => {
    const k = skills[slot];
    if (k) return { kind: 'skill', view: k, isNew: newSlots.has(slot) };
    return { kind: 'locked', unlockLevel: level < unlockAt[slot] ? unlockAt[slot] : null };
  };
  const has = [skills[0] !== null, skills[1] !== null] as const;
  return {
    visible: level >= b.energy.orbFromLevel || has[0] || has[1],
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

export interface NewTags { slots: ReadonlyMap<0 | 1, number> }
export const NO_NEW_TAGS: NewTags = { slots: new Map() };
// HUD-TOP-R10 NEW tag lifetime: from the unlock level through the next level, or until the first cast.
export function newTagsOnUnlock(s: NewTags, slot: 0 | 1, level: number): NewTags { const m = new Map(s.slots); m.set(slot, level + 1); return { slots: m }; }
export function newTagsOnCast(s: NewTags, slot: 0 | 1): NewTags { if (!s.slots.has(slot)) return s; const m = new Map(s.slots); m.delete(slot); return { slots: m }; }
export function newTagsAt(s: NewTags, level: number): ReadonlySet<0 | 1> { return new Set([...s.slots].filter(([, until]) => level <= until).map(([slot]) => slot)); }
