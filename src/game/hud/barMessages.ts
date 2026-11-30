import type { Balance, SimEvent, SkillId } from '../../core';
import { biomeName } from '../hudText';
import type { T } from './hudModel';
import type { BarMsg, BarStep } from './topBarModel';

export const BAR_TEXT_MAX = 20;
type LevelUpEvent = Extract<SimEvent, { type: 'levelUp' }>;
const m = (text: string, icon: BarMsg['icon'], tone: BarMsg['tone']): BarMsg => ({ text, icon, tone });
export const msgStep = (msg: BarMsg, b: Balance): BarStep => ({ kind: 'msg', msg, ms: b.ui.topBar.msgMs });

// HUD-TOP-R6 level-up sequence inside the bar (replaces the banner band queue).
export function levelUpSteps(e: LevelUpEvent, ctx: { shrunkTo: number | null; newCheckpoint: number | null }, b: Balance, t: T): BarStep[] {
  const T0 = b.ui.topBar, out: BarStep[] = [{ kind: 'fill', ms: T0.fillMs }, msgStep(m(t('bar.levelUp', { n: e.level }), 'up', 'gold'), b)];
  if (e.challenge) out.push(msgStep(m(t(`bar.challenge.${e.level}`), 'star', 'gold'), b));
  if (e.biomeChanged) out.push(msgStep(m(biomeName(e.biome, t), 'biome', 'cyan'), b));
  if (ctx.shrunkTo !== null) out.push(msgStep(m(t('bar.shrinks', { n: ctx.shrunkTo }), 'up', 'cyan'), b));
  if (ctx.newCheckpoint !== null) out.push(msgStep(m(t('bar.checkpoint', { level: ctx.newCheckpoint }), 'flag', 'mint'), b));
  if (e.unlocked) out.push(msgStep(m(t(`bar.new.${e.unlocked}`), 'warn', 'warn'), b));
  out.push({ kind: 'drain', ms: T0.drainMs });
  return out;
}
export const incomingMsg = (family: 'fence' | 'maze' | 'terrain', t: T): BarMsg => m(t(`bar.incoming.${family}`), 'warn', 'warn');
export const tipMsg = (key: 'orb' | 'doubleTap' | 'slotNew' | 'stolen' | 'skillNext', t: T): BarMsg => m(t(`bar.tip.${key}`), key === 'stolen' ? 'warn' : 'bolt', key === 'stolen' ? 'warn' : 'cyan');
export const skillNewMsg = (skill: SkillId, t: T): BarMsg => m(t('bar.skillNew', { skill: t(`skill.${skill}.name`) }), 'star', 'cyan');
export const rejectMsg = (reason: 'energy' | 'active' | 'noTarget', cost: number, t: T): BarMsg => m(t(`bar.reject.${reason}`, { cost }), 'bolt', 'warn');
export const terrainMsg = (name: string, t: T): BarMsg => m(t('bar.terrain', { name }), 'biome', 'cyan');
// MEC-003 §8 run-start challenge line, shown after the countdown "go".
export const runStartSteps = (lines: readonly string[], b: Balance): BarStep[] => lines.map(text => msgStep(m(text, 'star', 'gold'), b));
