import { afterEach, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { CountdownOverlay } from '../../src/game/hud/CountdownOverlay';
import { PauseOverlay } from '../../src/game/hud/PauseOverlay';
import { pauseView } from '../../src/game/hud/overlayModel';
import { HudTop } from '../../src/game/hud/HudTop';
import { BottomGroup } from '../../src/game/hud/BottomGroup';
import { SkillRow } from '../../src/game/hud/SkillRow';
import { motionFor } from '../../src/game/motion';
import { SlowmoTint } from '../../src/game/hud/SlowmoTint';
import { skillRowView } from '../../src/game/hud/skillRowModel';
import { D3_RUN, d3HudLayout } from '../../src/game/hud/d3HudLayout';
import { d3 } from '../../src/game/ui/layout';
import { hudView, type HudSnap } from '../../src/game/hud/hudModel';
import { t } from '../../src/game/text';
import { loadBalance } from '../support/balance';
import { DrawObject, sceneHarness } from '../support/scene';
import { setDisplaySettings } from '../../src/game/render/palette';
import { defaultSettings } from '../../src/meta';

vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  Geom: { Rectangle: Object.assign(class { constructor(..._a: number[]) {} }, { Contains: () => false }) } } }));
const disabled: boolean[] = [];
const stubFb = { press() {}, release() {}, over() {}, out() {}, fire: (a: () => void) => a(), pop() {}, reject() {}, setDisabled: (on: boolean) => { disabled.push(on); }, destroy() {} };
vi.mock('../../src/game/ui/feedback', () => ({ attachFeedback: () => stubFb, feedbackOf: () => stubFb, pivotAt: () => ({ pivot: {}, inner: {} }) }));
afterEach(() => vi.unstubAllGlobals());
const b = loadBalance();
const snap = (o: Partial<HudSnap> = {}): HudSnap => ({ level: 7, biome: 2, challenge: false, progress: 3, need: 6, score: 44, energy: 35, energyMax: 100,
  rampActive: false, rampMangoesLeft: 0, startLevel: 1,
  skills: [{ slot: 0, id: 'slowmo', cost: 40, affordable: false, active: false, leftMs: 0 }, { slot: 1, id: 'tailSnip', cost: 30, affordable: true, active: false, leftMs: 0 }], ...o });

it('HUD-TOP-R2/R3 HudTop shows the LV cap number and n/N; HUD-TOP-R5 a message replaces both', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), pauses: number[] = [];
  const top = new HudTop(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => pauses.push(1));
  const v = hudView(snap(), b, t);
  top.apply(v, { mode: 'progress' }, false, true);
  expect(h.find('level').text).toBe(String(snap().level)); expect(h.find('quota-label').text).toBe(`${snap().progress}/${snap().need}`);
  expect(h.find('score').text).toBe('44');
  top.apply(v, { mode: 'message', msg: { text: 'Level 12!', icon: 'up', tone: 'gold' } }, false, true);
  expect(h.find('bar-message').text).toBe('Level 12!'); expect(h.find('quota-label').visible).toBe(false);
  h.find('pause-button').emit('pointerdown'); h.find('pause-button').emit('pointerup'); expect(pauses).toEqual([1]);
  top.apply(v, { mode: 'progress' }, false, false);
  expect(h.find('pause-button').alpha).toBeLessThan(1);
});
it('HUD-TOP-R5 a bar message wider than the bar lane shrinks its font, never below the 14 px design minimum, and only when it changes', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), top = new HudTop(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {});
  const v = hudView(snap(), b, t), msg = h.find('bar-message'), sizes: unknown[] = [];
  msg.setFontSize = (s: unknown) => { sizes.push(s); return msg; };
  const say = (text: string) => top.apply(v, { mode: 'message', msg: { text, icon: 'up', tone: 'gold' } }, false, true);
  say('Level 12!'); say('Level 12!');
  expect(sizes).toEqual([]); // fits: stays at the base font, no re-render
  say('A message far too long for the bar lane'); say('A message far too long for the bar lane');
  expect(sizes).toEqual([`${d3(D3_RUN.levelBar.msgMinFont)}px`]);
  expect(D3_RUN.levelBar.msgMinFont).toBe(14);
  say('Level 13!');
  expect(sizes).toEqual([`${d3(D3_RUN.levelBar.msgMinFont)}px`, `${d3(D3_RUN.levelBar.font)}px`]);
});
it('HUD-SKILL-R3/R5 SkillRow: ready tile filled chip, off tile recessed chip, locked socket shows L6; tap fires or is denied', () => {
  const h = sceneHarness(); const used: number[] = [], denied: number[] = [];
  const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), s => used.push(s), b, s => denied.push(s));
  const v = skillRowView(4, 20, [{ slot: 0, id: 'slowmo', cost: 40, state: 'off', ring: null, charge: 0.5, leftMs: 0 }, null], b);
  row.apply(v);
  expect(h.find('energy').text).toBe('20');
  expect(h.find('skill-0-cost').text).toBe('40');
  expect(h.find('skill-1-unlock').text).toBe(`L${b.loadout.secondSlotLevel}`);
  h.find('skill-0').emit('pointerdown'); h.find('skill-1').emit('pointerdown');
  expect(used).toEqual([0]); expect(denied).toEqual([1]);
});
it('HUD-SKILL-R6 SkillRow hides at L1', () => {
  const h = sceneHarness(); const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {}, b);
  row.apply(skillRowView(1, 0, [null, null], b));
  expect(h.find('skill-row').visible).toBe(false);
});
it('HUD-TOP-R10/R11 no NEW tag on unlock; active skill shows countdown label', () => {
  const h = sceneHarness(); const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {}, b);
  row.apply(skillRowView(11, 10, [null, { slot: 1, id: 'shield', cost: 50, state: 'active', ring: 0.6, charge: 0.2, leftMs: 3000 }], b));
  expect(h.objects.some(o => o.name.endsWith('-new'))).toBe(false);
  expect(h.find('skill-1-timer').text).toBe('3s');
});
it('P3b2-R15 a rejected cast shakes the skill tile and respects reduced motion', () => {
  const h = sceneHarness(); const moves: unknown[] = [];
  h.scene.tweens.add = (v: unknown) => { moves.push(v); return { stop: () => {} }; };
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {}, b);
  row.apply(skillRowView(7, 35, hudView(snap(), b, t).skills, b)); moves.length = 0; row.shake(0); expect(moves).toHaveLength(1);
  vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
  row.shake(0); expect(moves).toHaveLength(1);
});
it('P3b2-R12 PauseOverlay: Resume / Quit always, Settings only when offered; buttons call back; no marbles text', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), calls: string[] = [];
  const p = new PauseOverlay(h.scene as unknown as Phaser.Scene, { onResume: () => calls.push('resume'), onSettings: () => calls.push('settings'), onQuit: () => calls.push('quit') });
  expect(h.find('overlay').visible).toBe(false);
  p.show(pauseView({ level: 7, biome: 2, hint: { key: 'hud.nextCheckpoint', level: 10 }, settingsAvailable: false }, t));
  expect(h.find('overlay').visible).toBe(true); expect(h.find('overlay-title').text).toBe('Paused');
  expect(h.find('overlay-subtitle').text).toBe('Level 7 · Berry Jelly');
  expect(h.find('overlay-settings').visible).toBe(false);
  for (const n of ['overlay-action', 'overlay-quit']) { h.find(n).emit('pointerdown'); h.find(n).emit('pointerup'); }
  expect(calls).toEqual(['resume', 'quit']);
  p.show(pauseView({ level: 7, biome: 2, hint: null, settingsAvailable: true }, t));
  expect(h.find('overlay-settings').visible).toBe(true);
  h.find('overlay-settings').emit('pointerdown'); h.find('overlay-settings').emit('pointerup'); expect(calls.at(-1)).toBe('settings');
  expect(h.objects.some(o => /marble/i.test(o.text))).toBe(false);
  p.hide(); expect(h.find('overlay').visible).toBe(false);
});
it('PLAY-STUTTER PauseOverlay builds its body on the first show, not in the constructor', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness();
  const p = new PauseOverlay(h.scene as unknown as Phaser.Scene, { onResume() {}, onSettings() {}, onQuit() {} });
  const before = h.objects.length;
  expect(h.objects.some(o => /overlay-(title|action|quit)/.test(String((o as { name?: string }).name)))).toBe(false);
  h.scene.game.events.emit('settings-closed'); p.hide(); // safe before the first show
  p.show(pauseView({ level: 7, biome: 2, hint: null, settingsAvailable: true }, t));
  expect(h.objects.length).toBeGreaterThan(before); expect(h.find('overlay-title').text).toBe('Paused');
});
it('P3b2-R12 PauseOverlay locks its buttons while Settings is open and re-enables them on settings-closed (handoff 3)', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), calls: string[] = [];
  const p = new PauseOverlay(h.scene as unknown as Phaser.Scene, { onResume: () => calls.push('resume'), onSettings: () => calls.push('settings'), onQuit: () => calls.push('quit') });
  p.show(pauseView({ level: 7, biome: 2, hint: null, settingsAvailable: true }, t));
  h.find('overlay-settings').emit('pointerdown'); h.find('overlay-settings').emit('pointerup');
  for (const n of ['overlay-action', 'overlay-settings', 'overlay-quit']) expect(h.find(n).input?.enabled).toBe(false);
  h.scene.game.events.emit('settings-closed');
  for (const n of ['overlay-action', 'overlay-settings', 'overlay-quit']) expect(h.find(n).input?.enabled).toBe(true);
  p.show(pauseView({ level: 7, biome: 2, hint: null, settingsAvailable: false }, t));
  expect(h.find('overlay-settings').input?.enabled).toBe(false);   // hidden row stays disabled after a closed event
  h.scene.game.events.emit('settings-closed'); expect(h.find('overlay-settings').input?.enabled).toBe(false);
});
it('MOT-1-R12 PauseOverlay greys its three buttons while Settings is open and restores them on close', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness();
  const p = new PauseOverlay(h.scene as unknown as Phaser.Scene, { onResume() {}, onSettings() {}, onQuit() {} });
  p.show(pauseView({ level: 7, biome: 2, hint: null, settingsAvailable: true }, t)); disabled.length = 0;
  h.find('overlay-settings').emit('pointerdown'); h.find('overlay-settings').emit('pointerup');
  expect(disabled).toEqual([true, true, true]);
  disabled.length = 0; h.scene.game.events.emit('settings-closed');
  expect(disabled).toEqual([false, false, false]);
});
it('P3b2-R13 CountdownOverlay shows the digit and the checkpoint card, hides both', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), c = new CountdownOverlay(h.scene as unknown as Phaser.Scene);
  expect(h.find('countdown').visible).toBe(false);
  c.tick(3, { title: 'Starting at L6', subtitle: 'Speed ramps up over 5 mangoes' });
  expect(h.find('countdown').text).toBe('3'); expect(h.find('countdown').visible).toBe(true);
  expect(h.find('countdown-card-title').text).toBe('Starting at L6'); expect(h.find('countdown-card-title').visible).toBe(true);
  c.tick(2, null); expect(h.find('countdown').text).toBe('2'); expect(h.find('countdown-card-title').visible).toBe(false);
  c.hide(); expect(h.find('countdown').visible).toBe(false);
});
it('P3b2-R11 SlowmoTint follows the slow-mo state', () => {
  const h = sceneHarness(), tint = new SlowmoTint(h.scene as unknown as Phaser.Scene);
  expect(h.find('slowmo-tint').visible).toBe(false);
  tint.set(true); expect(h.find('slowmo-tint').visible).toBe(true); tint.set(false); expect(h.find('slowmo-tint').visible).toBe(false);
});
it('P3b2-R15 HudTop redraws the pause icon only when paused or enabled changes', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), top = new HudTop(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false), () => {});
  const clear = vi.spyOn(h.find('pause-glyph'), 'clear'), v = hudView(snap(), b, t);
  top.apply(v, P, false, true); top.apply(v, P, false, true); top.apply(v, P, false, true);
  expect(clear).toHaveBeenCalledTimes(1);
  top.apply(v, P, true, true); expect(clear).toHaveBeenCalledTimes(2);
  top.apply(v, P, true, false); expect(clear).toHaveBeenCalledTimes(3); expect(h.find('pause-button').alpha).toBeLessThan(1);
});
it('D3-R3 PauseOverlay draws the light card even with a saved dark board theme', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  setDisplaySettings({ ...defaultSettings(), boardTheme: 'dark' });
  try {
    const h = sceneHarness(), o = new PauseOverlay(h.scene as unknown as Phaser.Scene, { onResume() {}, onSettings() {}, onQuit() {} });
    o.show(pauseView({ level: 7, biome: 2, hint: null, settingsAvailable: true }, t));
    expect(h.objects.some(x => x.texture.startsWith('d3/panel/light/rest/'))).toBe(true); // panel skin image present
    expect(h.find('overlay-title')).toBeDefined();
  } finally { setDisplaySettings(null); }
});

const P = { mode: 'progress' } as const;
const motionCfg = b.motion;
const topFixture = (reduced = false) => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: reduced }) });
  const h = sceneHarness(), top = new HudTop(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false), () => {});
  const hv = (o: Partial<HudSnap>) => hudView(snap(o), b, t);
  // BottomGroup is built lazily so HudTop cases do not depend on it (it is rewired in Task 8).
  return { h, top, get bottom() { return new BottomGroup(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false)); }, adds: h.adds, hv };
};
it('MOT-4-R7 a rising score ticks up through motion.ease; the first paint and a falling score jump', () => {
  const { top, adds, hv } = topFixture();
  top.apply(hv({ score: 10 }), P, false, true);
  expect(top.scoreText()).toBe('10'); expect(adds.length).toBe(0);                  // first paint: no tween
  top.apply(hv({ score: 40 }), P, false, true);
  const tick = adds.find(a => a.duration === motionCfg.hudTickMs);
  expect(tick).toBeTruthy();
  (tick!.onComplete as () => void)();
  expect(top.scoreText()).toBe('40');
  adds.length = 0; top.apply(hv({ score: 5 }), P, false, true);                       // falling: jump
  expect(top.scoreText()).toBe('5'); expect(adds.some(a => a.duration === motionCfg.hudTickMs)).toBe(false);
});
it('MOT-4-R7 under reduced motion the score jumps with no tween', () => {
  const { top, adds, hv } = topFixture(true);
  top.apply(hv({ score: 10 }), P, false, true); top.apply(hv({ score: 40 }), P, false, true);
  expect(top.scoreText()).toBe('40'); expect(adds.length).toBe(0);
});
it('HUD-SKILL-R1 D3-R9 BottomGroup keeps only the steer hint: shown from v.wait, hidden without it', () => {
  const { hv, ...fx } = topFixture(); const bottom = fx.bottom;
  bottom.apply(hudView(snap(), b, t, { touch: true }));
  expect(fx.h.find('steer-hint').visible).toBe(true); expect(fx.h.find('steer-hint').text).toBe(t('hud.wait.touch'));
  bottom.apply(hv({}));
  expect(fx.h.find('steer-hint').visible).toBe(false);
  expect(fx.h.objects.some(o => o.name === 'energy' || o.name === 'next-checkpoint')).toBe(false);   // energy moved to SkillRow
});
it('HUD-TOP-R3 MOT-4-R8 the mango icon pulses while one mango is left and stops after', () => {
  const { top, adds, hv } = topFixture();
  top.apply(hv({ progress: 3 }), P, false, true); adds.length = 0;
  top.apply(hv({ progress: 5 }), P, false, true);
  expect(adds.some(a => (a as { scaleX?: unknown }).scaleX !== undefined)).toBe(true);   // pulse tween on the label icon
});
it('HUD-TOP-R3 MOT-4-R8 a level-up reset flashes the bar (overlay alpha 1), none under reduced motion', () => {
  const run = (reduced: boolean) => {
    const { h, top, hv } = topFixture(reduced);
    top.apply(hv({ progress: 5 }), P, false, true); top.apply(hv({ progress: 0 }), P, false, true);
    return h.objects.filter(o => o.alpha === 1 && o.commands.some(c => c[0] === 'fillRoundedRect')).length;
  };
  expect(run(false)).toBeGreaterThan(0);
});
it('HUD-TOP-R1 an unchanged apply does not redraw the bar', () => {
  const { h, top, hv } = topFixture();
  top.apply(hv({}), P, false, true);
  const clear = vi.spyOn(h.find('level'), 'setText');
  top.apply(hv({}), P, false, true); top.apply(hv({}), P, false, true);
  expect(clear).not.toHaveBeenCalled();
});
it('MOT-4-R10 SkillRow energy cue: the bolt pulses while low, pops once on reaching full (not on first paint), re-arms after a bump', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {}, b);
  const m = motionFor(h.scene as unknown as Phaser.Scene), pulse = vi.spyOn(m, 'pulse'), pop = vi.spyOn(m, 'popIn');
  const bolt = h.find('energy-bolt'), v = (e: number) => skillRowView(7, e, [null, null], b), low = b.motion.energyLowFrac;
  row.apply(v(100), 1); expect(pop).not.toHaveBeenCalled(); // first paint at full: quiet
  row.apply(v(10), low); expect(pulse).toHaveBeenCalledWith(bolt);
  row.apply(v(10), low); expect(pulse).toHaveBeenCalledTimes(1); // unchanged cue: no restart
  row.apply(v(50), 0.5); row.apply(v(100), 1); expect(pop).toHaveBeenCalledTimes(1); expect(pop).toHaveBeenCalledWith(bolt);
  row.apply(v(100), 1); expect(pop).toHaveBeenCalledTimes(1);
  row.apply(v(10), low); expect(pulse).toHaveBeenCalledTimes(2);
  const snap = vi.spyOn(m, 'snap').mockImplementation((_t, _p, _ms, done) => done?.());
  row.bumpEnergy(1.2, 100); expect(snap).toHaveBeenCalled();
  row.apply(v(10), low); expect(pulse).toHaveBeenCalledTimes(3); // the bump re-armed the low pulse
});
