import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import json from '../../config/balance.json';
import { parseGameBalance } from '../../src/game/config/gameBalance';
import { loadingLayout, mangoX } from '../../src/game/ui/loadingLayout';
import { HEIGHT, WIDTH } from '../../src/game/layout';
import { t } from '../../src/game/text';
import { makeBoot } from '../support/boot';
import { flush } from '../support/fakeAssets';
import { reportLater } from '../../src/game/platform/reportLater';

vi.mock('../../src/game/platform/reportLater', () => ({ reportLater: vi.fn() }));
vi.mock('phaser', () => ({ default: { WEBGL: 2, Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } }, Core: { Events: { POST_RENDER: 'postrender' } } } }));
vi.mock('../../src/game/dom/bootCover', async () => (await import('../support/fakeBootCover')).fakeBootCover);
vi.mock('../../src/game/assets/gameAssets', async () => ({ ASSET_LOADER_KEY: 'AssetLoader', installGameAssets: (await import('../support/fakeAssets')).installFakeAssets }));
afterEach(() => { vi.unstubAllGlobals(); });

const cfg = parseGameBalance(structuredClone(json)).ui.loading;
const layout = () => loadingLayout(WIDTH, HEIGHT, cfg);
/** Boot with the loading screen on. */
async function shown(opts: Parameters<typeof makeBoot>[0] = {}) {
  const b = makeBoot(opts);
  b.scene.create();
  await b.assets.land('loading');
  return b;
}

it('LOAD-R1 ASSET-R4 the loading files come first, then Home; what is left of the time goes to the run, and Boot does not wait for it', async () => {
  const { scene, assets } = makeBoot();
  scene.create();
  expect(assets.asked).toEqual(['loading']);
  await assets.land('loading');
  expect(assets.asked).toEqual(['loading', 'home']);
  await assets.land('home');
  expect(assets.asked).toEqual(['loading', 'home', '(run in the background)', '(menu art after it)', '(launch RigLoader)']);
});

it('LOAD-R1 nothing is drawn before the loading files are in', async () => {
  const { scene, assets, h, tick } = makeBoot();
  scene.create();
  tick(16);
  expect(h.objects).toHaveLength(0);
  await assets.land('loading');
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 0 }))).toBe(true);
});

it('LOAD-R1 bar and label follow the real progress', async () => {
  const { assets, h, tick } = await shown();
  assets.value = 0.5;
  tick(cfg.minShowMs); // LOAD-R10 the minimum show time has passed
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 50 }))).toBe(true);
  expect(h.find('loading-bar-fill').crop?.[2]).toBeGreaterThan(0);
  expect(assets.covered).toEqual(['loading', 'home']); // ASSET-R4 everything Boot waits for
});

it('LOAD-R5 mango sits on the fill edge', async () => {
  const { assets, rigs, tick } = await shown();
  assets.value = 0.5;
  tick(cfg.minShowMs);
  expect(rigs[0].x).toBeCloseTo(mangoX(layout().bar, 0.5));
});

it('LOAD-R6 static mango without a cached rig', async () => {
  const { rigby, h } = await shown({ rigCached: false });
  expect(rigby).not.toHaveBeenCalled();
  expect(h.find('item/mango')).toBeDefined();
});

it('LOAD-R8 leaves once', async () => {
  const { scene, started, h, finish, tick } = makeBoot();
  scene.create();
  await finish();
  tick(16);
  await flush(); h.flush();
  expect(started).toEqual(['Home']);
});

it('ASSET-R7 the loading picture covers the change, and the background waits behind it until the cover dissolves', async () => {
  const { scene, steps, finish } = makeBoot();
  scene.create();
  await finish();
  expect(steps).toEqual(['cover', 'start Home', 'pause MetaBg', 'dissolve', 'resume MetaBg']);
});

it('LOAD-R8 an error while loading is reported and the player still reaches Home', async () => {
  const { scene, assets, launch, started, h } = makeBoot();
  launch.mockImplementation(() => { throw new Error('boom'); });
  scene.create();
  await assets.land('loading', 'home');
  await flush(); h.flush();
  expect(reportLater).toHaveBeenCalledWith(expect.objectContaining({ message: 'boom' }));
  expect(started).toEqual(['Home']);
});

it('ASSET-R2 the loader scene comes before Boot: Boot uses its loader at once', () => {
  expect(readFileSync('src/game/main.ts', 'utf8')).toMatch(/scene: \[AssetLoaderScene, BootScene,/);
});

it('LOAD-R10 the bar never runs ahead of the minimum show time', async () => {
  const { assets, h, tick } = await shown();
  assets.value = 1;
  tick(cfg.minShowMs / 2);
  expect(h.objects.some(o => o.text === t('boot.loading', { n: 50 }))).toBe(true);
});

it('LOAD-R10 the minimum is real time: one slow frame counts in full', async () => {
  const { scene, assets, started, h } = await shown();
  await assets.land('home');
  assets.value = 1;
  scene.update(5000); // the first frame of the loading screen
  scene.update(5000 + cfg.minShowMs); // Phaser would report a much shorter, smoothed delta for this frame
  await flush(); h.flush();
  expect(started).toEqual(['Home']);
});

it('LOAD-R10 leaves only after both the real load and the minimum show time', async () => {
  const { scene, started, h, finish, tick } = makeBoot();
  scene.create();
  await finish(cfg.minShowMs / 2);
  expect(started).toEqual([]);
  tick(cfg.minShowMs / 2);
  await flush(); h.flush();
  expect(started).toEqual(['Home']);
});

it('LOAD-R10 a slow real load holds the bar at the real progress, and Boot stays', async () => {
  const { assets, started, h, tick } = await shown();
  assets.value = 0.3;
  tick(cfg.minShowMs * 2);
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

it('ONB-R26 a new player: the onboarding art comes after Home, inside the loading time, and the bar covers it', async () => {
  const { scene, assets, started, h, tick } = makeBoot({ save: { onboarding: 'intro' } });
  scene.create();
  await assets.land('loading', 'home');
  expect(assets.asked).toEqual(['loading', 'home', 'onboarding']);
  assets.value = 1;
  tick(60_000);
  await flush(); h.flush();
  expect(started).toEqual([]);
  expect(assets.covered).toEqual(['loading', 'home', 'onboarding']);
  await assets.land('onboarding');
  tick(16);
  await flush(); h.flush();
  expect(started).toEqual(['Home']);
});

it.each(['egg', 'play', 'done'] as const)('ONB-R26 the onboarding art at step %s', async step => {
  const { scene, assets } = makeBoot({ save: { onboarding: step } });
  scene.create();
  await assets.land('loading', 'home');
  expect(assets.asked.includes('onboarding')).toBe(step === 'egg');
});
