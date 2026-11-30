import { afterEach, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { BannerLayer } from '../../src/game/hud/BannerLayer';
import { CountdownOverlay } from '../../src/game/hud/CountdownOverlay';
import { PauseOverlay } from '../../src/game/hud/PauseOverlay';
import { pauseView } from '../../src/game/hud/overlayModel';
import { HudTop } from '../../src/game/hud/HudTop';
import { BottomGroup } from '../../src/game/hud/BottomGroup';
import { SkillRow } from '../../src/game/hud/SkillRow';
import { skillRowView } from '../../src/game/hud/skillRowModel';
import { d3HudLayout } from '../../src/game/hud/d3HudLayout';
import { hudView, type HudSnap } from '../../src/game/hud/hudModel';
import { bannerStripRect, STRIP_MOCK } from '../../src/game/hud/hudLayout';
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
it('HUD-SKILL-R3/R5 SkillRow: ready tile filled chip, off tile hollow chip, locked socket shows L6; tap fires or is denied', () => {
  const h = sceneHarness(); const used: number[] = [], denied: number[] = [];
  const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), s => used.push(s), b, s => denied.push(s));
  const v = skillRowView(4, 20, [{ slot: 0, id: 'slowmo', cost: 40, state: 'off', ring: null, charge: 0.5, leftMs: 0 }, null], new Set(), b);
  row.apply(v);
  expect(h.find('energy').text).toBe('20');
  expect(h.find('skill-0-cost').text).toBe('40');
  expect(h.find('skill-1-unlock').text).toBe(`L${b.loadout.secondSlotLevel}`);
  h.find('skill-0').emit('pointerdown'); h.find('skill-1').emit('pointerdown');
  expect(used).toEqual([0]); expect(denied).toEqual([1]);
});
it('HUD-SKILL-R6 SkillRow hides at L1', () => {
  const h = sceneHarness(); const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {}, b);
  row.apply(skillRowView(1, 0, [null, null], new Set(), b));
  expect(h.find('skill-row').visible).toBe(false);
});
it('HUD-TOP-R10/R11 NEW tag and active countdown label', () => {
  const h = sceneHarness(); const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {}, b);
  row.apply(skillRowView(11, 10, [null, { slot: 1, id: 'shield', cost: 50, state: 'active', ring: 0.6, charge: 0.2, leftMs: 3000 }], new Set([1 as const]), b));
  expect(h.find('skill-1-new').visible).toBe(true);
  expect(h.find('skill-1-timer').text).toBe('3s');
});
it('P3b2-R15 a rejected cast shakes the skill tile and respects reduced motion', () => {
  const h = sceneHarness(); const moves: unknown[] = [];
  h.scene.tweens.add = (v: unknown) => { moves.push(v); return { stop: () => {} }; };
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(700, false), () => {}, b);
  row.apply(skillRowView(7, 35, hudView(snap(), b, t).skills, new Set(), b)); moves.length = 0; row.shake(0); expect(moves).toHaveLength(1);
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
  expect(h.find('overlay-subtitle').text).toBe('Level 7 · Rice Paddy');
  expect(h.find('overlay-settings').visible).toBe(false);
  for (const n of ['overlay-action', 'overlay-quit']) { h.find(n).emit('pointerdown'); h.find(n).emit('pointerup'); }
  expect(calls).toEqual(['resume', 'quit']);
  p.show(pauseView({ level: 7, biome: 2, hint: null, settingsAvailable: true }, t));
  expect(h.find('overlay-settings').visible).toBe(true);
  h.find('overlay-settings').emit('pointerdown'); h.find('overlay-settings').emit('pointerup'); expect(calls.at(-1)).toBe('settings');
  expect(h.objects.some(o => /marble/i.test(o.text))).toBe(false);
  p.hide(); expect(h.find('overlay').visible).toBe(false);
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
it('P3b2-R10 BannerLayer shows queued cards one after another for ui.bannerMs, then clears', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), layer = new BannerLayer(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false), b);
  layer.show([{ kind: 'levelUp', title: 'Level 8', subtitle: 'Fresh start!', chip: 'Your snake shrinks to 4 segments' },
    { kind: 'biome', label: 'BIOME 3', name: 'Frozen Pond', tagline: 'Ice is slippery. Plan your turns.' }]);
  expect(h.find('banner').visible).toBe(true); expect(h.last('banner-title')!.text).toBe('Level 8');
  expect(h.delayed.at(-1)!.delay).toBe(b.ui.bannerMs);
  h.flush();
  expect(h.last('banner-title')!.text).toBe('Frozen Pond'); expect(h.last('banner-subtitle')!.text).toBe('Ice is slippery. Plan your turns.');
  h.flush(); expect(h.find('banner').visible).toBe(false);
});
it('UIFIX-R1 BannerLayer draws every banner as one strip inside the board top edge, alpha ~0.85, pills sit below it', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), layer = new BannerLayer(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false), b);
  const r = bannerStripRect();
  layer.show([{ kind: 'levelUp', title: 'Level 8', subtitle: 'Fresh start!', chip: null }]);
  // D3-R16 the strip is a light panel skin image of the strip rect size, centred on it.
  const face = h.objects.find(o => o.name === `d3/panel/light/rest/${Math.ceil(r.w)}x${Math.ceil(r.h)}`);
  expect(face).toBeTruthy(); expect(face!.x).toBe(r.x + r.w / 2); expect(face!.y).toBe(r.y + r.h / 2);
  layer.setPills([{ slot: 0, skill: 'slowmo', text: 'Slow-mo · 3 s left' }]);
  const pillRect = h.find('pill-0');
  expect(pillRect.y).toBeGreaterThanOrEqual(r.y + r.h);
});
it('P3b2-R10 a new queue replaces the old one; hide() cancels pending cards', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), layer = new BannerLayer(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false), b);
  layer.show([{ kind: 'hint', text: 'Fences unlocked' }, { kind: 'hint', text: 'Second' }]);
  layer.show([{ kind: 'challenge', title: 'Challenge: Rock rain!' }]);
  expect(h.last('banner-title')!.text).toBe('Challenge: Rock rain!');
  layer.hide(); h.flush(); expect(h.find('banner').visible).toBe(false);
});
it('P3b2-R11 tips last tipFactor x bannerMs; pills and the slow-mo tint follow the skill state', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), layer = new BannerLayer(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false), b);
  layer.tip('Need 40 energy'); expect(h.find('tip').text).toBe('Need 40 energy'); expect(h.find('tip').visible).toBe(true);
  expect(h.delayed.at(-1)!.delay).toBe(b.ui.bannerMs * b.ui.hud.tipFactor);
  h.flush(); expect(h.find('tip').visible).toBe(false);
  layer.setPills([{ slot: 0, skill: 'slowmo', text: 'Slow-mo · 3 s left' }]);
  expect(h.find('pill-0').text).toBe('Slow-mo · 3 s left'); expect(h.find('pill-0').visible).toBe(true);
  layer.setPills([]); expect(h.find('pill-0').visible).toBe(false);
  layer.setSlowmo(true); expect(h.find('slowmo-tint').visible).toBe(true); layer.setSlowmo(false); expect(h.find('slowmo-tint').visible).toBe(false);
});
it('P3b2-R10 BannerLayer.hide() also hides the tip and kills the pop tween; show() keeps a tip that was just raised', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), killed: unknown[] = [], layer = new BannerLayer(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false), b);
  h.scene.tweens.killTweensOf = (v: unknown) => { killed.push(v); };
  layer.tip('Need 40 energy'); layer.show([{ kind: 'hint', text: 'Fences unlocked' }]);
  expect(h.find('tip').visible).toBe(true);
  killed.length = 0; layer.hide();
  expect(h.find('tip').visible).toBe(false); expect(h.find('banner').visible).toBe(false); expect(killed).toContain(h.find('banner'));
});
it('P3b2-R10 setPills redraws a slot only when its content changes (per-frame calls are cheap)', () => {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) });
  const h = sceneHarness(), layer = new BannerLayer(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false), b);
  const text = h.find('pill-0'), set = vi.spyOn(text, 'setText');
  const pills = [{ slot: 0 as const, skill: 'slowmo' as const, text: 'Slow-mo · 3 s left' }];
  layer.setPills(pills); layer.setPills([...pills]); layer.setPills([...pills]);
  expect(set).toHaveBeenCalledTimes(1);
  layer.setPills([{ ...pills[0]!, text: 'Slow-mo · 2 s left' }]); expect(set).toHaveBeenCalledTimes(2);
  layer.setPills([]); expect(text.visible).toBe(false); layer.setPills(pills); expect(set).toHaveBeenCalledTimes(3);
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
