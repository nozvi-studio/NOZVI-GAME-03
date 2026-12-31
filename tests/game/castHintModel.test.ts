import { describe, expect, it } from 'vitest';
import { castHintPose, castHintShown } from '../../src/game/hud/castHintModel';
import { castHintPlacement, d3HudLayout, type R } from '../../src/game/hud/d3HudLayout';
import { skillRowView } from '../../src/game/hud/skillRowModel';
import type { SkillState, SkillView } from '../../src/game/hud/hudModel';
import { loadBalance } from '../support/balance';

const b = loadBalance();
const skill = (slot: 0 | 1, state: SkillState): SkillView =>
  ({ slot, id: slot === 0 ? 'slowmo' : 'tailSnip', cost: 40, state, ring: null, charge: 1, leftMs: 0 });
const row = (left: SkillState | null, right: SkillState | null = null, off = false) =>
  skillRowView(7, 40, [left && skill(0, left), right && skill(1, right)], b, off);

describe('ONB-R23 castHintShown', () => {
  const ready = row('ready');
  it('ONB-R23 shows while the snake moves and a double tap on the left half would cast', () => {
    expect(castHintShown(false, 'playing', ready, true, true, false)).toBe(true);
  });
  it('ONB-R23 HUD-SKILL-R5 with only the right slot filled the left half still casts it', () => {
    expect(castHintShown(false, 'playing', row(null, 'ready'), true, true, false)).toBe(true);
  });
  it.each([
    ['a skill was cast before', castHintShown(true, 'playing', ready, true, true, false)],
    ['no snapshot yet', castHintShown(false, 'playing', null, true, true, false)],
    ['the row is hidden (first run)', castHintShown(false, 'playing', row('ready', null, true), true, true, false)],
    ['not enough energy', castHintShown(false, 'playing', row('off'), true, true, false)],
    ['the skill is running', castHintShown(false, 'playing', row('active'), true, true, false)],
    ['no skill at all', castHintShown(false, 'playing', row(null), true, true, false)],
    ['only the right half can be paid for', castHintShown(false, 'playing', row('off', 'ready'), true, true, false)],
    ['no touch screen', castHintShown(false, 'playing', ready, false, true, false)],
    ['Show Hints off', castHintShown(false, 'playing', ready, true, false, false)],
    ['the D-pad is on', castHintShown(false, 'playing', ready, true, true, true)],
  ])('ONB-R23 hidden when %s', (_why, shown) => expect(shown).toBe(false));
  it.each(['ready', 'countdown', 'waiting', 'paused', 'over'] as const)('ONB-R23 hidden while the run is %s', status => {
    expect(castHintShown(false, status, ready, true, true, false)).toBe(false);
  });
});

describe('ONB-R23 castHintPose, the 1.5 s loop of the mockup', () => {
  const at = (ms: number) => castHintPose(ms, 1500);
  it('ONB-R23 the half glows from .55 to 1 at a quarter and back', () => {
    expect(at(0).glow).toBeCloseTo(0.55);
    expect(at(375).glow).toBeCloseTo(1);
    expect(at(1500).glow).toBeCloseTo(0.55);
  });
  it('ONB-R23 the hand presses twice: at 7% and 21%, lifted 12 px between and after', () => {
    for (const u of [0.07, 0.21]) { expect(at(u * 1500).lift).toBeCloseTo(0); expect(at(u * 1500).handScale).toBeCloseTo(0.9); }
    for (const u of [0, 0.14, 0.28, 0.6]) { expect(at(u * 1500).lift).toBeCloseTo(12); expect(at(u * 1500).handScale).toBeCloseTo(1); }
  });
  it('ONB-R23 a ring appears at 5%, is brightest at 8% and has grown to 1.25 and gone at 30%', () => {
    expect(at(0.05 * 1500).ringAlpha).toBeCloseTo(0);
    expect(at(0.08 * 1500).ringAlpha).toBeCloseTo(0.95);
    expect(at(0.05 * 1500).ringScale).toBeCloseTo(0.2);
    expect(at(0.3 * 1500).ringAlpha).toBeCloseTo(0);
    expect(at(0.3 * 1500).ringScale).toBeCloseTo(1.25);
    expect(at(0.9 * 1500).ringAlpha).toBe(0);
  });
  it('ONB-R23 the second ring follows .21 s later', () => {
    for (const ms of [90, 150, 400]) {
      expect(at(ms + 210).ring2Alpha).toBeCloseTo(at(ms).ringAlpha);
      expect(at(ms + 210).ring2Scale).toBeCloseTo(at(ms).ringScale);
    }
    expect(at(0).ring2Alpha).toBe(0);
  });
});

const overlap = (p: R, q: R): boolean => p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h;

describe('ONB-R23 castHintPlacement', () => {
  it.each([640, 700, 780, 800, 880])('ONB-R23 at %i nothing covers the board, leaves the canvas or meets the bubble', hm => {
    const l = d3HudLayout(hm, false), p = castHintPlacement(l);
    expect(p.side).toMatchObject({ x: 0, w: 180 });
    expect(p.side.y).toBeGreaterThan(l.board.y + l.board.h);
    expect(p.side.y + p.side.h).toBe(hm);
    // the widest bubble (316) at either end of where its text can put it
    const bubble: R = { x: 12, y: p.bubble.y, w: 336, h: p.bubble.h };
    for (const [name, r] of [['ring', p.ring], ['hand', p.handBox], ['bubble', bubble]] as const) {
      expect(r.y, name).toBeGreaterThanOrEqual(l.board.y + l.board.h);
      expect(r.y + r.h, name).toBeLessThanOrEqual(hm);
      expect(r.x, name).toBeGreaterThanOrEqual(0);
      expect(r.x + r.w, name).toBeLessThanOrEqual(360);
    }
    expect(overlap(p.ring, bubble)).toBe(false);
    expect(overlap(p.handBox, bubble)).toBe(false);
    expect(p.hand.y).toBeLessThan(p.bubble.y); // the order of the mockup: tap, hand, text
  });
  it('ONB-R23 at 780 it stands where the mockup has it', () => {
    const p = castHintPlacement(d3HudLayout(780, false));
    expect(p.side).toEqual({ x: 0, y: 520, w: 180, h: 260 });
    expect(p.tap).toEqual({ x: 92, y: 582 });
    expect(p.hand).toEqual({ x: 94, y: 580, w: 50, h: 62 });
    expect(p.bubble).toEqual({ cx: 120, y: 664, h: 52 });
  });
  it('ONB-R23 it does not depend on the D-pad or the pause button', () => {
    expect(castHintPlacement(d3HudLayout(640, true, false))).toEqual(castHintPlacement(d3HudLayout(640, false)));
  });
});
