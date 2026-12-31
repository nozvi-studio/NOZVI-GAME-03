// MEC-007 which skills and slots a level opens. Knows the balance table only, not what a skill does.
import type { Balance } from './balance';
import type { SimState, SkillId, StepCtx } from './types';

// MEC-007 section 3 derives unlocks from balance and the saved best level.
export function unlockedSkills(b: Balance, bestLevel: number): SkillId[] {
  return b.loadout.order.filter(id => b.skills[id].unlockLevel <= bestLevel);
}

// MEC-007 section 3 opens the second loadout slot at its configured level.
export function slotCount(b: Balance, bestLevel: number): 1 | 2 {
  return bestLevel < b.loadout.secondSlotLevel ? 1 : 2;
}

// MEC-007 section 7 supplies plain data to meta without a core dependency.
export function unlockTable(b: Balance): { order: readonly SkillId[]; unlockLevel: Record<SkillId, number>; secondSlotLevel: number } {
  return { order: [...b.loadout.order], unlockLevel: {
    slowmo: b.skills.slowmo.unlockLevel, tailSnip: b.skills.tailSnip.unlockLevel,
    shield: b.skills.shield.unlockLevel, mangoRain: b.skills.mangoRain.unlockLevel,
  }, secondSlotLevel: b.loadout.secondSlotLevel };
}

// MEC-007-R12 bestLevel stays the saved options value throughout the run.
export function applyMidRunUnlocks(s: SimState, b: Balance, ctx: StepCtx): void {
  if (s.skillsOff || s.level <= s.bestLevel) return;
  if (s.level === b.loadout.secondSlotLevel) ctx.emit({ type: 'slotUnlocked', slot: 1 });
  for (const id of b.loadout.order) {
    if (b.skills[id].unlockLevel !== s.level) continue;
    const index = s.loadout.findIndex((skill, i) => skill === null && i < slotCount(b, s.level));
    const slot = index < 0 ? null : index as 0 | 1;
    if (slot !== null) s.loadout[slot] = id;
    ctx.emit({ type: 'skillUnlocked', skill: id, slot });
  }
}
