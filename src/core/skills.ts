import type { Balance } from './balance';
import { slowmoSkill } from './skills/slowmo';
import { tailSnipSkill } from './skills/tailSnip';
import { shieldSkill } from './skills/shield';
import { mangoRainSkill } from './skills/mangoRain';
import type { SimState, SkillId, StepCtx } from './types';

export interface SkillDef {
  id: SkillId;
  active(s: SimState): boolean;
  precondition(s: SimState, b: Balance): boolean;
  apply(s: SimState, b: Balance, ctx: StepCtx): void;
  leftMs(s: SimState): number;
}

// MEC-006 section 4 every skill id has a definition.
export const SKILLS: Record<SkillId, SkillDef> = { slowmo: slowmoSkill, tailSnip: tailSnipSkill, shield: shieldSkill, mangoRain: mangoRainSkill };

// MEC-006-R11..R15 synchronous input: reject in order, spend, then apply.
export function useSkill(s: SimState, b: Balance, ctx: StepCtx, slot: 0 | 1): void {
  if (s.status !== 'playing') return;
  const id = s.loadout[slot];
  const reject = (reason: 'empty' | 'active' | 'energy' | 'noTarget') => ctx.emit({ type: 'skillRejected', slot, skill: id, reason });
  if (id === null) return reject('empty');
  const def = SKILLS[id];
  if (def.active(s)) return reject('active');
  const cost = b.skills[id].cost;
  if (s.energy < cost) return reject('energy');
  if (!def.precondition(s, b)) return reject('noTarget');
  const before = s.energy; s.energy -= cost;
  ctx.emit({ type: 'energyChanged', energy: s.energy, delta: -cost, source: 'skill' });
  ctx.emit({ type: 'skillUsed', slot, skill: id, level: s.level, energyBefore: before, energyAfter: s.energy });
  def.apply(s, b, ctx);
}

// MEC-006-R16 step 7 runs only during playing time; walls tick through their family.
export function skillTimers(s: SimState, _b: Balance, ctx: StepCtx): void {
  if (s.slowmo && --s.slowmo.leftMs <= 0) {
    s.slowmo = null;
    ctx.emit({ type: 'skillEnded', skill: 'slowmo', reason: 'timeout' });
  }
  if (s.shield && --s.shield.leftMs <= 0) {
    s.shield = null;
    ctx.emit({ type: 'skillEnded', skill: 'shield', reason: 'timeout' });
  }
}
