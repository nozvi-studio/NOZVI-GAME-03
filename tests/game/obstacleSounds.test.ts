// AUD-R21 what is heard of bomb, storm ring and hedge: a warning, then the thing itself.
import { beforeEach, describe, expect, it } from 'vitest';
import type { BombView, ShrinkView, SimEvent, SimSnapshot } from '../../src/core';
import raw from '../../config/balance.json';
import terrain from '../../config/terrain.json';
import { withTerrain } from '../../src/core/fixedTerrain';
import { createSimInternal } from '../../src/core/simInternal';
import { parseGameBalance } from '../../src/game/config/gameBalance';
import { ObstacleSounds } from '../../src/game/hud/ObstacleSounds';
import { mapJuice } from '../../src/game/juice/juiceMap';
import { loadBalance } from '../support/balance';

const balance = loadBalance();
let heard: string[] = [], sounds: ObstacleSounds;
beforeEach(() => {
  heard = [];
  sounds = new ObstacleSounds({
    play: (name, variant) => { heard.push(variant ? `${name}:${variant}` : name); },
    stop: name => { heard.push(`-${name}`); },
  }, balance.audio.nearCells);
});
const take = (): string[] => heard.splice(0);
interface Board { bombs?: Pick<BombView, 'id' | 'state' | 'leftMs'>[]; storm?: ShrinkView['state']; hedges?: string[] }
function show({ bombs = [], storm, hedges = [] }: Board, status: 'playing' | 'paused' | 'countdown' | 'waiting' | 'over' = 'playing'): string[] {
  const shrink = storm ? { state: storm, leftMs: 1, cells: [] } : null;
  sounds.update({ snake: [{ x: 0, y: 0 }], families: { bomb: bombs, shrink, gate: [], spike: [], coconut: [] }, hazards: hedges.map(state => ({ type: 'maze', state })) } as unknown as SimSnapshot, status);
  return take();
}
const bomb = (leftMs: number, id = 1) => ({ id, state: 'count' as const, leftMs });

describe('AUD-R21 bomb', () => {
  it('ticks once for each digit it shows, and not while it only warns', () => {
    expect(show({ bombs: [{ id: 1, state: 'warn', leftMs: 900 }] })).toEqual([]);
    const seen = [3000, 2990, 2001, 2000, 1500, 1000, 400, 16].map(ms => show({ bombs: [bomb(ms)] }));
    expect(seen).toEqual([['bombTick:3'], [], [], ['bombTick:2'], [], ['bombTick:1'], [], []]);
  });
  it('goes quiet at once when a Shield defuses it', () => {
    show({ bombs: [bomb(2000)] });
    expect(show({})).toEqual(['-bombTick']);
    expect(show({})).toEqual([]);
  });
  it('a late bomb that blows up does not cut the ticks of the next one', () => {
    show({ bombs: [bomb(400, 1), bomb(3000, 2)] });
    expect(show({ bombs: [{ id: 1, state: 'active', leftMs: 100 }, bomb(2900, 2)] })).toEqual([]);
    expect(show({})).toEqual(['-bombTick']);
  });
  it('a bomb of the next cycle ticks again', () => {
    show({ bombs: [bomb(1000)] });
    show({ bombs: [{ id: 1, state: 'active', leftMs: 100 }] });
    show({});
    expect(show({ bombs: [bomb(3000)] })).toEqual(['bombTick:3']);
  });
  it('the blast comes from the event of the rules', () => {
    const ctx = { balance, sound: true, haptics: true, shieldSlot: null, head: null };
    expect(mapJuice({ type: 'bombBlast', x: 1, y: 1, cells: [] }, ctx).sounds).toEqual(['bombBlast']);
  });
});

describe('AUD-R21 storm ring', () => {
  it('knocks once while it warns and closes with its own sound', () => {
    expect([show({ storm: 'warn' }), show({ storm: 'warn' }), show({ storm: 'closed' }), show({ storm: 'closed' }), show({ storm: 'fade' }), show({})])
      .toEqual([['stormWarn'], [], ['-stormWarn', 'stormClose'], [], [], []]);
  });
  it('a level that clears the board ends the warning without a close', () => {
    show({ storm: 'warn' });
    expect(show({ storm: 'fade' })).toEqual(['-stormWarn']);
  });
});

describe('AUD-R21 hedge', () => {
  it('warns once per hedge, also while another one stands', () => {
    expect([show({ hedges: ['warn'] }), show({ hedges: ['warn'] }), show({ hedges: ['solid'] }), show({ hedges: ['crumble', 'warn'] })])
      .toEqual([['hedgeWarn'], [], ['-hedgeWarn'], ['hedgeWarn']]);
  });
  it('rises with its own sound; the other landings keep theirs', () => {
    const ctx = { balance, sound: true, haptics: true, shieldSlot: null, head: null };
    expect(mapJuice({ type: 'landed', hazardType: 'maze' }, ctx).sounds).toEqual(['hedgeUp']);
    expect(mapJuice({ type: 'landed', hazardType: 'rock' }, ctx).sounds).toEqual(['land']);
  });
});

describe('AUD-R21 the run stops', () => {
  const ALL = { bombs: [bomb(2500)], storm: 'warn' as const, hedges: ['warn'] };
  it.each(['paused', 'over'] as const)('every warning ends when the run is %s, once', status => {
    show(ALL);
    expect(show(ALL, status).sort()).toEqual(['-bombTick', '-hedgeWarn', '-stormWarn']);
    expect(show(ALL, status)).toEqual([]);
  });
  it('a warning that is there from the start (checkpoint of level 26) waits for the countdown and the first move', () => {
    expect([show(ALL, 'countdown'), show(ALL, 'waiting')]).toEqual([[], []]);
    expect(show(ALL)).toEqual(['bombTick:3', 'stormWarn', 'hedgeWarn']);
  });
  it('after a pause nothing is told twice, the next digit is heard', () => {
    show(ALL); show(ALL, 'paused');
    expect(show(ALL, 'countdown')).toEqual([]);
    expect(show(ALL)).toEqual([]);
    expect(show({ ...ALL, bombs: [bomb(1990)] })).toEqual(['bombTick:2']);
  });
  it('a run without a warning has nothing to end', () => {
    show({});
    expect(show({}, 'paused')).toEqual([]);
    sounds.destroy();
    expect(take()).toEqual([]);
  });
  it('leaving the run ends every warning', () => {
    show(ALL);
    sounds.destroy();
    expect(take().sort()).toEqual(['-bombTick', '-hedgeWarn', '-stormWarn']);
  });
});

it('AUD-R21 one round of level 30 sounds as the owner heard it on the listening page', () => {
  const shipped = withTerrain(parseGameBalance(structuredClone(raw)), structuredClone(terrain)); // as BootScene builds it
  const sim = createSimInternal(shipped, 5, { startLevel: 30 }, { directorEnabled: false, freezeSnake: true });
  const got: [string, number][] = [], ctx = { balance, sound: true, haptics: true, shieldSlot: null, head: null }, FRAME = 20;
  for (let ms = FRAME; ms <= 28_700; ms += FRAME) {
    sim.advance(FRAME);
    for (const e of sim.drainEvents() as SimEvent[]) heard.push(...mapJuice(e, ctx).sounds);
    sounds.update(sim.snapshot(), 'playing');
    for (const name of take()) if (/^(bomb|storm|hedge|land)/.test(name)) got.push([name, Math.round(ms / 100) / 10]);
  }
  expect(got).toEqual([
    ['hedgeWarn', 0], ['hedgeUp', 2.6], ['stormWarn', 5.8], ['hedgeWarn', 7.2], ['stormClose', 7.8], ['hedgeUp', 9.8],
    ['hedgeWarn', 14.4], ['hedgeUp', 17], ['bombTick:3', 20.4], ['bombTick:2', 21.4], ['hedgeWarn', 21.6], ['bombTick:1', 22.4],
    ['bombBlast', 23.4], ['bombTick:3', 24], ['hedgeUp', 24.2], ['bombTick:2', 25], ['bombTick:1', 26], ['bombBlast', 27],
  ]);
});
