import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import json from '../../config/balance.json';
import { parseBalance } from '../../src/core';
import { loadingLayout, mangoX } from '../../src/game/ui/loadingLayout';
import { HEIGHT, WIDTH } from '../../src/game/layout';
import { setDisplaySettings } from '../../src/game/render/palette';
import { t } from '../../src/game/text';
import { defaultSettings } from '../../src/meta';
import { makeBoot } from '../support/boot';
import { flush } from '../support/fakeAssets';

vi.mock('phaser', () => ({ default: { WEBGL: 2, Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } } } }));
vi.mock('../../src/game/assets/gameAssets', async () => ({ installGameAssets: (await import('../support/fakeAssets')).installFakeAssets }));
afterEach(() => { vi.unstubAllGlobals(); setDisplaySettings(null); });

const cfg = parseBalance(structuredClone(json)).ui.loading;
const layout = () => loadingLayout(WIDTH, HEIGHT, cfg);
/** Boot with the loading screen on. */
async function shown(opts: Parameters<typeof makeBoot>[0] = {}) {
  const b = makeBoot(opts);
  b.scene.create();
  await b.assets.land('loading');
  return b;
}

it('LOAD-R1 ASSET-R4 the loading files come first, then Home, then the run; the skin loader starts after Home', async () => {
  const { scene, assets } = makeBoot();
  scene.create();
  expect(assets.asked).toEqual(['loading']);
  await assets.land('loading');
  expect(assets.asked).toEqual(['loading', 'home']);
  await assets.land('home');
  expect(assets.asked).toEqual(['loading', 'home', '(serve skins)', 'run']);
});

it('LOAD-R1 nothing is drawn before the loading files are in', async () => {
  const { scene, assets, h } = makeBoot();
  scene.create();
  scene.update(0, 16);
  expect(h.objects).toHaveLength(0);
  await assets.land('loading');
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 0 }))).toBe(true);
});

it('LOAD-R1 bar and label follow the real progress', async () => {
  const { scene, assets, h } = await shown();
  assets.value = 0.5;
  scene.update(0, cfg.minShowMs); // LOAD-R10 the minimum show time has passed
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 50 }))).toBe(true);
  expect(h.find('loading-bar-fill').crop?.[2]).toBeGreaterThan(0);
  expect(assets.covered).toEqual(['loading', 'home', 'run']); // ASSET-R4 everything Boot waits for
});

it('LOAD-R5 mango sits on the fill edge', async () => {
  const { scene, assets, rigs } = await shown();
  assets.value = 0.5;
  scene.update(0, cfg.minShowMs);
  expect(rigs[0].x).toBeCloseTo(mangoX(layout().bar, 0.5));
});

it('LOAD-R6 static mango without a cached rig', async () => {
  const { rigby, h } = await shown({ rigCached: false });
  expect(rigby).not.toHaveBeenCalled();
  expect(h.find('item/mango')).toBeDefined();
});

it('LOAD-R6 static mango when in-game Reduce Motion is on', async () => {
  const { rigby, h } = await shown({ save: { settings: { ...defaultSettings(), reducedMotion: true } } });
  expect(rigby).not.toHaveBeenCalled();
  expect(h.find('item/mango')).toBeDefined();
});

it('LOAD-R8 leaves once', async () => {
  const { scene, started, h, finish } = makeBoot();
  scene.create();
  await finish();
  scene.update(0, 16);
  await flush(); h.flush();
  expect(started).toEqual(['Home']);
});

it('LOAD-R8 an error while loading is reported and the player still reaches Home', async () => {
  const report = vi.fn();
  vi.stubGlobal('reportError', report);
  const { scene, assets, serveSkins, started, h } = makeBoot();
  serveSkins.mockImplementation(() => { throw new Error('boom'); });
  scene.create();
  await assets.land('loading', 'home');
  await flush(); h.flush();
  expect(report).toHaveBeenCalledWith(expect.objectContaining({ message: 'boom' }));
  expect(started).toEqual(['Home']);
});

it('ASSET-R2 the loader scene comes before Boot: Boot uses its loader at once', () => {
  expect(readFileSync('src/game/main.ts', 'utf8')).toMatch(/scene: \[RigLoaderScene, BootScene,/);
});

it('LOAD-R10 the bar never runs ahead of the minimum show time', async () => {
  const { scene, assets, h } = await shown();
  assets.value = 1;
  scene.update(0, cfg.minShowMs / 2);
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 50 }))).toBe(true);
});

it('LOAD-R10 leaves only after both the real load and the minimum show time', async () => {
  const { scene, started, h, finish } = makeBoot();
  scene.create();
  await finish(cfg.minShowMs / 2);
  expect(started).toEqual([]);
  scene.update(0, cfg.minShowMs / 2);
  await flush(); h.flush();
  expect(started).toEqual(['Home']);
});

it('LOAD-R10 a slow real load holds the bar at the real progress, and Boot stays', async () => {
  const { scene, assets, started, h } = await shown();
  assets.value = 0.3;
  scene.update(0, cfg.minShowMs * 2);
  await flush(); h.flush();
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 30 }))).toBe(true);
  expect(started).toEqual([]);
});

it('LOAD-R2 a failed loading image draws nothing instead of the missing-texture box', async () => {
  const { h } = await shown({ missing: ['loading-bg', 'loading-logo', 'item/mango'], rigCached: false });
  expect(h.objects.some(o => ['loading-bg', 'loading-logo', 'item/mango'].includes(o.name))).toBe(false);
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 0 }))).toBe(true);
});

it('TI-24 the loading files are let go when the scene ends, not before', async () => {
  const { assets, events, scene, finish } = makeBoot();
  scene.create();
  await finish();
  expect(assets.dropped).toEqual([]);
  events.emit('shutdown');
  expect(assets.dropped).toEqual(['loading']);
});
