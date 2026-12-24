// What HudScene does through its parts (run HUD, bar feed, overlays, death hero, debug buttons), seen from outside the scene.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SimEvent, SimSnapshot } from '../../../src/core';
import { nextKeyLevel } from '../../../src/core';
import { setActiveSkin } from '../../../src/game/art/skins';
import { d3HudLayout } from '../../../src/game/hud/d3HudLayout';
import { setDisplaySettings } from '../../../src/game/render/palette';
import { d3, d3Height } from '../../../src/game/ui/layout';
import { FRAME_MS, mountPair } from '../../support/sceneContract';
import type { DrawObject } from '../../support/scene';
import { FakeSnakeRig, log, resetFakes, rigFlags } from '../../support/sceneFakes';

vi.mock('phaser', async () => (await import('../../support/sceneFakes')).phaserStub());
vi.mock('../../../src/game/art/snakeRig', async () => ({ SnakeRig: (await import('../../support/sceneFakes')).FakeSnakeRig }));
vi.mock('../../../src/game/art/hazardRig', async () => ({ HazardRigLayer: (await import('../../support/sceneFakes')).FakeHazardRig }));
vi.mock('../../../src/game/art/boardRig', async () => ({ BoardRigLayer: (await import('../../support/sceneFakes')).FakeBoardRig, PICKUP_KINDS: [] }));
vi.mock('../../../src/game/ui/background', () => ({ screenBackground: vi.fn(() => ({ destroy() {} })) }));
const audio = vi.hoisted(() => ({ setVolumes: vi.fn(), pause: vi.fn(), resume: vi.fn(), died: vi.fn(), play: vi.fn() }));
const burst = vi.hoisted(() => vi.fn());
vi.mock('../../../src/game/ui/touchFx', async original => ({ ...await original<object>(), tapBurst: burst }));
vi.mock('../../../src/game/audio/engine', () => ({ getAudioEngine: () => audio }));
const synth = vi.hoisted(() => ({ unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() }));
vi.mock('../../../src/game/audio/synth', () => ({ createSynth: () => synth }));
const feedback = { press() {}, release() {}, over() {}, out() {}, fire: (a: () => void) => a(), pop() {}, reject() {}, setDisabled() {}, destroy() {} };
vi.mock('../../../src/game/ui/feedback', () => ({ attachFeedback: () => feedback, feedbackOf: () => feedback }));

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); setDisplaySettings(null); setActiveSkin('snake'); resetFakes(); });

type Pair = ReturnType<typeof mountPair>;
const emit = (p: Pair, ...events: SimEvent[]): void => { p.game.events.emit('sim-events', events); };
const steps = (p: Pair, ms: number): void => { for (let k = 0; k < ms; k += FRAME_MS) p.step(); };
const settle = (p: Pair): void => { for (let k = 0; k < 10 && p.hudH.delayed.length; k++) p.hudH.flush(); };
const named = (p: Pair, name: string): DrawObject | undefined => p.hudH.objects.find(o => o.name === name);
const cues = (): unknown[] => synth.play.mock.calls.map(c => c[0]);
const buzzes = (): unknown[] => synth.buzz.mock.calls.map(c => c[0]);
/** Where everything the HUD made stands, in creation order; a hidden object keeps whatever place it had last. */
const places = (p: Pair): string[] => p.hudH.objects.map(o => o.visible ? `${o.name}@${o.x},${o.y}:${o.width}x${o.height}` : `${o.name} hidden`);
/** Every bar message shown while the queue plays for `ms`, without repeats; the sim stands still so no eat or death cuts it. */
function bar(p: Pair, ms: number): string[] {
  vi.spyOn(p.session, 'frame').mockReturnValue([]);
  const out: string[] = [];
  for (let k = 0; k < ms; k += FRAME_MS) {
    const m = p.message();
    if (m && out.at(-1) !== m) out.push(m);
    p.step();
  }
  return out;
}
const levelUp = (n: number): SimEvent => ({ type: 'levelUp', level: n, biome: 1, challenge: false, biomeChanged: false, clearedLevelTimeMs: 1 });
/** Scripts the snapshot the scenes see from now on. */
function scripted(p: Pair, patch: Partial<SimSnapshot>): void {
  const real = p.session.snapshot();
  p.script(() => ({ ...real, ...patch }) as SimSnapshot);
}

describe('HudScene debug buttons', () => {
  it('MEC-003-R21 without ?debug=1 there are none', () => {
    for (const search of ['', '?debug=0']) {
      const p = mountPair({ search });
      expect([named(p, 'debug-key'), named(p, 'debug-next')]).toEqual([undefined, undefined]);
    }
  });

  it('MEC-003-R21 "+1" and "Key" jump by level while input counts, not while paused', () => {
    const p = mountPair({ search: '?debug=1', startLevel: 2, save: { bestLevel: 2, unlockedCheckpoints: [2] } });
    const spy = vi.spyOn(p.session, 'debugSkipTo');
    p.play();
    p.click('debug-next');
    expect(spy.mock.calls).toEqual([[3]]);
    p.click('debug-key');
    expect(spy.mock.calls.at(-1)).toEqual([nextKeyLevel(3, p.balance)]);
    spy.mockClear();
    p.click('pause-button');
    p.click('debug-next');
    p.click('debug-key');
    expect(spy).not.toHaveBeenCalled();
  });

  it('MEC-003-R21 each button shows only while there is a level to jump to', () => {
    const p = mountPair({ search: '?debug=1' });
    p.play();
    p.step();
    expect([named(p, 'debug-key')!.visible, named(p, 'debug-next')!.visible]).toEqual([true, true]);
    scripted(p, { level: p.balance.level.maxLevel });
    p.step();
    expect([named(p, 'debug-key')!.visible, named(p, 'debug-next')!.visible]).toEqual([false, false]);
    const spy = vi.spyOn(p.session, 'debugSkipTo');
    p.click('debug-next');
    p.click('debug-key');
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('HudScene layout', () => {
  it('D3-R9 R4 switching the D-pad during a pause re-places the views as a fresh run would', () => {
    const fresh = mountPair({ save: { settings: { dpad: true } as never } });
    const toggled = mountPair();
    fresh.step();
    toggled.step();
    const without = places(toggled);
    toggled.click('pause-button');
    toggled.session.updateSettings({ dpad: true });
    toggled.ui.pause!.press.onResume();
    fresh.click('pause-button');
    fresh.ui.pause!.press.onResume();
    toggled.step();
    fresh.step();
    expect(places(toggled)).not.toEqual(without);
    expect(places(toggled)).toEqual(places(fresh));
    const pad = d3HudLayout(d3Height(), true).dpad!.up;
    expect([named(toggled, 'dpad-up')!.x, named(toggled, 'dpad-up')!.visible]).toEqual([d3(pad.x + pad.w / 2), true]);
    toggled.click('pause-button');
    toggled.session.updateSettings({ dpad: false });
    toggled.ui.pause!.press.onResume();
    toggled.step();
    const shape = (list: string[]): string[] => list.filter(s => !s.startsWith('dpad'));
    expect(shape(places(toggled))).toEqual(shape(without));
  });

  it('D3-R9 R4 a run that started with the D-pad moves the steer hint in when it is switched off', () => {
    const run = (dpad: boolean) => {
      const p = mountPair({ save: { settings: { dpad } as never } });
      p.click('pause-button');
      p.session.updateSettings({ dpad: false });
      p.ui.pause!.press.onResume();
      return ['steer-hint', 'steer-track-group', 'energy', 'skill-row', 'pause-button'].map(n => [named(p, n)!.x, named(p, n)!.y]);
    };
    expect(run(true)).toEqual(run(false));
  });

  it('D3-R26 the finger on the steer track glides frame by frame while the run waits for a touch', () => {
    const p = mountPair();
    Object.assign(p.hud.sys.game.device.input, { touch: true });
    p.hud.events.emit('shutdown');
    p.hud.create();
    p.game.apply([{ type: 'go' }]);
    for (let k = 0; p.game.flow.status !== 'waiting' && k < 200; k++) p.step();
    const hand = [...p.hudH.objects].reverse().find(o => o.name === 'first-input-finger')!;
    const seen = new Set<string>();
    for (let k = 0; k < 40; k++) { p.step(); seen.add(`${hand.x}|${hand.alpha}|${hand.width}`); }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('HUD-TOP-R1 the pause button is off once the run is over', () => {
    const p = mountPair();
    p.play();
    p.step();
    const pause = named(p, 'pause-button')!;
    expect(pause.input!.enabled).toBe(true);
    p.game.apply([{ type: 'over' } as never]);
    Object.assign(p.game.flow, { status: 'over' });
    p.hud.update(100_000);
    expect(pause.input!.enabled).toBe(false);
  });

  it('D3-R23 a used skill bursts over its slot', () => {
    const p = mountPair({ save: { bestLevel: 3, carriedEnergy: 50 } });
    p.play();
    p.step();
    burst.mockClear();
    emit(p, { type: 'skillUsed', slot: 0, skill: 'slowmo', level: 1, energyBefore: 50, energyAfter: 10 });
    const icon = named(p, 'skill-0')!;
    expect(burst.mock.calls.map(c => c.slice(1))).toEqual([[icon.x, icon.y, 'skillA']]);
  });

  it('UI creation order: top bar, bottom group, skill row, debug buttons, D-pad, slow-mo tint last', () => {
    const p = mountPair({ search: '?debug=1' });
    const names = p.hudH.objects.map(o => o.name);
    const order = ['pause-button', 'steer-hint', 'skill-row', 'debug-key', 'debug-next', 'dpad-zone', 'slowmo-tint'].map(n => names.indexOf(n));
    expect(order.every(i => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(names.at(-1)).toBe('slowmo-tint');
  });

  it('D3-R9 the heading is marked on the D-pad and follows a turn', () => {
    const p = mountPair({ save: { settings: { dpad: true } as never } });
    const alphas = (): number[] => ['up', 'left', 'right', 'down'].map(n => named(p, `dpad-${n}`)!.alpha);
    p.play();
    p.step();
    const up = alphas();
    p.game.turn(-1, 0);
    steps(p, 1000);
    expect(alphas()).not.toEqual(up);
  });

  it('MEC-001 the storm biome recolours the labels and the hint', () => {
    const paint = (biome: number): string => {
      const p = mountPair();
      const colors: unknown[] = [];
      const hint = named(p, 'steer-hint')! as unknown as { setColor(c: unknown): unknown };
      vi.spyOn(hint, 'setColor').mockImplementation(c => { colors.push(c); return hint; });
      scripted(p, { biome: biome as SimSnapshot['biome'] });
      p.step();
      return JSON.stringify([colors, p.hudH.objects.map(o => o.commands)]);
    };
    expect(paint(6)).not.toBe(paint(5));
  });
});

describe('HudScene sound, haptics and settings', () => {
  it('DPAD-R4 a slide turns and ticks; a press only turns; no tick with haptics off', () => {
    const p = mountPair({ save: { settings: { dpad: true, haptics: true } as never } });
    const turn = vi.spyOn(p.game, 'turn');
    const zone = named(p, 'dpad-zone')!;
    const slide = (): void => {
      zone.emit('pointerdown', { id: 1, x: zone.x, y: zone.y - zone.height / 2 + 1 });
      expect(buzzes()).toEqual([]);
      p.hudH.scene.input.emit('pointermove', { id: 1, x: zone.x - zone.width / 2 + 1, y: zone.y });
    };
    slide();
    expect(turn.mock.calls).toEqual([[0, -1], [-1, 0]]);
    expect(buzzes()).toEqual([p.balance.juice.haptics.dpadSlideMs]);
    synth.buzz.mockClear();
    p.session.updateSettings({ haptics: false });
    p.game.events.emit('toggle-sound');
    slide();
    expect(buzzes()).toEqual([]);
  });

  it('GDD-13 M mutes, and unmutes with a chirp', () => {
    const p = mountPair();
    const key = (): void => p.browser.emit('keydown', { code: 'KeyM', preventDefault() {} });
    key();
    expect(audio.setVolumes).toHaveBeenLastCalledWith(0, 0);
    expect(cues()).not.toContain('eat');
    expect(synth.setOn).toHaveBeenLastCalledWith(true);
    key();
    expect(p.session.save().settings.sfxVolume).toBeGreaterThan(0);
    expect(cues()).toEqual(['eat']);
  });

  it('META3-R15 Show Hints is re-read when settings change during a pause', () => {
    const p = mountPair({ save: { settings: { showHints: false } as never } });
    Object.assign(p.hud.sys.game.device.input, { touch: true });
    p.hud.events.emit('shutdown');
    p.hud.create();
    const track = [...p.hudH.objects].reverse().find(o => o.name === 'steer-track-group')!;
    p.game.apply([{ type: 'go' }]);
    for (let k = 0; p.game.flow.status !== 'waiting' && k < 200; k++) p.step();
    p.step();
    expect(track.visible).toBe(false);
    p.session.updateSettings({ showHints: true });
    p.game.events.emit('toggle-sound');
    expect(track.visible).toBe(true);
  });

  it('P3a level up, checkpoint and unlock in one batch: cues in event order, one buzz, messages in order', () => {
    const run = (events: (p: Pair) => SimEvent[]) => {
      const p = mountPair();
      p.play();
      (p.session.save().unlockedCheckpoints as number[]).push(4);
      synth.play.mockClear();
      synth.buzz.mockClear();
      const fx = vi.spyOn(p.game, 'playBoardFx');
      emit(p, ...events(p));
      p.step(0);
      return { sounds: cues(), buzz: buzzes(), fx: fx.mock.calls.length, messages: bar(p, p.balance.ui.topBar.msgMs * 8) };
    };
    const unlock: SimEvent = { type: 'skillUnlocked', skill: 'slowmo', slot: 0 };
    const after = run(() => [levelUp(4), unlock]);
    expect(after.sounds).toEqual(['level', 'checkpoint', 'unlock']);
    expect(after.buzz).toHaveLength(1);
    expect(after.messages).toEqual(['Level 4!', 'Next run: L4', 'Energy carries over', 'Slow-mo unlocked!', 'Double-tap = skill']);
    const before = run(() => [unlock, levelUp(4)]);
    expect(before.sounds).toEqual(['unlock', 'level', 'checkpoint']);
    expect(before.messages).toEqual(['Level 4!', 'Next run: L4', 'Energy carries over', 'Double-tap = skill']); // the unlock line is replaced
    const ate: SimEvent = { type: 'ate', x: 1, y: 1, points: 1, golden: false, progressGain: 1, source: 'mango' };
    const orb: SimEvent = { type: 'orbEaten', x: 1, y: 1, gained: 15 };
    expect(run(() => [ate, orb]).buzz).not.toEqual(run(() => [orb, ate]).buzz); // the last haptic wins
  });

  it('MOT-3-R9 a landing gets its cells from the snapshot and reaches the board', () => {
    const p = mountPair();
    p.play();
    const hazards = [{ type: 'rock', state: 'active', t: 1, warnMs: 0, cells: [{ x: 3, y: 4, on: true }] }];
    scripted(p, { hazards: hazards as unknown as SimSnapshot['hazards'] });
    const fx = vi.spyOn(p.game, 'playBoardFx');
    emit(p, { type: 'landed', hazardType: 'rock' });
    expect(JSON.stringify(fx.mock.calls)).toContain('"x":3,"y":4');
  });
});

describe('HudScene bar messages', () => {
  const first = (events: SimEvent[], opts: Parameters<typeof mountPair>[0] = {}): string[] => {
    const p = mountPair(opts);
    p.play();
    emit(p, ...events);
    return bar(p, p.balance.ui.topBar.msgMs * 4);
  };

  it('MEC-019-R9 a new terrain template is named once; the same one again says nothing', () => {
    const e = (newTemplate: boolean) => ({ type: 'terrainChanged', templateId: 'pillars', newTemplate }) as unknown as SimEvent;
    expect(first([e(true)])).toHaveLength(1);
    expect(first([e(false)])).toEqual([]);
  });

  it('HUD-TOP-R8 incoming maze and terrain are announced; other families are not', () => {
    const e = (family: string) => ({ type: 'hazardIncoming', family }) as unknown as SimEvent;
    expect([first([e('maze')]).length, first([e('terrain')]).length, first([e('rock')]).length]).toEqual([1, 1, 0]);
  });

  it('MEC-016 §8 a stolen mango and a new slot show their tips', () => {
    const texts = [first([{ type: 'mangoStolen' } as unknown as SimEvent]), first([{ type: 'slotUnlocked' } as unknown as SimEvent])];
    expect(texts.map(x => x.length)).toEqual([1, 1]);
    expect(texts[0]).not.toEqual(texts[1]);
  });

  it('MEC-006 an orb tip is not shown to a player past level 1, and an eat keeps it sticky', () => {
    const orb: SimEvent = { type: 'orbSpawned', x: 1, y: 1 };
    expect(first([orb], { save: { bestLevel: 2 } })).toEqual([]);
    expect(first([orb], { save: { bestLevel: 1 } })).toHaveLength(1);
  });

  it('MEC-001-R4 a shrink that did not shrink drops the pending chip', () => {
    const shrunk = (from: number, to: number): SimEvent => ({ type: 'shrunk', from, to, removed: [] });
    const p = mountPair();
    p.play();
    emit(p, shrunk(9, 3));
    emit(p, shrunk(3, 3));
    emit(p, levelUp(2));
    expect(bar(p, p.balance.ui.topBar.msgMs * 4)).toEqual(['Level 2!']);
  });

  it('HUD-TOP-R6 one huge frame advances the bar by the capped step only', () => {
    const p = mountPair();
    p.play();
    p.step();
    emit(p, { type: 'hazardIncoming', family: 'fence' });
    p.step(p.balance.ui.topBar.msgMs * 5);
    expect(p.message()).not.toBe('');
  });
});

describe('HudScene skills and timers', () => {
  it('D3-R1 MEC-007-R15 taps outside play neither cast nor deny; a locked tap in play denies', () => {
    const p = mountPair({ save: { bestLevel: 3, carriedEnergy: 50 } });
    const spy = vi.spyOn(p.session, 'useSkill');
    p.step();
    const tap = (): void => { named(p, 'skill-0')!.emit('pointerdown'); named(p, 'skill-1')!.emit('pointerdown'); };
    const moves = p.hudH.adds.length;
    tap();
    expect([spy.mock.calls.length, cues().includes('nope'), p.hudH.adds.length]).toEqual([0, false, moves]);
    p.play();
    p.step();
    p.click('pause-button');
    tap();
    expect([spy.mock.calls.length, cues().includes('nope')]).toEqual([0, false]);
    p.ui.pause!.press.onResume();
    p.play();
    p.step();
    const before = p.hudH.adds.length;
    named(p, 'skill-1')!.emit('pointerdown');
    expect(cues()).toContain('nope');
    expect(p.hudH.adds.length).toBeGreaterThan(before);
  });

  it('MEC-001-R2 the "go" timer does not clear a newer countdown digit', () => {
    for (const next of ['tick', 'showPaused', 'hideOverlay', 'newRun'] as const) {
      const p = mountPair();
      p.game.apply([{ type: 'go' }]);
      p.game.apply([next === 'tick' ? { type: 'tick', n: 3 } : { type: next }]);
      const countdown = vi.spyOn(p.bridge.overlays, 'countdown');
      settle(p);
      expect(countdown, next).not.toHaveBeenCalled();
    }
  });

  it('MEC-003 §8 a new run unlocks audio and drops the old messages', () => {
    const p = mountPair();
    p.play();
    emit(p, { type: 'hazardIncoming', family: 'fence' });
    synth.unlock.mockClear();
    p.game.apply([{ type: 'newRun' }]);
    p.step(0);
    expect([synth.unlock.mock.calls.length, p.message()]).toEqual([1, '']);
  });

  it('GDD-13 a visible page change pauses nothing; a hidden one pauses and tells the session', () => {
    const p = mountPair();
    p.play();
    const hidden = vi.spyOn(p.session, 'hidden');
    p.doc.emit('visibilitychange');
    expect([p.game.flow.status, hidden.mock.calls.length]).toEqual(['playing', 0]);
    p.document.hidden = true;
    p.doc.emit('visibilitychange');
    expect([p.game.flow.status, hidden.mock.calls.length]).toEqual(['paused', 1]);
  });

  it('MEC-003-R20 Quit hides every overlay and leaves on a zero delay', () => {
    const p = mountPair();
    p.play();
    p.click('pause-button');
    const all = vi.spyOn(p.bridge.overlays, 'hideAll');
    p.ui.pause!.press.onQuit();
    expect([all.mock.calls.length, p.started]).toEqual([1, []]);
    expect(p.hudH.delayed.filter(d => !d.removed).map(d => d.delay)).toEqual([0]);
    settle(p);
    expect(p.started).toEqual(['Results']);
  });
});

describe('HudScene death hero placement', () => {
  function dead(rect: () => { left: number; top: number; width: number; height: number }) {
    rigFlags.webgl = rigFlags.snake = true;
    const depths: number[] = [];
    const make = FakeSnakeRig.createOverlay.bind(FakeSnakeRig);
    vi.spyOn(FakeSnakeRig, 'createOverlay').mockImplementation((s, c, skin) => {
      const rig = make(s, c, skin);
      vi.spyOn(rig.rig, 'setDepth').mockImplementation(((d: number) => { depths.push(d); }) as never);
      return rig;
    });
    const p = mountPair();
    Object.assign(p.hud, { cameras: { main: { width: 720, height: 1280, fadeIn() {}, setBackgroundColor() {}, once() {} } } });
    p.play();
    p.game.events.emit('sim-events', [{ type: 'died', cause: 'wall', x: 1, y: 1 }]);
    p.game.events.emit('run-over', { ...p.session.snapshot(), status: 'over', outcome: { won: false } });
    settle(p);
    const dim = (): DrawObject => p.hudH.objects.at(-1)!;
    const open = (): void => p.ui.hero!.onSlot!(rect);
    return { p, depths, dim, open };
  }

  it('ANIM-SNAKE-R13 the dim covers the canvas and the rig sits one above it', () => {
    const depth: number[] = [];
    const d = dead(() => ({ left: 100, top: 200, width: 200, height: 200 }));
    const add = d.p.hudH.scene.add;
    const make = add.rectangle;
    add.rectangle = (x, y, w, h) => { const o = make(x, y, w, h); vi.spyOn(o, 'setDepth').mockImplementation((v?: unknown) => { depth.push(v as number); return o; }); return o; };
    Object.assign(d.p.hud, { add });
    d.open();
    expect([d.dim().width, d.dim().height]).toEqual([720, 1280]);
    expect([depth, d.depths]).toEqual([[10_000], [10_001]]);
  });

  it('ANIM-SNAKE-R13 an empty slot hides the rig; it comes back when the slot does; opening again replaces it', () => {
    let size = 0;
    const d = dead(() => ({ left: 100, top: 200, width: size, height: size }));
    d.open();
    const rig = FakeSnakeRig.made.at(-1)!;
    expect(rig.visible).toBe(false);
    size = 200;
    d.p.hud.events.emit('update', 0, 16);
    expect(rig.visible).toBe(true);
    const update = vi.spyOn(rig, 'updateOverlay');
    d.p.hud.events.emit('update', 0, 100_000);
    d.p.hud.events.emit('update', 0, -5);
    d.p.hud.events.emit('update', 0, Number.NaN);
    expect(update.mock.calls.map(c => (c as unknown[])[0])).toEqual([d.p.balance.flow.maxFrameDeltaMs, 0, 0]);
    d.open();
    expect(rig.destroyed).toBe(true);
    log.length = 0;
    d.p.hud.events.emit('update', 0, 16);
    expect(log).toEqual(['snake.updateOverlay']);
  });

  it('ANIM-SNAKE-R13 a rig that cannot be made leaves no dim and no update listener', () => {
    const d = dead(() => ({ left: 100, top: 200, width: 200, height: 200 }));
    vi.mocked(FakeSnakeRig.createOverlay).mockImplementation(() => { throw new Error('no rig'); });
    const before = (d.p.hud.events as unknown as { count(): number }).count();
    const add = d.p.hudH.scene.add;
    const make = add.rectangle;
    let destroyed = 0;
    add.rectangle = (x, y, w, h) => { const o = make(x, y, w, h); o.destroy = () => { destroyed++; }; return o; };
    Object.assign(d.p.hud, { add });
    d.open();
    expect([destroyed, (d.p.hud.events as unknown as { count(): number }).count()]).toEqual([1, before]);
  });
});
