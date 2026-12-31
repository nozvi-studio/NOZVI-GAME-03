// AUD-R21 the running scene hands what it shows to the obstacle sounds, and ends them on pause, death and leaving.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SimSnapshot } from '../../../src/core';
import { mountPair } from '../../support/sceneContract';
import { resetFakes } from '../../support/sceneFakes';

vi.mock('phaser', async () => (await import('../../support/sceneFakes')).phaserStub());
vi.mock('../../../src/game/art/snakeRig', async () => ({ SnakeRig: (await import('../../support/sceneFakes')).FakeSnakeRig }));
vi.mock('../../../src/game/art/hazardRig', async () => ({ HazardRigLayer: (await import('../../support/sceneFakes')).FakeHazardRig }));
vi.mock('../../../src/game/art/boardRig', async () => ({ BoardRigLayer: (await import('../../support/sceneFakes')).FakeBoardRig, PICKUP_KINDS: [] }));
vi.mock('../../../src/game/ui/background', () => ({ screenBackground: vi.fn(() => ({ destroy() {} })) }));
vi.mock('../../../src/game/audio/engine', () => ({
  getAudioEngine: () => ({ setVolumes() {}, setScreen() {}, pause() {}, resume() {}, died() {}, play() {} }) }));
const heard = vi.hoisted((): string[] => []);
vi.mock('../../../src/game/audio/synth', () => ({ createSynth: () => ({ unlock() {}, setOn() {}, buzz() {},
  play: (name: string, variant?: string) => { heard.push(variant ? `${name}:${variant}` : name); }, stop: (name: string) => { heard.push(`-${name}`); } }) }));
const feedback = { press() {}, release() {}, over() {}, out() {}, fire: (a: () => void) => a(), pop() {}, reject() {}, setDisabled() {}, destroy() {} };
vi.mock('../../../src/game/ui/feedback', () => ({ attachFeedback: () => feedback, feedbackOf: () => feedback }));

afterEach(() => { heard.length = 0; vi.restoreAllMocks(); vi.unstubAllGlobals(); resetFakes(); });

/** A run in which the ring warns and a bomb shows 2 from now on. */
function warned() {
  const p = mountPair();
  p.play();
  const s = structuredClone(p.session.snapshot()) as SimSnapshot;
  const shown = { ...s, families: { ...s.families, shrink: { state: 'warn' as const, leftMs: 1500, cells: [] },
    bomb: [{ id: 1, x: 3, y: 3, state: 'count' as const, leftMs: 1500, area: [] }] } };
  p.script(() => shown);
  heard.length = 0;
  p.step(); p.step();
  return p;
}
const storm = (): string[] => heard.filter(n => n.includes('storm'));

describe('AUD-R21 obstacle sounds in the run', () => {
  it('a warning is heard once, however many frames show it', () => {
    warned();
    expect(storm()).toEqual(['stormWarn']);
  });
  it('a bomb ticks with the file of its digit', () => {
    warned();
    expect(heard.filter(n => n.includes('bomb'))).toEqual(['bombTick:2']);
  });
  it('the end of the run ends it', () => {
    const p = warned();
    p.game.flow.status = 'over';
    p.step();
    expect(storm()).toEqual(['stormWarn', '-stormWarn']);
  });
  it('the pause ends it', () => {
    const p = warned();
    p.click('pause-button');
    expect(p.game.flow.status).toBe('paused');
    p.step();
    expect(storm()).toEqual(['stormWarn', '-stormWarn']);
  });
  it('leaving the run ends it', () => {
    const p = warned();
    p.hud.events.emit('shutdown');
    expect(storm()).toEqual(['stormWarn', '-stormWarn']);
  });
});
