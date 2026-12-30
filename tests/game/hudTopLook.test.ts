// RUN-LOOK-R4 R5 R11 the top row in the new HUD family.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { HudTop } from '../../src/game/hud/HudTop';
import { D3_RUN, d3HudLayout } from '../../src/game/hud/d3HudLayout';
import { HUD_PART_SCALE, hudPartKey, type HudPart } from '../../src/game/hud/hudArt';
import { hudView, type HudSnap } from '../../src/game/hud/hudModel';
import type { BarMode } from '../../src/game/hud/topBarModel';
import { t } from '../../src/game/text';
import { d3 } from '../../src/game/ui/layout';
import { loadBalance } from '../support/balance';
import { sceneHarness, type DrawObject } from '../support/scene';

vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  Geom: { Rectangle: Object.assign(class { constructor(..._a: number[]) {} }, { Contains: () => false }) } } }));
afterEach(() => vi.unstubAllGlobals());
const b = loadBalance();
const PROGRESS: BarMode = { mode: 'progress' };
const message = (text: string): BarMode => ({ mode: 'message', msg: { text, icon: 'up', tone: 'gold' } });

function fixture(hm = 640) {
  const h = sceneHarness();
  h.scene.tweens.add = (v: Record<string, unknown>) => { if (v.repeat !== -1) (v.onComplete as (() => void) | undefined)?.(); return { stop: () => {} }; }; // values jump
  const top = new HudTop(h.scene as unknown as Phaser.Scene, d3HudLayout(hm, false), () => {});
  const show = (o: Partial<HudSnap> = {}, bar: BarMode = PROGRESS): void => {
    const s = { level: 7, biome: 2, challenge: false, progress: 3, need: 6, score: 44, energy: 35, energyMax: 100, rampActive: false, rampMangoesLeft: 0,
      startLevel: 1, skills: [null, null], ...o } as unknown as HudSnap;
    top.apply(hudView(s, b, t), bar, false, true);
  };
  const part = (p: HudPart): DrawObject => h.objects.find(x => x.texture === hudPartKey(p))!;
  return { h, top, show, part };
}

describe('RUN-LOOK-R4 top row', () => {
  it('pause, bar, badge, star and score pill are the rasterised family parts, on their places', () => {
    const { h, part, show } = fixture();
    show();
    const l = d3HudLayout(640, false);
    expect(part('pauseBars')).toBeDefined();
    expect(part('pauseDisc')).toBeDefined();
    expect(part('levelBadge')).toBeDefined();
    expect(h.find('level-badge').x).toBeCloseTo(d3(l.levelBar.x + 25));
    expect(part('levelPill').x).toBeCloseTo(d3(l.levelBar.x + l.levelBar.w - 89));
    expect(part('scorePill').x).toBeCloseTo(d3(l.score.x + l.score.w - 41));
    expect(part('scoreStar').x).toBeLessThan(part('scorePill').x);
  });
  it('the fill grows with the mangoes and is not there at zero', () => {
    const { h, part, show } = fixture();
    const shown = (): number => h.objects.filter(o => o.texture === hudPartKey('levelFill') && o.visible)
      .reduce((sum, o) => sum + o.crop![2]!, 0) / HUD_PART_SCALE;
    show({ progress: 0 });
    expect(shown()).toBe(0);
    show({ progress: 3 });
    expect(shown()).toBeCloseTo(154 * (0.14 + 0.86 * 0.5));
    show({ progress: 5, need: 5 });
    expect(shown()).toBeCloseTo(154);
    expect(part('levelFill')).toBeDefined();
  });
});

describe('RUN-LOOK-R5 same behaviour', () => {
  it('a message has at least the text lane of the bar before RUN-LOOK (153 px): no language gets less room', () => {
    const L = D3_RUN.levelBar;
    expect(L.w - 2 * L.padX - L.msgIcon - L.msgGap).toBeGreaterThanOrEqual(153);
    expect(L.msgMinFont).toBe(14);
  });
  it('MAX stands in the middle of the bar right of the badge, a count at its end', () => {
    const { h, show } = fixture(), L = D3_RUN.levelBar, label = h.find('quota-label');
    show();
    expect(label.x).toBeCloseTo(d3(L.x + L.labelRight));
    show({ level: b.level.maxLevel });
    expect(label.text).toBe(label.text.toUpperCase());
    expect(label.x - label.width / 2).toBeCloseTo(d3(L.x + L.maxCenter));
  });
  it('a message hides the badge and spans the whole bar', () => {
    const { h, part, show } = fixture();
    show({}, message('Level 12!'));
    const r = d3HudLayout(640, false).levelBar;
    expect(h.find('level-badge').visible).toBe(false);
    expect(part('levelPill').visible).toBe(false);
    const widths = h.find('bar-message-pill').commands.filter(c => c[0] === 'fillRoundedRect').map(c => c[3] as number);
    expect(Math.max(...widths)).toBeCloseTo(d3(r.w));
    show();
    expect(h.find('level-badge').visible).toBe(true);
    expect(h.find('bar-message-pill').visible).toBe(false);
  });
  it('a challenge level and the last level carry the star pip', () => {
    const { h, show } = fixture();
    show();
    expect(h.find('level-pip').visible).toBe(false);
    show({ challenge: true });
    expect(h.find('level-pip').visible).toBe(true);
    expect(h.find('level-pip').y).toBeLessThan(h.find('level').y);
  });
  it('RUN-LOOK-R11 an unchanged frame touches no picture and no text', () => {
    const { h, show } = fixture();
    show();
    const spies = h.objects.flatMap(o => [vi.spyOn(o, 'setTexture'), vi.spyOn(o, 'setText'), vi.spyOn(o, 'clear'), vi.spyOn(o, 'setCrop')]);
    show();
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
  it('a score wider than its lane shrinks to fit and grows back', () => {
    const { h, show } = fixture();
    const score = h.find('score'), sizes: string[] = [];
    let font = d3(17.5);
    score.setFontSize = (v: unknown) => { sizes.push(String(v)); font = parseFloat(String(v)); score.width = score.text.length * font * 0.6; return score; };
    const setText = score.setText.bind(score);
    score.setText = (v: string) => { setText(v); score.width = v.length * font * 0.6; return score; };
    show({ score: 9_999_900 });
    expect(score.text).toBe('9999.9k');
    expect(score.width).toBeLessThanOrEqual(d3(54) + 0.5);
    show({ score: 5 });
    expect(font).toBeCloseTo(d3(17.5));
    expect(sizes.length).toBeLessThanOrEqual(3);
  });
  it('place() moves every part to the new layout', () => {
    const { h, top, show } = fixture();
    show();
    const parts = h.objects.filter(o => o.texture.startsWith('hud-part-') && !['hud-part-pauseDisc', 'hud-part-pauseBars'].includes(o.texture));
    const before = parts.map(o => o.y), badge = h.find('level-badge').y, pause = h.find('pause-button').y;
    top.place(d3HudLayout(780, false));
    const dy = d3(22), inBadge = new Set(h.find('level-badge').list);
    for (const [i, o] of parts.entries()) if (!inBadge.has(o)) expect(o.y - before[i]!, o.texture).toBeCloseTo(dy);
    expect(h.find('level-badge').y - badge).toBeCloseTo(dy);
    expect(h.find('pause-button').y - pause).toBeCloseTo(dy);
  });
});
