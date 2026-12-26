import { expect, it } from 'vitest';
import { countdownCard, pauseView } from '../../src/game/hud/overlayModel';
import { t } from '../../src/game/text';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const ctx = { level: 7, biome: 2, hint: { key: 'hud.nextCheckpoint', level: 10 } };

it('P3b2-R12 PauseD2: Resume / Settings / Quit run, level + biome subtitle, checkpoint chip, no marbles line (P4)', () => {
  const v = pauseView(ctx, t);
  expect(v).toEqual({ title: 'Paused', subtitle: 'Level 7 · Berry Jelly', chip: 'Next checkpoint at L10',
    buttons: [{ id: 'resume', label: 'Resume', tone: 'green' }, { id: 'settings', label: 'Settings', tone: 'cream' }, { id: 'quit', label: 'Quit run', tone: 'danger' }] });
  expect(JSON.stringify(v)).not.toMatch(/marble/i);
});
it('P3b2-R12 no checkpoint chip without a hint', () => {
  const v = pauseView({ ...ctx, hint: null }, t);
  expect(v.chip).toBeNull();
});
it('P3b2-R13 CountdownD2 checkpoint card only on a fresh start from a checkpoint with the ramp active', () => {
  expect(countdownCard({ rampActive: true, startLevel: 6 }, true, b, t)).toEqual({ title: 'Starting at L6', subtitle: 'Speed ramps up over 5 mangoes' });
  expect(countdownCard({ rampActive: true, startLevel: 6 }, false, b, t)).toBeNull();   // resume countdown
  expect(countdownCard({ rampActive: true, startLevel: 1 }, true, b, t)).toBeNull();    // L1 start
  expect(countdownCard({ rampActive: false, startLevel: 6 }, true, b, t)).toBeNull();
});
it('UIFIX-R14 Quit run is the only pause button with the danger tone', () => {
  const v = pauseView({ level: 5, biome: 1, hint: null }, t);
  expect(v.buttons.map(b => [b.id, b.tone])).toEqual([['resume', 'green'], ['settings', 'cream'], ['quit', 'danger']]);
});
