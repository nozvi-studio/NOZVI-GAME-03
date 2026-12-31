import { afterEach, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { CastHint } from '../../src/game/hud/CastHint';
import { d3HudLayout } from '../../src/game/hud/d3HudLayout';
import { SWIPE_HAND_KEY } from '../../src/game/hud/hudIcons';
import { setLocale } from '../../src/game/i18n';
import { t } from '../../src/game/text';
import { d3 } from '../../src/game/ui/layout';
import { sceneHarness, type DrawObject } from '../support/scene';

vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } } } }));
afterEach(() => setLocale('en'));

const make = (hm = 780) => {
  const h = sceneHarness(), hint = new CastHint(h.scene as unknown as Phaser.Scene, d3HudLayout(hm, false));
  return { h, hint };
};
const commands = (objects: DrawObject[]): number => objects.reduce((n, o) => n + o.commands.length, 0);

it('ONB-R23 one hidden container with the lit half, two rings, the hand and the bubble with its text', () => {
  const { h } = make(), root = h.find('cast-hint');
  expect(root.visible).toBe(false);
  expect(root.list.map(o => o.name)).toEqual(
    ['cast-hint-side', 'cast-hint-ring', 'cast-hint-ring', 'cast-hint-hand', 'cast-hint-bubble', 'cast-hint-text']);
  expect(h.find('cast-hint-text').text).toBe(t('hud.castHint'));
});
it('ONB-R23 made once: nothing is created or drawn again while it runs', () => {
  const { h, hint } = make();
  const made = h.objects.length, drawn = commands(h.objects);
  hint.show(true);
  for (let ms = 0; ms < 4000; ms += 16) hint.tick(ms);
  hint.show(false); hint.show(true); hint.tick(5000);
  hint.relabel();
  expect(h.objects).toHaveLength(made);
  expect(commands(h.objects)).toBe(drawn);
});
it('HUD-SKILL-R4 nothing in it takes a tap', () => {
  const { h } = make();
  expect(h.objects.filter(o => o.input !== null)).toEqual([]);
});
it('ONB-R23 the loop starts when it appears, and again the next time', () => {
  const { h, hint } = make(), side = h.find('cast-hint-side');
  hint.show(true); hint.tick(10_000);
  expect(side.alpha).toBeCloseTo(0.55);
  hint.tick(10_375);
  expect(side.alpha).toBeCloseTo(1);
  hint.show(false); hint.show(true); hint.tick(20_000);
  expect(side.alpha).toBeCloseTo(0.55);
});
it('ONB-R23 a hand picture that arrives late appears then', () => {
  const { h, hint } = make(), hand = h.find('cast-hint-hand');
  hint.show(true); hint.tick(0);
  expect(hand.visible).toBe(false);
  h.scene.textures.createCanvas(SWIPE_HAND_KEY);
  hint.tick(16);
  expect(hand.visible).toBe(true); expect(hand.texture).toBe(SWIPE_HAND_KEY);
});
it('ONB-R23 a long text shrinks to the bubble and the bubble stays on the canvas', () => {
  const h = sceneHarness(), add = h.scene.add.text;
  const sizes: string[] = [];
  h.scene.add.text = (x: number, y: number, text: string) => {
    const o = add(x, y, text);
    o.setFontSize = (s: unknown) => { sizes.push(String(s)); o.width = d3(270); return o; };
    o.setText = (v: string) => { o.text = v; o.width = d3(400); return o; };
    return o;
  };
  new CastHint(h.scene as unknown as Phaser.Scene, d3HudLayout(640, false));
  expect(sizes).toHaveLength(1);
  const label = h.find('cast-hint-text'), w = label.width + d3(42);
  expect(label.x - w / 2).toBeGreaterThanOrEqual(d3(12));
  expect(label.x + w / 2).toBeLessThanOrEqual(d3(348));
});
it('ONB-R23 a language changed in Settings is read again', () => {
  const { h, hint } = make();
  setLocale('vi');
  hint.relabel();
  expect(h.find('cast-hint-text').text).toBe(t('hud.castHint'));
});
