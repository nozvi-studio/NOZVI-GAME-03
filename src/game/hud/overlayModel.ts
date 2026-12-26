import type { Balance } from '../../core';
import type { T } from './hudModel';

export type PauseButtonId = 'resume' | 'settings' | 'quit';
export interface PauseView { title: string; subtitle: string; chip: string | null; buttons: { id: PauseButtonId; label: string; tone: 'green' | 'cream' | 'danger' }[] }

/** P3b2-R12 PauseD2 content. The marbles line is P4. */
export function pauseView(c: { level: number; biome: number; hint: { key: string; level: number } | null; }, t: T): PauseView {
  const buttons: PauseView['buttons'] = [{ id: 'resume', label: t('resume'), tone: 'green' }, { id: 'settings', label: t('pause.settings'), tone: 'cream' },
    { id: 'quit', label: t('pause.quit'), tone: 'danger' }]; // UIFIX-R14 POL-04
  return { title: t('paused'), subtitle: t('pause.subtitle', { n: c.level, biome: t(`banner.biome.${c.biome}`) }),
    chip: c.hint ? t(c.hint.key, { level: c.hint.level }) : null, buttons };
}

/** P3b2-R13 CountdownD2 checkpoint card: fresh run start from a checkpoint while the speed ramp is active (MEC-008-R8). */
export function countdownCard(s: { rampActive: boolean; startLevel: number }, fresh: boolean, b: Balance, t: T): { title: string; subtitle: string } | null {
  if (!fresh || !s.rampActive || s.startLevel <= 1) return null;
  return { title: t('countdown.checkpoint', { level: s.startLevel }), subtitle: t('countdown.ramp', { n: b.checkpoints.rampMangoes }) };
}
