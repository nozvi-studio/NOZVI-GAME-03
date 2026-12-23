import { afterEach, expect, it, vi } from 'vitest';
import { activeSkin, setActiveSkin } from '../../src/game/art/skins';
import { defaultSave, defaultSettings } from '../../src/meta';
import { currentPalette, LIGHT, setDisplaySettings } from '../../src/game/render/palette';
import { makeBoot } from '../support/boot';
import { loadBalance } from '../support/balance';

vi.mock('phaser', () => ({ default: { WEBGL: 2, Scene: class {}, Scenes: { Events: { SHUTDOWN: 'shutdown' } }, Core: { Events: { POST_RENDER: 'postrender' } } } }));
vi.mock('../../src/game/dom/bootCover', async () => (await import('../support/fakeBootCover')).fakeBootCover);
vi.mock('../../src/game/assets/gameAssets', async () => ({ ASSET_LOADER_KEY: 'AssetLoader', installGameAssets: (await import('../support/fakeAssets')).installFakeAssets }));
afterEach(() => { vi.unstubAllGlobals(); setDisplaySettings(null); setActiveSkin('snake'); });

it('MEC-008-R12 Boot passes balance rules so v2 progress survives loading', () => {
  const data = { ...defaultSave(), bestLevel: 14, carriedEnergy: 18, unlockedCheckpoints: [4], lastLoadout: ['shield', 'slowmo'] };
  const { scene, h } = makeBoot({ raw: JSON.stringify({ version: 2, data }) });
  scene.create();
  expect(h.registry.get('save')).toEqual(data);
});
it('ART-001 Boot opens the art preview only with ?debug=1&artPreview=1', async () => {
  const { scene, started, finish } = makeBoot();
  vi.stubGlobal('location', { search: '?debug=1&artPreview=1' });
  scene.create();
  await finish();
  expect(started).toEqual(['ArtPreview']);
});
it('D3-R3 Boot ignores the saved board theme: the palette stays light', () => {
  const data = { ...defaultSave(), settings: { ...defaultSettings(), boardTheme: 'dark' as const } };
  setDisplaySettings({ ...defaultSettings(), boardTheme: 'light' });
  makeBoot({ raw: JSON.stringify({ version: 3, data }) }).scene.create();
  expect(currentPalette()).toBe(LIGHT);
});
it('MEC-011-R9 Boot sets the equipped skin from the save and gives it to the asset store', async () => {
  const { scene, assets, started, finish } = makeBoot({ raw: JSON.stringify({ version: 4, data: { ...defaultSave(), coins: 0, ownedSkins: ['snake', 'capy'], equippedSkin: 'capy' } }), heads: false });
  scene.create();
  expect(activeSkin()).toBe('capy');
  expect(assets.opts).toMatchObject({ equippedSkin: 'capy', webgl: true, runWaitMs: loadBalance().ui.runVeil.maxMs });
  await finish();
  expect(started).toEqual(['Home']);
});
it('ASSET-R9 ASSET-R12 Boot leaves without the heads of a run or of the debug art preview', async () => {
  const { scene, svgs, finish } = makeBoot({ heads: false });
  scene.create();
  await finish();
  expect(svgs).toEqual([]);
});
