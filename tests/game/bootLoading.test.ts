import Phaser from 'phaser';
import { afterEach, expect, it, vi } from 'vitest';
import json from '../../config/balance.json';
import { parseBalance } from '../../src/core';
import { BootScene } from '../../src/game/scenes/BootScene';
import { loadingLayout, mangoX } from '../../src/game/ui/loadingLayout';
import { HEIGHT, WIDTH } from '../../src/game/layout';
import { setDisplaySettings } from '../../src/game/render/palette';
import { t } from '../../src/game/text';
import { defaultSave, defaultSettings, SAVE_KEY } from '../../src/meta';
import { DrawObject, Signals, sceneHarness } from '../support/scene';

vi.mock('phaser', () => ({ default: { WEBGL: 2, Scene: class {} } }));
afterEach(() => { vi.unstubAllGlobals(); setDisplaySettings(null); });

const flush = () => new Promise(r => setTimeout(r, 0));

function makeBoot(opts: { rigCached?: boolean; reducedMotion?: boolean; completeTimes?: number; missing?: string[] } = {}) {
  const data = { ...defaultSave(), settings: { ...defaultSettings(), reducedMotion: opts.reducedMotion ?? false } };
  vi.stubGlobal('window', { localStorage: { getItem: (k: string) => k === SAVE_KEY ? JSON.stringify({ version: 6, data }) : null } });
  const h = sceneHarness();
  const loader = Object.assign(new Signals(), {
    image: vi.fn(), svg: vi.fn(), rigby: vi.fn(),
    start: () => { for (let i = 0; i < (opts.completeTimes ?? 0); i++) loader.emit('complete'); },
  });
  const rigs: DrawObject[] = [];
  const rigby = vi.fn((x: number, y: number) => { const o = new DrawObject().setPosition(x, y).setName('rig'); rigs.push(o); return o; });
  const started: string[] = [];
  const scene = new BootScene();
  Object.assign(scene, h.scene, {
    add: { ...h.scene.add, rigby },
    // stage-1 images are in the texture cache unless the test marks them as failed
    textures: { ...h.scene.textures, exists: (k: string) => (['loading-bg', 'loading-logo', 'loading-mango'].includes(k) && !(opts.missing ?? []).includes(k)) || h.scene.textures.exists(k) },
    load: loader,
    cache: { custom: { rigby2d: { get: (k: string) => (opts.rigCached ?? true) && k === 'rig/mango' ? {} : undefined } } },
    cameras: { main: { setBackgroundColor: vi.fn(), once: (_e: string, fn: () => void) => { fn(); }, fadeOut: vi.fn(), fadeIn: vi.fn() } },
    game: { renderer: { type: Phaser.WEBGL } },
    scene: { start: (k: string) => started.push(k), launch() {} },
  });
  return { scene, loader, rigby, rigs, started, h };
}

const cfg = parseBalance(structuredClone(json)).ui.loading;
const layout = () => loadingLayout(WIDTH, HEIGHT, cfg);

it('LOAD-R1 bar and label follow stage 2 progress', () => {
  const { scene, loader, h } = makeBoot();
  scene.create();
  loader.emit('progress', 0.5);
  scene.update(0, cfg.minShowMs); // LOAD-R10 the minimum show time has passed
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 50 }))).toBe(true);
  const fill = h.find('loading-bar-fill');
  expect(fill.crop?.[2]).toBeGreaterThan(0);
});

it('LOAD-R5 mango sits on the fill edge', () => {
  const { scene, loader, rigs } = makeBoot();
  scene.create();
  loader.emit('progress', 0.5);
  scene.update(0, cfg.minShowMs);
  expect(rigs[0].x).toBeCloseTo(mangoX(layout().bar, 0.5));
});

it('LOAD-R6 static mango without a cached rig', () => {
  const { scene, rigby, h } = makeBoot({ rigCached: false });
  scene.create();
  expect(rigby).not.toHaveBeenCalled();
  expect(h.find('loading-mango')).toBeDefined();
});

it('LOAD-R6 static mango when in-game Reduce Motion is on', () => {
  const { scene, rigby, h } = makeBoot({ reducedMotion: true });
  scene.create();
  expect(rigby).not.toHaveBeenCalled();
  expect(h.find('loading-mango')).toBeDefined();
});

it('LOAD-R8 leaves once when stage 2 has nothing to load', async () => {
  const { scene, started, h } = makeBoot({ completeTimes: 2 });
  scene.create();
  scene.update(0, cfg.minShowMs);
  scene.update(0, 16);
  await flush();
  h.flush();
  expect(started).toEqual(['Home']);
});

it('LOAD-R10 the bar never runs ahead of the minimum show time', () => {
  const { scene, loader, h } = makeBoot();
  scene.create();
  loader.emit('progress', 1);
  scene.update(0, cfg.minShowMs / 2);
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 50 }))).toBe(true);
});

it('LOAD-R10 leaves only after both the real load and the minimum show time', async () => {
  const { scene, started, h } = makeBoot({ completeTimes: 1 });
  scene.create();
  scene.update(0, cfg.minShowMs / 2);
  await flush(); h.flush();
  expect(started).toEqual([]);
  scene.update(0, cfg.minShowMs / 2);
  await flush(); h.flush();
  expect(started).toEqual(['Home']);
});

it('LOAD-R10 a slow real load holds the bar at the real progress', () => {
  const { scene, loader, h } = makeBoot();
  scene.create();
  loader.emit('progress', 0.3);
  scene.update(0, cfg.minShowMs * 2);
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 30 }))).toBe(true);
});

it('LOAD-R2 a failed stage-1 image draws nothing instead of the missing-texture box', () => {
  const { scene, h } = makeBoot({ missing: ['loading-bg', 'loading-logo', 'loading-mango'], rigCached: false });
  scene.create();
  expect(h.objects.some(o => ['loading-bg', 'loading-logo', 'loading-mango'].includes(o.name))).toBe(false);
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 0 }))).toBe(true);
});
