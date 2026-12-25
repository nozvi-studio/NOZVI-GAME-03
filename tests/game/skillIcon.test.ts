// RUN-LOOK-R5 R7 R8 the skill row in the new HUD family.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { D3_RUN, d3HudLayout } from '../../src/game/hud/d3HudLayout';
import { HUD_PART_SCALE, hudPartKey, hudPartSvg, type HudPart } from '../../src/game/hud/hudArt';
import type { SkillState, SkillView } from '../../src/game/hud/hudModel';
import { SKILL_PARTS, skillPartKey, type SkillPart } from '../../src/game/hud/skillArt';
import { SkillRow } from '../../src/game/hud/SkillRow';
import { skillRowView } from '../../src/game/hud/skillRowModel';
import { contrastRatio } from '../../src/game/render/biomePalette';
import { d3 } from '../../src/game/ui/layout';
import { TOKENS, toInt } from '../../src/game/uiTokens';
import type { SkillId } from '../../src/core';
import { loadBalance } from '../support/balance';
import { sceneHarness, type DrawObject } from '../support/scene';

vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } },
  Geom: { Rectangle: Object.assign(class { constructor(..._a: number[]) {} }, { Contains: () => false }) } } }));
afterEach(() => vi.unstubAllGlobals());
const b = loadBalance();
const COST: Record<SkillId, number> = { slowmo: 40, tailSnip: 30, shield: 50, mangoRain: 80 };

function fixture(id: SkillId = 'slowmo', reduced = false) {
  vi.stubGlobal('window', { matchMedia: () => ({ matches: reduced }) });
  const h = sceneHarness(), stopped: Record<string, unknown>[] = [];
  h.scene.tweens.add = (v: Record<string, unknown>) => { h.adds.push(v); return { stop: () => { stopped.push(v); } }; };
  for (const p of Object.keys(SKILL_PARTS) as SkillPart[]) for (const off of [false, true]) h.scene.textures.createCanvas(skillPartKey(p, off));
  const row = new SkillRow(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false), () => {}, b);
  const show = (state: SkillState, energy: number, o: Partial<SkillView> = {}): void => {
    const k: SkillView = { slot: 0, id, cost: COST[id], state, ring: null, charge: Math.min(1, energy / COST[id]), leftMs: 0, ...o };
    row.apply(skillRowView(11, energy, [k, null], b));
  };
  const seen = (p: HudPart): boolean => h.find('skill-0-visual').list.some(o => o.visible && o.texture === hudPartKey(p));
  const loops = () => h.adds.filter(a => a.repeat === -1 && !stopped.includes(a));
  const art = (): string[] => h.find('skill-0-icon').list.filter(o => o.visible && o.texture).map(o => o.texture);
  return { h, row, show, seen, loops, art };
}
const length = (h: ReturnType<typeof sceneHarness>, side: 'left' | 'right'): number => {
  const mid = d3(180), of = (o: DrawObject): boolean => (side === 'left' ? o.x < mid : o.x > mid);
  return h.objects.filter(o => /energyFill/.test(o.texture) && o.visible && o.crop && of(o)).reduce((n, o) => n + o.crop![2]!, 0) / HUD_PART_SCALE;
};

describe('RUN-LOOK-R5 energy rail', () => {
  it('each half grows from the centre to its own cost and is empty at zero', () => {
    const { h, show } = fixture('slowmo', true);
    show('off', 0);
    expect(length(h, 'left')).toBe(0);
    show('off', 20);
    expect(length(h, 'left')).toBeCloseTo(10 + 70 * 0.5);
    show('ready', 60);
    expect(length(h, 'left')).toBeCloseTo(80);
  });
  it('with one skill the other half stays empty at full energy', () => {
    const { h, show } = fixture('slowmo', true);
    show('ready', 100);
    expect(length(h, 'left')).toBeCloseTo(80);
    expect(length(h, 'right')).toBe(0);
  });
});

describe('RUN-LOOK-R7 two states', () => {
  it.each([['slowmo', ['slowmoBody']], ['tailSnip', ['scissors']], ['shield', ['shield']], ['mangoRain', ['mangoBig', 'mangoSmall', 'mangoSmall']]] as const)(
    '%s sleeps in a dark socket and wakes up in colour on a lit disc', (id, parts) => {
      const { show, seen, art } = fixture(id, true);
      show('off', 10);
      expect([seen('socketOff'), seen('socket'), seen('socketLit'), seen('socketGlow')]).toEqual([true, false, false, false]);
      expect(art().sort()).toEqual(parts.map(p => skillPartKey(p, true)).sort());
      show('ready', 100);
      expect([seen('socketOff'), seen('socket'), seen('socketLit'), seen('socketGlow')]).toEqual([false, true, true, true]);
      expect(art().sort()).toEqual(parts.map(p => skillPartKey(p, false)).sort());
    });
  it('the cost is readable on its plate in both states', () => {
    const F = TOKENS.d4run.family;
    for (const plate of F.cream) expect(contrastRatio(toInt(F.cost), toInt(plate))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(toInt(F.costOff), 0xb3a88f)).toBeGreaterThanOrEqual(4.5); // the muted plate at its middle
    expect(contrastRatio(toInt(F.timer), toInt(F.timerBg))).toBeGreaterThanOrEqual(4.5);
  });
  it('a picture that did not load leaves an empty socket, never a broken one', () => {
    const { h, row } = fixture('shield', true);
    h.scene.textures.exists = () => false;
    row.apply(skillRowView(11, 100, [{ slot: 0, id: 'shield', cost: 50, state: 'ready', ring: null, charge: 1, leftMs: 0 }, null], b));
    expect(h.find('skill-0-icon').list.filter(o => o.visible && o.texture)).toEqual([]);
    expect(h.find('skill-0-cost').text).toBe('50');
  });
  it('a picture that arrives late shows up while the skill stays in the same state', () => {
    const { h, show, art } = fixture('shield', true), exists = h.scene.textures.exists;
    h.scene.textures.exists = () => false;
    show('ready', 100);
    expect(art()).toEqual([]);
    h.scene.textures.exists = exists;
    show('ready', 100);
    expect(art()).toEqual([skillPartKey('shield', false)]);
  });
  it('a locked slot shows the padlock socket and its level', () => {
    const { h, row } = fixture();
    row.apply(skillRowView(4, 20, [null, null], b));
    expect(h.find('skill-1-visual').list.some(o => o.visible && o.texture === hudPartKey('socketLocked'))).toBe(true);
    expect(h.find('skill-1-unlock').visible).toBe(true);
    expect(h.find('skill-1-cost').visible).toBe(false);
  });
});

describe('RUN-LOOK-R7 empty slot', () => {
  it('an open slot without a skill has no plate: nothing to write on it', () => {
    const { h, row } = fixture();
    row.apply(skillRowView(12, 20, [null, null], b));
    const seen = h.find('skill-1-visual').list.filter(o => o.visible && o.texture).map(o => o.texture);
    expect(seen).toEqual([hudPartKey('socketEmpty')]);
    expect(hudPartSvg('socketEmpty')).not.toContain('url(#cream)');
    expect(hudPartSvg('socketLocked')).toContain('url(#cream)');
  });
});

describe('RUN-LOOK-R8 motion', () => {
  it('ready breathes until it is ready no more', () => {
    const { show, loops } = fixture();
    show('off', 10);
    expect(loops()).toHaveLength(0);
    show('ready', 60);
    expect(loops().length).toBeGreaterThan(0);
    show('ready', 70);
    const n = loops().length;
    show('ready', 80);
    expect(loops()).toHaveLength(n); // not restarted
    show('off', 10);
    expect(loops()).toHaveLength(0);
  });
  it('running shows the seconds and a ring that empties clockwise from the top', () => {
    const { h, show } = fixture();
    show('ready', 60);
    const arc = vi.spyOn(h.find('skill-0-ring'), 'arc');
    show('active', 20, { ring: 0.25, leftMs: 900 });
    expect(h.find('skill-0-timer').text).toBe('1s');
    const [, , r, from, to] = arc.mock.calls.at(-1)! as unknown as number[];
    expect(r).toBeCloseTo(d3(22));
    expect(from).toBeCloseTo(-Math.PI / 2);
    expect(to).toBeCloseTo(-Math.PI / 2 + Math.PI / 2);
  });
  it('the scissors draw one white slash when they cut, the other skills none', () => {
    const cut = fixture('tailSnip');
    cut.show('ready', 60);
    cut.row.cast(0);
    expect(cut.h.adds.filter(a => a.targets === cut.h.find('skill-0-slash'))).toHaveLength(1);
    const other = fixture('shield');
    other.show('ready', 60);
    other.row.cast(0);
    expect(other.h.adds.filter(a => a.targets === other.h.find('skill-0-slash'))).toHaveLength(0);
  });
  it('Reduce Motion: no loops and no slash, the states still change', () => {
    const { h, row, show, seen, loops } = fixture('tailSnip', true);
    show('ready', 60);
    row.cast(0);
    expect(loops()).toHaveLength(0);
    expect(h.adds.filter(a => a.targets === h.find('skill-0-slash'))).toHaveLength(0);
    expect(seen('socketLit')).toBe(true);
  });
  it('Reduce Motion switched on while a skill runs stops its loops at once and keeps the countdown', () => {
    const { h, row, show, loops } = fixture('mangoRain');
    show('active', 5, { ring: 0.5, leftMs: 3000 });
    expect(loops().length).toBeGreaterThan(0);
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    row.setReduced(true);
    expect(loops()).toHaveLength(0);
    show('active', 5, { ring: 0.3, leftMs: 1500 });
    expect(loops()).toHaveLength(0);
    expect(h.find('skill-0-timer').text).toBe('2s');
    row.setReduced(false);
    expect(loops().length).toBeGreaterThan(0);
  });
  it('Reduce Motion switched on mid-run also stops the low-energy pulse of the bolt', () => {
    const { h, row } = fixture(), kill = vi.spyOn(h.scene.tweens, 'killTweensOf'), bolt = h.find('energy-bolt');
    const low = (): void => row.apply(skillRowView(11, 10, [null, null], b), 0.1);
    const pulses = (): number => h.adds.filter(a => a.targets === bolt && a.repeat === -1).length;
    low();
    expect(pulses()).toBe(1);
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    kill.mockClear(); row.setReduced(true);
    expect(kill).toHaveBeenCalledWith(bolt);
    low();
    expect(pulses()).toBe(1);
  });
  it('place() moves a running slot with its ring and icon', () => {
    const { h, row, show } = fixture();
    show('active', 5, { ring: 0.5, leftMs: 3000 });
    const slot = h.find('skill-0'), y = slot.y, badge = h.find('energy').y;
    row.place(d3HudLayout(780, false));
    expect(slot.y - y).toBeCloseTo(d3(28));
    expect(h.find('energy').y - badge).toBeCloseTo(d3(28));
    const inside = h.find('skill-0-visual').list;
    expect(inside).toContain(h.find('skill-0-ring'));
    expect(inside).toContain(h.find('skill-0-icon'));
    expect(D3_RUN.skillRow.tile).toBe(62);
  });
});
