import { describe, expect, it } from 'vitest';
import type { SimEvent, SimSnapshot } from '../../src/core';
import { ghostPose, ghostsFromEvents, livePickupPose, pickupItems } from '../../src/game/art/pickupRigModel';
import type { BoardRigPose } from '../../src/game/art/boardRigModel';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const snap = (over: Partial<SimSnapshot>): SimSnapshot =>
  ({ timeMs: 10_000, mango: null, orbs: [], rainMangoes: [], fixedTerrain: { name: null, cells: [] }, ...over }) as unknown as SimSnapshot;
const mango = (ageMs: number, totalMs = 8000, golden = false) => ({ x: 3, y: 4, golden, leftMs: totalMs - ageMs, totalMs, ageMs });
const track = (p: BoardRigPose, n: number) => p.tracks.find(t => t.track === n);

describe('ANIM-PICKUP-R1 items', () => {
  it('ANIM-PICKUP-R1 maps mango, golden, orbs and rain mangoes with their own life', () => {
    const items = pickupItems(snap({ mango: mango(1000, 4000, true), orbs: [{ x: 1, y: 1, leftMs: 6000 }], rainMangoes: [{ x: 2, y: 2, leftMs: 5000 }] }), b);
    expect(items).toEqual([
      { kind: 'golden', key: 'pk:golden:3,4', x: 3, y: 4, ageMs: 1000, lifeMs: 4000 },
      { kind: 'orb', key: 'pk:orb:1,1', x: 1, y: 1, ageMs: b.energy.orbLifeMs - 6000, lifeMs: b.energy.orbLifeMs },
      { kind: 'mango', key: 'pk:mango:2,2', x: 2, y: 2, ageMs: b.skills.mangoRain.mangoLifeMs - 5000, lifeMs: b.skills.mangoRain.mangoLifeMs },
    ]);
  });
});

describe('ANIM-PICKUP-R2 track 0', () => {
  it('ANIM-PICKUP-R2 plays appear for the first appearMs, then idle from frame 0; never track 1', () => {
    const [young] = pickupItems(snap({ mango: mango(200) }), b);
    expect(track(livePickupPose(young!, b), 0)).toMatchObject({ anim: 'appear', loop: false, timeSec: 0.2 });
    const [old] = pickupItems(snap({ mango: mango(400 + 2400 + 100) }), b);
    const t0 = track(livePickupPose(old!, b), 0)!;
    expect(t0.anim).toBe('idle'); expect(t0.timeSec).toBeCloseTo(0.1);
    expect(livePickupPose(old!, b).tracks.some(t => t.track === 1)).toBe(false);
  });
});

describe('ANIM-PICKUP-R3 urgency', () => {
  it('ANIM-PICKUP-R3 no urgent track before 30 % life left', () => {
    const [it0] = pickupItems(snap({ mango: mango(5000) }), b);
    expect(track(livePickupPose(it0!, b), 2)).toBeUndefined();
  });
  it('ANIM-PICKUP-R3 urgent on track 2 from 70 % age with a 0.15 s ramp-in', () => {
    const [it0] = pickupItems(snap({ mango: mango(5600 + 75) }), b);
    const t2 = track(livePickupPose(it0!, b), 2)!;
    expect(t2).toMatchObject({ anim: 'urgent', loop: true });
    expect(t2.timeSec).toBeCloseTo(0.075); expect(t2.alpha).toBeCloseTo(0.5);
  });
  it('ANIM-PICKUP-R3 orb adds urgent_blink on track 3 at 25 % left, same clock as track 2', () => {
    const life = b.energy.orbLifeMs;
    const [orb] = pickupItems(snap({ orbs: [{ x: 0, y: 0, leftMs: life * 0.2 }] }), b);
    const p = livePickupPose(orb!, b);
    expect(track(p, 3)!.anim).toBe('urgent_blink');
    expect(track(p, 3)!.timeSec).toBeCloseTo(track(p, 2)!.timeSec);
  });
});

describe('ANIM-PICKUP-R4 removal matrix', () => {
  const prevItems = pickupItems(snap({ mango: mango(7990), orbs: [{ x: 1, y: 1, leftMs: 10 }] }), b);
  it('ANIM-PICKUP-R4 rotted and orbExpired leave expire ghosts', () => {
    const ev: SimEvent[] = [{ type: 'rotted', x: 3, y: 4, leftRock: false }, { type: 'orbExpired', x: 1, y: 1 }];
    const { ghosts } = ghostsFromEvents(prevItems, ev, snap({}), 10_000);
    expect(ghosts.map(g => g.key)).toEqual(['ghost:pk:mango:3,4', 'ghost:pk:orb:1,1']);
  });
  it('ANIM-PICKUP-R4 eaten, stolen or displaced items leave no ghost', () => {
    const ev: SimEvent[] = [{ type: 'mangoStolen', x: 3, y: 4 }, { type: 'orbEaten', x: 1, y: 1, gained: 1 }];
    expect(ghostsFromEvents(prevItems, ev, snap({}), 10_000).ghosts).toEqual([]);
  });
  it('ANIM-PICKUP-R4 an orb evicted by a new terrain cell leaves no ghost', () => {
    const s = snap({ fixedTerrain: { name: null, cells: [{ x: 1, y: 1, kind: 'R', state: 'warn', leftMs: 2000 }] } });
    expect(ghostsFromEvents(prevItems, [{ type: 'orbExpired', x: 1, y: 1 }], s, 10_000).ghosts).toEqual([]);
  });
  it('ANIM-PICKUP-R4 boardResized before an expiry shifts the remembered cell', () => {
    const ev: SimEvent[] = [{ type: 'boardResized', cols: 13, rows: 13, offset: 1 }, { type: 'rotted', x: 4, y: 5, leftRock: false }];
    const { ghosts } = ghostsFromEvents(prevItems, ev, snap({}), 10_000);
    expect(ghosts[0]).toMatchObject({ x: 4, y: 5, key: 'ghost:pk:mango:4,5' });
  });
  it('ANIM-PICKUP-R4 ghost: expire mixed from idle over 0.2 s, urgent ramps out over 0.12 s, gone after expire', () => {
    const { ghosts } = ghostsFromEvents(prevItems, [{ type: 'rotted', x: 3, y: 4, leftRock: true }], snap({}), 10_000);
    const p = ghostPose(ghosts[0]!, 10_100, b)!;
    expect(track(p, 0)).toMatchObject({ anim: 'expire', loop: false, mixDurSec: 0.2 });
    expect(track(p, 0)!.mixSec).toBeCloseTo(0.1);
    expect(track(p, 2)!.alpha).toBeLessThan(1);
    expect(track(ghostPose(ghosts[0]!, 10_130, b)!, 2)).toBeUndefined();
    expect(ghostPose(ghosts[0]!, 10_600, b)).toBeNull();
  });
  it('ANIM-PICKUP-R4 an expire ghost key never collides with a new live pickup on the same cell', () => {
    const { ghosts } = ghostsFromEvents(prevItems, [{ type: 'rotted', x: 3, y: 4, leftRock: false }], snap({}), 10_000);
    const live = pickupItems(snap({ mango: mango(0) }), b)[0]!;
    expect(live).toMatchObject({ x: 3, y: 4 });
    expect(ghosts[0]!.key).not.toBe(live.key);
  });
  it('RIG-BOARD-R9 ANIM-PICKUP-R4 a ghost made before a boardResized in the same batch is shifted too', () => {
    const ev: SimEvent[] = [{ type: 'rotted', x: 3, y: 4, leftRock: false }, { type: 'boardResized', cols: 13, rows: 13, offset: 1 }];
    const { ghosts } = ghostsFromEvents(prevItems, ev, snap({}), 10_000);
    expect(ghosts[0]).toMatchObject({ x: 4, y: 5 });
    expect(ghosts[0]!.key.endsWith(':4,5')).toBe(true);
  });
});
