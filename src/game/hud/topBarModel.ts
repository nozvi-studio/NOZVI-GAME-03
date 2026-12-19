import type { SimEvent } from '../../core';

export type BarTone = 'gold' | 'cyan' | 'mint' | 'warn';
export type BarIcon = 'up' | 'star' | 'biome' | 'flag' | 'warn' | 'bolt';
export interface BarMsg { text: string; icon: BarIcon; tone: BarTone }
export type BarStep = { kind: 'fill'; ms: number } | { kind: 'msg'; msg: BarMsg; ms: number; sticky?: true } | { kind: 'drain'; ms: number };
export interface TopBarState { steps: readonly BarStep[]; leftMs: number }
export type BarMode = { mode: 'progress' } | { mode: 'full' } | { mode: 'message'; msg: BarMsg } | { mode: 'drain'; k: number };
export const IDLE_BAR: TopBarState = { steps: [], leftMs: 0 };

// HUD-TOP-R5 queued bar steps, shown one at a time; a running step is never reset.
export function barEnqueue(s: TopBarState, steps: readonly BarStep[], max: number): TopBarState {
  const all = [...s.steps, ...steps].slice(0, max);
  if (all.length === 0) return IDLE_BAR;
  return { steps: all, leftMs: s.steps.length ? s.leftMs : all[0]!.ms };
}
// HUD-TOP-R6 advances by dtMs across as many steps as needed.
export function barTick(s: TopBarState, dtMs: number): TopBarState {
  let steps = s.steps, left = s.leftMs - dtMs;
  while (steps.length && left <= 0) {
    steps = steps.slice(1);
    if (!steps.length) return IDLE_BAR;
    left += steps[0]!.ms;
  }
  return steps.length ? { steps, leftMs: left } : IDLE_BAR;
}
export function barMode(s: TopBarState): BarMode {
  const st = s.steps[0];
  if (!st) return { mode: 'progress' };
  if (st.kind === 'fill') return { mode: 'full' };
  if (st.kind === 'msg') return { mode: 'message', msg: st.msg };
  return { mode: 'drain', k: Math.min(1, Math.max(0, 1 - s.leftMs / st.ms)) };
}
// HUD-TOP-R7 sticky steps are one-shot tips: a cancel keeps them (a running sticky tip keeps its time left).
export const isSticky = (st: BarStep): boolean => st.kind === 'msg' && st.sticky === true;
export function barCancel(s: TopBarState): TopBarState {
  const keep = s.steps.filter(isSticky);
  if (keep.length === 0) return IDLE_BAR;
  return { steps: keep, leftMs: keep[0] === s.steps[0] ? s.leftMs : keep[0]!.ms };
}
// HUD-TOP-R6 a level-up replaces the queue; sticky tips that were waiting play after it.
export function barReplace(s: TopBarState, steps: readonly BarStep[], max: number): TopBarState {
  return barEnqueue(barEnqueue(IDLE_BAR, steps, max), s.steps.filter(isSticky), max);
}
// HUD-TOP-R7 an eat cancels the bar queue, except in the batch whose eat completed the level.
export function eatCancelsBar(events: readonly SimEvent[]): boolean {
  return events.some(e => e.type === 'ate') && !events.some(e => e.type === 'levelUp');
}
