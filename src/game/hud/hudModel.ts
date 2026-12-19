import type { Balance, SimSnapshot, SkillId } from '../../core';
import { biomeName } from '../hudText';
import { t } from '../i18n';

export type T = (k: string, v?: Record<string, string | number>) => string;
export type HudSnap = Pick<SimSnapshot, 'level' | 'biome' | 'challenge' | 'progress' | 'need' | 'score' | 'energy' | 'energyMax' | 'skills' | 'rampActive' | 'rampMangoesLeft' | 'startLevel'>;
export type SkillState = 'off' | 'ready' | 'active';
export interface SkillView { slot: 0 | 1; id: SkillId; cost: number; state: SkillState; ring: number | null; charge: number; leftMs: number }
export interface HudView {
  level: number; challenge: boolean; maxed: boolean; biomeName: string; quota: { done: string; total: string };
  score: string; scoreValue: number; energy: { text: string; fill: number };
  quotaFill: number; quotaLast: boolean;
  skills: readonly [SkillView | null, SkillView | null];
  wait: string | null; // steer prompt while status is 'waiting', else null
}
const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));
/** Total ms of a timed skill (ring denominator); Tail Snip is instant (its wall is shown by the pill), so no ring. */
const timedMs = (id: SkillId, b: Balance): number | null =>
  id === 'slowmo' ? b.skills.slowmo.durationMs : id === 'shield' ? b.skills.shield.durationMs : id === 'mangoRain' ? b.skills.mangoRain.durationMs : null;

// I18N-R2 HUD-TOP-R4 fixed-width score: numeric digits stay unchanged; the suffix comes from the catalogue.
export function scoreLabel(n: number): string {
  if (n < 10000) return String(n);
  const k = Math.floor(n / 100) / 10;
  return t('hud.scoreThousands', { n: Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1) });
}

/** HUD-TOP-R2/R3/R12: everything the top HUD shows, as plain data; `wait` carries the steer prompt while status is 'waiting'. */
export function hudView(s: HudSnap, b: Balance, t: T, wait: { touch: boolean } | null = null): HudView {
  const skill = (slot: 0 | 1): SkillView | null => {
    const k = s.skills[slot];
    if (!k || k.id === null) return null;
    const total = timedMs(k.id, b);
    return { slot, id: k.id, cost: k.cost, state: k.active ? 'active' : k.affordable ? 'ready' : 'off',
      charge: k.cost > 0 ? clamp01(s.energy / k.cost) : 1, // UIFIX-R12 energy gauge fill (0..1)
      ring: k.active && total !== null ? clamp01(k.leftMs / total) : null,
      leftMs: k.active ? k.leftMs : 0 }; // HUD-TOP-R11 countdown seconds
  };
  const max = s.level >= b.level.maxLevel;
  return {
    level: s.level, challenge: s.challenge, maxed: max, biomeName: biomeName(s.biome, t),
    quota: max ? { done: t('hud.quotaMax'), total: '' } : { done: String(s.progress), total: `/${s.need}` },
    score: scoreLabel(s.score), scoreValue: s.score, energy: { text: String(s.energy), fill: clamp01(s.energy / s.energyMax) },
    quotaFill: max ? 1 : clamp01(s.progress / s.need), quotaLast: !max && s.need - s.progress === 1,
    skills: [skill(0), skill(1)],
    wait: wait ? t(wait.touch ? 'hud.wait.touch' : 'hud.wait.keys') : null,
  };
}
