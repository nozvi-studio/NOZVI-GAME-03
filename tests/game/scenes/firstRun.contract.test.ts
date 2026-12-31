// The first run of a new player over the real GameScene and HudScene (ONB-R9..R12).
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SimSnapshot } from '../../../src/core';
import { d3 } from '../../../src/game/ui/layout';
import { D3_RUN } from '../../../src/game/hud/d3HudLayout';
import { mountPair } from '../../support/sceneContract';
import { resetFakes } from '../../support/sceneFakes';

vi.mock('phaser', async () => (await import('../../support/sceneFakes')).phaserStub());
vi.mock('../../../src/game/art/snakeRig', async () => ({ SnakeRig: (await import('../../support/sceneFakes')).FakeSnakeRig }));
vi.mock('../../../src/game/art/hazardRig', async () => ({ HazardRigLayer: (await import('../../support/sceneFakes')).FakeHazardRig }));
vi.mock('../../../src/game/art/boardRig', async () => ({ BoardRigLayer: (await import('../../support/sceneFakes')).FakeBoardRig, PICKUP_KINDS: [] }));
vi.mock('../../../src/game/ui/background', () => ({ screenBackground: vi.fn(() => ({ destroy() {} })) }));
const audio = vi.hoisted(() => ({ setVolumes: vi.fn(), setScreen: vi.fn(), pause: vi.fn(), resume: vi.fn(), died: vi.fn(), play: vi.fn() }));
vi.mock('../../../src/game/audio/engine', () => ({ getAudioEngine: () => audio }));
vi.mock('../../../src/game/audio/synth', () => ({ createSynth: () => ({ unlock() {}, setOn() {}, play() {}, buzz() {} }) }));
const feedback = { press() {}, release() {}, over() {}, out() {}, fire: (a: () => void) => a(), pop() {}, reject() {}, setDisabled() {}, destroy() {} };
vi.mock('../../../src/game/ui/feedback', () => ({ attachFeedback: () => feedback, feedbackOf: () => feedback }));

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); resetFakes(); });

type Pair = ReturnType<typeof mountPair>;
const first = (): Pair => mountPair({ newPlayer: true });
const named = (p: Pair, name: string) => p.hudH.objects.find(o => o.name === name);
const settle = (p: Pair): void => { for (let k = 0; k < 10 && p.hudH.delayed.length; k++) p.hudH.flush(); };

describe('ONB-R10 no pause', () => {
  it('ONB-R10 there is no pause button and the level bar stands in its place, also after a change of the D-pad', () => {
    const p = first(), later = mountPair();
    expect(named(p, 'pause-button')).toBeUndefined();
    expect(named(later, 'pause-button')).toBeDefined();
    const moved = d3(D3_RUN.levelBar.x - D3_RUN.levelBar.aloneX);
    const x = (q: Pair): number => named(q, 'level-badge')!.x;
    expect(x(later) - x(p)).toBeCloseTo(moved);
    p.session.updateSettings({ dpad: true });
    p.h.scene.game.events.emit('settings-closed');
    expect(x(later) - x(p)).toBeCloseTo(moved);
  });
  it.each(['KeyP', 'Space', 'Escape'] as const)('ONB-R10 %s does nothing while the run counts down, waits or plays', code => {
    const p = first();
    p.step();
    p.game.flowKey(code);
    expect(p.game.flow.status).toBe('countdown');
    for (let k = 0; p.game.flow.status === 'countdown' && k < 200; k++) p.step();
    p.game.flowKey(code);
    expect(p.game.flow.status).toBe('waiting');
    p.game.turn(0, -1);
    p.game.flowKey(code);
    expect(p.game.flow.status).toBe('playing');
    const later = mountPair();
    later.play();
    later.game.flowKey(code);
    expect(later.game.flow.status).toBe('paused');
  });
});

describe('ONB-R11 the app was left', () => {
  it.each([
    ['a hidden tab', (p: Pair) => { p.document.hidden = true; p.doc.emit('visibilitychange'); }],
    ['a lost focus', (p: Pair) => { p.browser.emit('blur'); }],
  ])('ONB-R11 %s pauses; back again there is only "Tap to continue", then the countdown', (_name, leave) => {
    const p = first();
    p.play();
    leave(p);
    expect(p.game.flow.status).toBe('paused');
    expect(p.ui.pause).toBeNull();
    expect(p.ui.resume).not.toBeNull();
    p.ui.resume!();
    expect(p.game.flow.status).toBe('countdown');
    expect(p.ui.resume).toBeNull();
    expect(p.ui.pause).toBeNull();
  });
  it('MEC-003 every later run opens the pause menu', () => {
    const p = mountPair();
    p.play();
    p.browser.emit('blur');
    expect(p.ui.resume).toBeNull();
    expect(p.ui.pause).not.toBeNull();
  });
});

describe('ONB-R9 R12 what the first run shows', () => {
  it('ONB-R9 the skill row stays hidden on a level that has energy', () => {
    const p = first(), snap = p.session.snapshot();
    vi.spyOn(p.session, 'snapshot').mockReturnValue({ ...snap, level: p.balance.energy.orbFromLevel + 1 });
    p.step();
    expect(named(p, 'skill-row')!.visible).toBe(false);
  });
  it.each([[true, false], [false, true]])('ONB-R9 new player %s: the first checkpoint says "Energy carries over": %s', (newPlayer, said) => {
    const p = mountPair({ newPlayer }); // it waits for the first swipe, so nothing ends the run
    const save = p.session.save();
    vi.spyOn(p.session, 'save').mockReturnValue({ ...save, unlockedCheckpoints: [4] });
    p.game.events.emit('sim-events', [{ type: 'levelUp', level: 10, biome: 2, biomeChanged: false, challenge: false, clearedLevelTimeMs: 1000 }]);
    const seen = new Set<string>();
    for (let k = 0; k < 400; k++) {
      p.step();
      seen.add(p.message());
    }
    expect([...seen].some(m => m.includes('L4'))).toBe(true);
    expect(seen.has('Energy carries over')).toBe(said);
  });
  it.each([[true, true], [false, false]])('ONB-R12 new player %s: Game Over offers only Results: %s', (newPlayer, only) => {
    const p = mountPair({ newPlayer });
    p.play();
    p.game.events.emit('sim-events', [{ type: 'died', cause: 'wall', x: 1, y: 1 }]);
    p.game.events.emit('run-over', { ...p.session.snapshot(), status: 'over', outcome: { won: false } } as SimSnapshot);
    settle(p);
    expect(p.ui.death!.onlyResults).toBe(only);
  });
});
