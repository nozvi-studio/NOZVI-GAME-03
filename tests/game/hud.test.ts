import { afterEach, describe, expect, it, vi } from 'vitest';
import { deathCauseReport, defaultSettings, load, loadLog, memoryStore, SAVE_KEY } from '../../src/meta';
import { createSession } from '../../src/session';
import { processEvents } from '../../src/session/session';
import type { SimEvent } from '../../src/core';
import { createFlow, flowPause, flowStart, flowTick } from '../../src/game/flow/runFlow';
import { GameScene } from '../../src/game/scenes/GameScene';
import { HudScene } from '../../src/game/scenes/HudScene';
import { bindKeyboard } from '../../src/game/input/keyboard';
import { loadBalance } from '../support/balance';
import { setDisplaySettings } from '../../src/game/render/palette';
import { sceneHarness, Signals, type DrawObject } from '../support/scene';

vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  Geom: { Rectangle: Object.assign(class { constructor(..._a: number[]) {} }, { Contains: () => false }) } } }));
const audio = vi.hoisted(() => ({ dispatch: vi.fn(), setVolumes: vi.fn(), setScreen: vi.fn(),
  pause: vi.fn(), resume: vi.fn(), hidden: vi.fn(), visible: vi.fn(), died: vi.fn(), play: vi.fn(), unlock: vi.fn() }));
vi.mock('../../src/game/audio/engine', () => ({ getAudioEngine: () => audio }));
const sound = vi.hoisted(() => ({ unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() }));
const stubFb = { press() {}, release() {}, over() {}, out() {}, fire: (a: () => void) => a(), pop() {}, reject() {}, setDisabled() {}, destroy() {} };
vi.mock('../../src/game/ui/feedback', () => ({ attachFeedback: () => stubFb, feedbackOf: () => stubFb, pivotAt: () => ({ pivot: {}, inner: {} }) }));
vi.mock('../../src/game/audio/synth', () => ({ createSynth: () => sound }));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); setDisplaySettings(null); });

const b = loadBalance();
const FRAME_MS = 50, BAR = b.ui.topBar;
const rules = { skillIds: b.loadout.order, maxLevel: b.level.maxLevel, carryMax: b.checkpoints.carryMax, skins: b.skins };
const base = { bestScore: 5, settings: { musicVolume: b.audio.defaults.music, sfxVolume: b.audio.defaults.sfx }, bestLevel: 0, fullClear: false,
  unlockedCheckpoints: [] as number[], carriedEnergy: 0, lastLoadout: [null, null] };

/** Text double that reports a Lilita-like measured height (taller than the CSS line box) and an optional fixed width. */
function measureText(h: ReturnType<typeof setup>, width?: number): void {
  const add = h.scene.add as { text: (x: number, y: number, t: string, st?: { fontFamily?: string; fontSize?: string }) => DrawObject };
  const orig = add.text;
  add.text = (x, y, text, st) => {
    const o = orig(x, y, text, st), px = parseFloat(st?.fontSize ?? '0');
    if (st?.fontFamily?.includes('Lilita')) { o.height = px * 1.4; if (width !== undefined) o.width = width; }
    return o;
  };
}

function setup(saveData: object = {}, opts: { settings?: boolean; settingsActive?: boolean; startLevel?: number } = {}) {
  const browser = new Signals(), doc = new Signals(), media = new Signals();
  const document = { hidden: false, addEventListener: doc.on.bind(doc), removeEventListener: doc.off.bind(doc) };
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', { addEventListener: browser.on.bind(browser), removeEventListener: browser.off.bind(browser),
    matchMedia: () => ({ matches: false, addEventListener: media.on.bind(media), removeEventListener: media.off.bind(media) }) });
  const store = memoryStore();
  store.set(SAVE_KEY, JSON.stringify({ version: 2, data: { ...base, ...saveData } }));
  const session = createSession({ balance: b, store, newSeed: () => 7, now: () => 0 });
  session.startRun(opts.startLevel ?? 1);
  const h = sceneHarness(), g = sceneHarness(), game = new GameScene(), hud = new HudScene();
  Object.assign(game, g.scene, { scene: { isActive: () => false } }); game.balance = b; game.session = session; game.flow = createFlow();
  vi.spyOn(game, 'startRun').mockImplementation(() => {});
  vi.spyOn(game, 'playBoardFx').mockImplementation(() => {}); // the real GameScene is never create()d here (no effects)
  const started: string[] = [], stopped: string[] = [], launched: [string, unknown][] = [];
  const overlay = { active: opts.settingsActive ?? false };
  h.registry.set('session', session); h.registry.set('balance', b);
  Object.assign(hud, h.scene, { scene: { get: (k: string) => (k === 'Game' ? game : k === 'Settings' && opts.settings ? {} : null),
    start: (k: string) => started.push(k), stop: (k: string) => stopped.push(k), launch: (k: string, d?: unknown) => launched.push([k, d]),
    isActive: (k: string) => k === 'Settings' && overlay.active } });
  hud.create();
  game.apply(flowStart(game.flow, b));
  let clock = 1000;
  /** Advances HudScene.update in 50 ms frames for `ms`; returns the distinct bar messages seen (HUD-TOP-R5/R6). */
  const tick = (ms: number): string[] => {
    const out: string[] = [], seen = (): void => { const m = h.find('bar-message'); if (m.visible && out.at(-1) !== m.text) out.push(m.text); };
    seen(); hud.update(clock);
    for (let k = 0; k < ms; k += FRAME_MS) { clock += FRAME_MS; hud.update(clock); seen(); }
    return out;
  };
  return { ...h, hud, game, store, session, browser, doc, document, started, stopped, launched, overlay, tick,
    msg: () => h.find('bar-message'),
    click: (name: string) => { h.find(name).emit('pointerdown'); h.find(name).emit('pointerup'); },
    play: () => { game.apply(flowTick(game.flow, b, b.flow.countdownMs)); game.turn(0, -1); } }; // MEC-001-R2 first input starts
}

describe('P1 HUD flow, audio and session wiring', () => {
  it('MEC-001-R2 UIFIX-R3 HUD shows the wait prompt in the chip after the countdown until the first non-reverse input', () => {
    const h = setup();
    const chip = (): { text: string; visible: boolean } => h.find('steer-hint');   // D3-R9 R2: the wait prompt is the hint text
    h.game.apply(flowTick(h.game.flow, b, b.flow.countdownMs));
    expect(h.game.flow.status).toBe('waiting'); expect(chip().visible).toBe(true); expect(chip().text).toBe('Press an arrow to go!');
    h.game.turn(-1, 0); expect(h.game.flow.status).toBe('waiting'); expect(chip().text).toBe('Press an arrow to go!');
    h.game.turn(0, -1); expect(h.game.flow.status).toBe('playing'); expect(chip().visible).toBe(false);
  });
  it('P1 HUD has no Play card: Game opens on the countdown; pause shows Resume and Quit', () => {
    const h = setup();
    expect(h.find('overlay').visible).toBe(false);
    expect(h.game.flow.status).toBe('countdown');
    h.game.apply(flowTick(h.game.flow, b, 16));
    expect(h.find('countdown').text).toBe('3'); expect(sound.play).toHaveBeenCalledWith('tick');
    h.game.apply(flowTick(h.game.flow, b, 1484));
    expect(h.find('countdown').visible).toBe(false); expect(sound.play).toHaveBeenCalledWith('go');
    h.click('pause-button'); expect(h.game.flow.status).toBe('paused');
    expect(h.find('overlay').visible).toBe(true); expect(h.find('overlay-title').text).toBe('Paused');
    h.click('overlay-action'); expect(h.game.flow.status).toBe('countdown');
  });
  it('MEC-003-R20 pause Quit ends the run with cause quit and opens Results', () => {
    const h = setup(); h.play(); h.click('pause-button'); h.click('overlay-quit');
    expect(h.session.summary()).toMatchObject({ cause: 'quit' });
    h.flush(); expect(h.stopped).toEqual(['Game']); expect(h.started).toEqual(['Results']);
  });
  it('P3b2-R1 pause Quit stores run_end quit, applies the R6 carry, is not a death, then opens Results', () => {
    const h = setup({ carriedEnergy: 40 }); h.play();
    const energy = h.session.snapshot().energy;
    h.click('pause-button'); h.click('overlay-quit');
    const log = loadLog(h.store);
    expect(log.entries.filter(e => e.type === 'run_end')).toHaveLength(1);
    expect(log.entries.at(-1)).toMatchObject({ type: 'run_end', cause: 'quit', won: false });
    expect(log.deathCounts).toEqual({});
    expect(deathCauseReport(log, 600000).deaths).toBe(0); // quit stays out of the 40% gate
    const carry = Math.min(b.checkpoints.carryMax, Math.floor(energy * b.checkpoints.carryRatio));
    expect(load(h.store, rules).carriedEnergy).toBe(carry);
    expect(h.session.summary()).toMatchObject({ cause: 'quit', carriedEnergy: carry });
    h.flush(); expect(h.stopped).toEqual(['Game']); expect(h.started).toEqual(['Results']);
  });
  it('P3b2-R1 pressing Quit twice logs a single run_end', () => {
    const h = setup(); h.play(); h.click('pause-button'); h.click('overlay-quit'); h.click('overlay-quit');
    expect(loadLog(h.store).entries.filter(e => e.type === 'run_end')).toHaveLength(1);
  });
  it('GDD-13 M persists the sound setting through the session (HUD sound button moved to Settings)', () => {
    const h = setup(); bindKeyboard(h.game);
    h.browser.emit('keydown', { code: 'KeyM', preventDefault() {} });
    expect(load(h.store, rules).settings).toMatchObject({ musicVolume: 0, sfxVolume: 0 }); expect(audio.setVolumes).toHaveBeenLastCalledWith(0, 0);
    h.browser.emit('keydown', { code: 'KeyM', preventDefault() {} });
    expect(load(h.store, rules).settings).toMatchObject({ musicVolume: b.audio.defaults.music, sfxVolume: b.audio.defaults.sfx }); expect(sound.play).toHaveBeenCalledWith('eat');
    expect(h.objects.some(o => o.name === 'sound-button')).toBe(false);
  });
  it('HUD-TOP-R6 MEC-003 §8 a level up plays in the bar: fill, level, biome, new family, then drain back to progress', () => {
    const h = setup();
    h.game.events.emit('sim-events', [{ type: 'ate', x: 1, y: 1, points: 2, golden: true },
      { type: 'levelUp', level: 6, biome: 2, challenge: false, biomeChanged: true, unlocked: 'fence', clearedLevelTimeMs: 1 }]);
    expect(sound.play.mock.calls.map(c => c[0])).toEqual(['golden', 'biome']);
    expect(h.msg().visible).toBe(false); // HUD-TOP-R7 the eat that completed the level does not cancel it; the fill step comes first
    expect(h.tick(BAR.fillMs + 3 * BAR.msgMs + BAR.drainMs)).toEqual(['Level 6!', 'Berry Jelly', 'Fences ahead']);
    expect(h.msg().visible).toBe(false);
  });
  it('HUD-TOP-R6 MEC-001-R4 the shrink message shows only when the same batch shrank the snake', () => {
    const h = setup();
    h.game.events.emit('sim-events', [{ type: 'shrunk', from: 9, to: b.snake.start.length },
      { type: 'levelUp', level: 2, biome: 1, challenge: false, biomeChanged: false, clearedLevelTimeMs: 1 }]);
    expect(h.tick(BAR.fillMs + 2 * BAR.msgMs + BAR.drainMs)).toEqual(['Level 2!', `Shrunk to ${b.snake.start.length}`]);
    h.game.events.emit('sim-events', [{ type: 'levelUp', level: 3, biome: 1, challenge: false, biomeChanged: false, clearedLevelTimeMs: 1 }]);
    expect(h.tick(BAR.fillMs + 2 * BAR.msgMs + BAR.drainMs)).toEqual(['Level 3!']);
  });
  it('HUD-TOP-R7 an eat cancels the bar queue', () => {
    const h = setup();
    h.game.events.emit('sim-events', [{ type: 'hazardIncoming', family: 'fence' }]);
    expect(h.msg().visible).toBe(true); expect(h.msg().text).toBe('Fence incoming');
    h.game.events.emit('sim-events', [{ type: 'ate', x: 1, y: 1, points: 1, golden: false }]);
    expect(h.msg().visible).toBe(false);
  });
  it('HUD-TOP-R6 MEC-003 §8 a challenge level up adds the short challenge line', () => {
    const h = setup();
    h.game.events.emit('sim-events', [{ type: 'levelUp', level: 5, biome: 1, challenge: true, biomeChanged: false, clearedLevelTimeMs: 1 }]);
    expect(h.tick(BAR.fillMs + 3 * BAR.msgMs + BAR.drainMs)).toEqual(['Level 5!', 'Rock rain!']);
  });
  it('MEC-003 §8 HUD-TOP-R6 a run that starts on a challenge level shows the short challenge line when the countdown ends', () => {
    const h = setup({ bestLevel: 12, unlockedCheckpoints: [4, 5] }, { startLevel: 5 });
    expect(h.msg().visible).toBe(false); // held during the countdown
    h.game.apply(flowTick(h.game.flow, b, b.flow.countdownMs));
    expect(h.msg().visible).toBe(true); expect(h.msg().text).toBe('Rock rain!');
    h.tick(BAR.msgMs); h.game.turn(0, -1); h.click('pause-button'); h.click('overlay-action'); h.game.apply(flowTick(h.game.flow, b, b.flow.countdownMs));
    expect(h.msg().visible).toBe(false); // a resume countdown does not repeat it
    const l1 = setup(); l1.game.apply(flowTick(l1.game.flow, b, b.flow.countdownMs)); expect(l1.msg().visible).toBe(false);
  });
  it('MEC-008 §8 HUD-TOP-R6 a checkpoint message plays when the save gains a checkpoint', () => {
    const h = setup();
    (h.session.save().unlockedCheckpoints as number[]).push(4); // as if the session saved L4 on this levelUp
    h.game.events.emit('sim-events', [{ type: 'levelUp', level: 4, biome: 1, challenge: false, biomeChanged: false, clearedLevelTimeMs: 1 }]);
    expect(h.tick(BAR.fillMs + 4 * BAR.msgMs + BAR.drainMs)).toEqual(['Level 4!', 'Next run: L4', 'Energy carries over']); // MEC-008 §8 first-checkpoint tip
  });
  it('MEC-006 HUD-TOP-R8 HUD-SKILL-R7 §8 skill feedback: cast, reject (not empty), orb tip once, unlock and double-tap tips', () => {
    const h = setup();
    h.game.events.emit('sim-events', [{ type: 'orbSpawned', x: 1, y: 1 }, { type: 'orbEaten', x: 1, y: 1, gained: 15 }]);
    expect(h.msg().text).toBe('Orb = skill fuel!');
    h.tick(BAR.msgMs);
    h.game.events.emit('sim-events', [{ type: 'skillUsed', slot: 0, skill: 'slowmo', level: 1, energyBefore: 50, energyAfter: 10 },
      { type: 'skillRejected', slot: 0, skill: null, reason: 'empty' }]);
    expect(sound.play.mock.calls.map(c => c[0])).toEqual(['orb', 'skillSlowmo']);
    expect(sound.buzz.mock.calls.map(c => c[0])).toEqual([8, 20]);
    expect(h.msg().visible).toBe(false); // an empty-slot reject says nothing
    h.game.events.emit('sim-events', [{ type: 'skillRejected', slot: 0, skill: 'slowmo', reason: 'energy' }]);
    expect(sound.play).toHaveBeenLastCalledWith('nope'); expect(h.msg().text).toBe('Need 40 energy');
    h.tick(BAR.msgMs);
    h.game.events.emit('sim-events', [{ type: 'skillUnlocked', skill: 'slowmo', slot: 0 }]);
    expect(sound.play).toHaveBeenLastCalledWith('unlock');
    expect(h.tick(2 * BAR.msgMs)).toEqual(['Slow-mo unlocked!', 'Double-tap = skill']);
    h.game.events.emit('sim-events', [{ type: 'skillUnlocked', skill: 'shield', slot: 1 }]);
    expect(h.tick(2 * BAR.msgMs)).toEqual(['Shield unlocked!']); // the double-tap tip shows once
    h.game.events.emit('sim-events', [{ type: 'skillUnlocked', skill: 'mangoRain', slot: null }]);
    expect(h.msg().text).toBe('New skill next run');
  });
  it('HUD-TOP-R7 a one-shot tip survives an eat-cancel; a plain message does not', () => {
    const h = setup();
    h.game.events.emit('sim-events', [{ type: 'hazardIncoming', family: 'fence' }, { type: 'orbSpawned', x: 1, y: 1 }]);
    expect(h.msg().text).toBe('Fence incoming');
    h.game.events.emit('sim-events', [{ type: 'ate', x: 1, y: 1, points: 1, golden: false }]);
    expect(h.msg().visible).toBe(true); expect(h.msg().text).toBe('Orb = skill fuel!');
    h.game.events.emit('sim-events', [{ type: 'ate', x: 1, y: 1, points: 1, golden: false }]);
    expect(h.msg().text).toBe('Orb = skill fuel!'); // a running tip keeps playing
  });
  it('HUD-TOP-R6 R7 a level-up keeps a waiting tip and plays it after the level-up sequence', () => {
    const h = setup();
    h.game.events.emit('sim-events', [{ type: 'hazardIncoming', family: 'fence' }, { type: 'orbSpawned', x: 1, y: 1 }]);
    h.game.events.emit('sim-events', [{ type: 'levelUp', level: 2, biome: 1, challenge: false, biomeChanged: false, clearedLevelTimeMs: 1 }]);
    expect(h.tick(BAR.fillMs + 3 * BAR.msgMs + BAR.drainMs)).toEqual(['Level 2!', 'Orb = skill fuel!']);
  });
  it('HUD-SKILL-R7 no double-tap tip for a player who already unlocked a skill in an earlier run', () => {
    const h = setup({ bestLevel: 12 });
    h.game.events.emit('sim-events', [{ type: 'skillUnlocked', skill: 'slowmo', slot: 0 }]);
    expect(h.tick(2 * BAR.msgMs)).toEqual(['Slow-mo unlocked!']);
  });
  it('MEC-008-R11 the checkpoint hint is computed on create and level-up, not every frame', () => {
    const h = setup(), spy = vi.spyOn(h.session, 'homeModel');
    for (let i = 0; i < 5; i++) h.hud.update(0);
    expect(spy).not.toHaveBeenCalled();
    h.game.events.emit('sim-events', [{ type: 'levelUp', level: 2, biome: 1, challenge: false, biomeChanged: false, clearedLevelTimeMs: 1 }]);
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('MEC-007-R14/R15 skill keys cast only while playing; empty slots show locked', () => {
    const h = setup({ bestLevel: 3, carriedEnergy: 50 });
    const spy = vi.spyOn(h.session, 'useSkill');
    h.scene.input.keyboard.emit('keydown', { code: 'KeyJ', repeat: false, preventDefault() {} });
    expect(spy).not.toHaveBeenCalled();
    h.play();
    h.scene.input.keyboard.emit('keydown', { code: 'KeyJ', repeat: true, preventDefault() {} });
    h.scene.input.keyboard.emit('keydown', { code: 'KeyE', repeat: false, preventDefault() {} });
    h.find('skill-0').emit('pointerdown');
    expect(spy.mock.calls).toEqual([[1], [0]]);
    h.hud.update(0);
    expect(h.find('skill-0').visible).toBe(true); expect(h.find('skill-1-lock').visible).toBe(true); expect(h.find('skill-1-cost').visible).toBe(false);   // D3-R1 locked, not hidden
    expect(h.find('level').text).toBe('1'); // HUD-TOP-R2 the LV cap shows the number
    h.session.frame(1); h.hud.update(0); expect(h.find('energy').text).toBe('10'); // slow-mo cast spent 40
  });
  it('P1 death shows the Game Over card and waits for a tap; hidden pauses; shutdown removes listeners', () => {
    const h = setup(); h.play();
    h.document.hidden = true; h.doc.emit('visibilitychange'); expect(h.game.flow.status).toBe('paused');
    h.game.events.emit('sim-events', [{ type: 'died', cause: 'wall', x: 1, y: 1 }]);
    h.game.events.emit('run-over', h.session.snapshot());
    expect(h.delayed.map(d => d.delay)).toEqual([b.juice.death.cardInMs]);
    h.flush(); expect(h.started).toEqual([]); // owner 2026-11-25: no auto-advance
    h.hud.events.emit('shutdown'); h.game.apply(flowStart(h.game.flow, b));
    h.browser.emit('blur'); expect(h.game.flow.status).toBe('countdown');
    sound.play.mockClear(); h.game.events.emit('sim-events', [{ type: 'landed', hazardType: 'rock' }]);
    expect(sound.play).not.toHaveBeenCalled();
  });
  it('GDD-13 pausing hides countdown digits', () => {
    const h = setup();
    h.game.apply(flowTick(h.game.flow, b, 16)); h.game.apply(flowPause(h.game.flow));
    expect(h.find('countdown').visible).toBe(false);
  });
  it('P3b2-R17 pause overlay offers Settings only when the Settings scene exists and launches it as an overlay', () => {
    const a = setup(); a.click('pause-button'); expect(a.find('overlay-settings').visible).toBe(false);
    const h = setup({}, { settings: true }); h.click('pause-button'); expect(h.find('overlay-settings').visible).toBe(true);
    h.click('overlay-settings'); expect(h.launched).toEqual([['Settings', { overlay: true }]]);
    expect(h.game.flow.status).toBe('paused');
  });
  it('AUD-R5 AUD-R6 Phaser Settings overlay preserves paused gameplay without setScreen resets until Resume', () => {
    const h = setup({}, { settings: true }); h.play(); h.click('pause-button');
    audio.setScreen.mockClear(); audio.resume.mockClear();
    h.click('overlay-settings');
    expect(audio.setScreen).not.toHaveBeenCalled();
    expect(h.game.flow.status).toBe('paused');
    h.session.updateSettings({ musicVolume: 0.4, sfxVolume: 0.5 });
    h.scene.game.events.emit('settings-closed');
    expect(audio.setVolumes).toHaveBeenLastCalledWith(0.4, 0.5);
    expect(audio.setScreen).not.toHaveBeenCalled();
    expect(audio.resume).not.toHaveBeenCalled();
    expect(h.game.flow.status).toBe('paused');
    h.click('overlay-action');
    expect(audio.setScreen).not.toHaveBeenCalled();
    expect(audio.resume).toHaveBeenCalledTimes(1);
    expect(h.game.flow.status).toBe('countdown');
  });
  it('P3b2-R17 D-pad is hidden unless settings.dpad; Resume re-reads settings changed while paused', () => {
    const h = setup(); expect(h.find('dpad-up').visible).toBe(false);
    h.click('pause-button'); h.session.updateSettings({ dpad: true }); // what the Settings overlay does (P3b-3)
    h.click('overlay-action'); expect(h.find('dpad-up').visible).toBe(true);
    expect(setup({ settings: { ...defaultSettings(), dpad: true } }).find('dpad-up').visible).toBe(true);
  });
  it('P3b2-R17 handoff 3: settings-closed re-reads D-pad, sound and haptics while still paused', () => {
    const h = setup({}, { settings: true }); h.click('pause-button'); h.click('overlay-settings');
    h.session.updateSettings({ dpad: true, musicVolume: 0, sfxVolume: 0 });
    h.scene.game.events.emit('settings-closed');
    expect(h.find('dpad-up').visible).toBe(true); expect(audio.setVolumes).toHaveBeenLastCalledWith(0, 0);
    expect(h.find('overlay-action').input?.enabled).toBe(true); expect(h.game.flow.status).toBe('paused');
    h.hud.events.emit('shutdown'); h.session.updateSettings({ dpad: false }); h.scene.game.events.emit('settings-closed');
    expect(h.find('dpad-up').visible).toBe(true); // listener removed on shutdown
  });
  it('P3b2-R17 handoff 2: haptics follow settings.haptics, re-read after settings-closed', () => {
    const h = setup({ settings: { ...defaultSettings(), haptics: false } });
    h.game.events.emit('sim-events', [{ type: 'ate', x: 1, y: 1, points: 1, golden: false }, { type: 'orbEaten', x: 1, y: 1, gained: 15 }]);
    expect(sound.buzz).not.toHaveBeenCalled(); expect(sound.play).toHaveBeenCalledWith('eat');
    h.session.updateSettings({ haptics: true }); h.scene.game.events.emit('settings-closed');
    h.game.events.emit('sim-events', [{ type: 'ate', x: 1, y: 1, points: 1, golden: false }]);
    expect(sound.buzz).toHaveBeenCalledWith(b.juice.haptics.eatMs);
    h.session.updateSettings({ haptics: false }); h.scene.game.events.emit('settings-closed'); sound.buzz.mockClear();
    h.game.events.emit('sim-events', [{ type: 'died', cause: 'wall', x: 1, y: 1 }]);
    expect(sound.buzz).not.toHaveBeenCalled();
  });
  it('P3b2-R17 handoff 1: skill keys are ignored while the Settings overlay is active', () => {
    const h = setup({ bestLevel: 3, carriedEnergy: 50 }, { settings: true, settingsActive: true });
    const spy = vi.spyOn(h.session, 'useSkill'); h.play();
    h.scene.input.keyboard.emit('keydown', { code: 'KeyJ', repeat: false, preventDefault() {} });
    expect(spy).not.toHaveBeenCalled();
    h.overlay.active = false;
    h.scene.input.keyboard.emit('keydown', { code: 'KeyJ', repeat: false, preventDefault() {} });
    expect(spy).toHaveBeenCalledWith(0);
  });
  it('P3b2-R18 HUD-TOP-R8 a rejected cast shows the reject message in the bar', () => {
    const h = setup({ lastLoadout: ['slowmo', null], bestLevel: 3, carriedEnergy: 0 });
    h.play(); h.game.events.emit('sim-events', [{ type: 'skillRejected', slot: 0, skill: 'slowmo', reason: 'energy' }]);
    expect(h.msg().text).toBe('Need 40 energy'); expect(h.find('slowmo-tint').visible).toBe(false);
  });
  it('P3b2-R18 HUD-TOP-R11 an active skill shows its countdown on the tile and the slow-mo tint', () => {
    const h = setup({ lastLoadout: ['slowmo', null], bestLevel: 3, carriedEnergy: 50 }); // 50 start energy >= Slow-mo cost 40
    h.play(); h.session.useSkill(0); h.hud.update(0);
    expect(h.find('skill-0-timer').text).toBe('4s'); expect(h.find('slowmo-tint').visible).toBe(true);
  });
  it('HUD-SKILL-R6 R4 a double-tap while the skill row is hidden (L1) is silent: no cast, no nope, no shake', () => {
    const h = setup(); h.play(); h.hud.update(0);
    expect(h.find('skill-row').visible).toBe(false);
    const spy = vi.spyOn(h.session, 'useSkill'); sound.play.mockClear(); const moves = h.adds.length;
    h.game.events.emit('skill-doubletap', 0); h.game.events.emit('skill-doubletap', 1);
    expect(spy).not.toHaveBeenCalled(); expect(sound.play).not.toHaveBeenCalledWith('nope'); expect(h.adds.length).toBe(moves);
  });
  it('HUD-SKILL-R4 a double-tap fires the skill on that half only while playing; a locked half is denied', () => {
    const h = setup({ lastLoadout: ['slowmo', null], bestLevel: 3, carriedEnergy: 50 });
    const spy = vi.spyOn(h.session, 'useSkill');
    h.hud.update(0); h.game.events.emit('skill-doubletap', 0);
    expect(spy).not.toHaveBeenCalled(); // countdown: gated like a tap
    h.play(); h.hud.update(0);
    h.game.events.emit('skill-doubletap', 1); // the only skill is in slot 0: the right half fires it too (HUD-SKILL-R5)
    expect(spy.mock.calls).toEqual([[0]]);
    h.hud.events.emit('shutdown'); h.game.events.emit('skill-doubletap', 0);
    expect(spy).toHaveBeenCalledTimes(1); // listener removed on shutdown
  });
  it('P3b2-R13 countdown card shows on a fresh checkpoint start only', () => {
    const h = setup({ bestLevel: 12, unlockedCheckpoints: [4], lastLoadout: [null, null] }, { startLevel: 4 });
    h.game.apply(flowTick(h.game.flow, b, 16));
    expect(h.find('countdown-card-title').text).toBe('Starting at L4'); expect(h.find('countdown-card-title').visible).toBe(true);
    h.game.apply(flowTick(h.game.flow, b, b.flow.countdownMs)); h.game.turn(0, -1);
    h.click('pause-button'); h.click('overlay-action'); h.game.apply(flowTick(h.game.flow, b, 16));
    expect(h.find('countdown-card-title').visible).toBe(false); // resume countdown: digit only
  });
  it('MEC-001-R2 a turn during the countdown counts: the run starts on go without a wait hint', () => {
    const h = setup(); h.game.turn(0, -1);
    h.game.apply(flowTick(h.game.flow, b, b.flow.countdownMs));
    expect(h.game.flow.status).toBe('playing'); expect(h.find('steer-hint').visible).toBe(false);
  });
});
