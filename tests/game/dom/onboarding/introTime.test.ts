// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { INTRO_CUES, INTRO_EGG, INTRO_S, introFrame } from '../../../../src/game/dom/onboarding/introTime';

const BASE = 502;
const at = (t: number) => introFrame(t);
const foot = (t: number): number => { const e = at(t).egg; return e.y - e.lift * e.h; };

describe('ONB-R5 intro poses', () => {
  it('ONB-R5 the egg is closed while the mango drops, then opens its lid and looks', () => {
    expect(at(.5).egg.lid).toBe(0);
    expect(at(.5).mango!.y).toBeLessThan(0);
    expect(at(1.5).egg.lid).toBeGreaterThan(.2);
    expect(at(1.5).egg.eyes).toBe(1);
    expect(at(1.5).alert!.scale).toBeGreaterThan(0);
    expect(at(.4).mango).toBeNull();
  });
  it('ONB-R5 the mango has landed at 0.95 s', () => {
    expect(at(.95).mango!.y).toBeCloseTo(BASE);
    expect(at(.95).mango!.sq).toBeCloseTo(.8);
  });
  it('ONB-R5 the block lands at 3.5 s and the ground quakes', () => {
    expect(at(3.2).block).toBeNull();
    expect(at(3.5).block).toMatchObject({ x: 254, y: BASE, face: 'angry' });
    expect(Math.hypot(at(3.51).quakeX, at(3.51).quakeY)).toBeGreaterThan(1);
    expect(Math.abs(at(3.9).quakeX)).toBe(0);
    expect(at(3.6).dust).not.toBeNull();
    expect(at(4.1).block!.face).toBe('wince');
  });
  it('ONB-R5 the egg jumps over the block and over the puff', () => {
    const overBlock = at(4), overPuff = at(5.36);
    expect(overBlock.egg.lift).toBeGreaterThan(.7);
    expect(Math.abs(overBlock.block!.x - overBlock.egg.x)).toBeLessThan(40);
    expect(overPuff.egg.lift).toBeGreaterThan(.9);
    expect(overPuff.puff!.x).toBeCloseTo(110);
    expect(overPuff.puff!.face).toBe('dazed');
  });
  it('ONB-R5 the mango is in the mouth just before the bite', () => {
    const f = at(6.94);
    expect(f.mango).toBeNull();
    expect(Math.abs(f.flying!.x - f.egg.x)).toBeLessThan(10);
    expect(f.flying!.scale).toBeLessThan(.5);
    expect(at(7.2).flying).toBeNull();
    expect(at(7.2).burst).not.toBeNull();
  });
  it('ONB-R5 at the end the egg stands in the middle with a closed lid, alone', () => {
    const f = at(INTRO_S);
    expect(f.egg.x).toBe(INTRO_EGG.x);
    expect(f.egg.y).toBe(INTRO_EGG.y);
    expect(f.egg.h).toBe(INTRO_EGG.h);
    expect(f.egg.lid).toBe(0);
    expect(f.egg.lift).toBe(0);
    expect([f.mango, f.block, f.puff, f.dust, f.alert, f.flying, f.burst]).toEqual([null, null, null, null, null, null, null]);
    expect(f.fade).toBe(0);
    expect(f.zoom).toBe(1);
    expect(f.glow).toBe(1);
  });
  it('ONB-R5 time is clamped, and a reused frame gives the same poses as a new one', () => {
    expect(at(99)).toEqual(at(INTRO_S));
    expect(at(-1)).toEqual(at(0));
    const reused = introFrame(5.36);
    /** Without the spare objects: they keep what the last moment wrote into them. */
    const poses = ({ spare: _, ...rest }: ReturnType<typeof at>): object => rest;
    for (const t of [1.5, 3.6, 7.2, 4]) expect(poses(introFrame(t, reused))).toEqual(poses(at(t)));
  });
  it('ONB-R5 the egg does not jump between two frames, apart from the snaps of the mockup', () => {
    const SNAPS = {
      chaseStarts: 2.75, scare: 3.5, firstJumpOff: 3.66, firstJumpDown: 4.42, secondJumpOff: 5.06, secondJumpDown: 5.66,
      biteSceneStarts: 6.45, jawsShut: 6.95,
    };
    const STEP = 1 / 60;
    const LIMIT = { x: 10, y: 6, h: 10, foot: 22, sx: .18, sy: .18, r: .1, lid: .11, lidR: .08 };
    const read = (t: number): Record<keyof typeof LIMIT, number> => ({ ...at(t).egg, foot: foot(t) });
    const found: string[] = [];
    for (let i = 0; (i + 1) * STEP <= INTRO_S; i++) {
      const a = i * STEP, b = (i + 1) * STEP;
      if (Object.values(SNAPS).some(s => a <= s + 1e-6 && b >= s - 1e-6)) continue;
      const p = read(a), q = read(b);
      for (const k of Object.keys(LIMIT) as (keyof typeof LIMIT)[]) {
        if (Math.abs(q[k] - p[k]) > LIMIT[k]) found.push(`${k} at ${a.toFixed(3)}: ${p[k].toFixed(3)} -> ${q[k].toFixed(3)}`);
      }
    }
    expect(found).toEqual([]);
  });
  it('ONB-R5 no part of the story is silent, and nothing but the main sounds is at full level (owner 2026-12-31)', () => {
    const times = [0.45, ...INTRO_CUES.map(c => c.at), INTRO_S];
    expect(Math.max(...times.slice(1).map((t, i) => t - times[i]!))).toBeLessThan(0.75);
    for (const c of INTRO_CUES) expect(c.gainDb ?? 0).toBeLessThanOrEqual(0);
  });
  it('ONB-R5 a hop sounds when the egg is on the ground', () => {
    for (const { at: when } of INTRO_CUES.filter(c => c.sound === 'tick')) expect(at(when).egg.lift, String(when)).toBeLessThan(0.02);
  });
  it('ONB-R5 the cues are in order, inside the intro, with the sounds of the game', () => {
    expect(INTRO_CUES.filter(c => c.gainDb === undefined).map(c => c.sound)) // the loud ones tell the story
      .toEqual(['golden', 'skinVoice', 'marbleBumper', 'land', 'marbleBumper', 'marbleBumper', 'marbleBumper', 'eat']);
    expect(INTRO_CUES.find(c => c.sound === 'skinVoice')!.variant).toBe('snake');
    const times = INTRO_CUES.map(c => c.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[0]).toBeGreaterThanOrEqual(0);
    expect(times.at(-1)).toBeLessThanOrEqual(INTRO_S);
  });
});
