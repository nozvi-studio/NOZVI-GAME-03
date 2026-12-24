// Contract of MetaBgScene that the planned split (docs/design/code-architecture) must keep.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SKIN_RIG_LOADER_KEY, SkinRigLoader } from '../../../src/game/art/skinRigLoader';
import { RIGGED_SKINS, SKIN_RIG_REGISTRY } from '../../../src/game/art/snakeRigModel';
import { LOGO_RIG } from '../../../src/game/assets/bundles';
import { setDisplaySettings } from '../../../src/game/render/palette';
import { META_BG_FAILED_EVENT, META_BG_READY_EVENT, META_LOGO_LIVE_EVENT, MetaBgScene } from '../../../src/game/scenes/MetaBgScene';
import { defaultSettings } from '../../../src/meta';
import { loadBalance } from '../../support/balance';
import { DrawObject, Signals } from '../../support/scene';
import { FakeSnakeRig, log, recordingGraphics, resetFakes, rigFlags } from '../../support/sceneFakes';

vi.mock('phaser', async () => (await import('../../support/sceneFakes')).phaserStub());
vi.mock('../../../src/game/art/snakeRig', async () => ({ SnakeRig: (await import('../../support/sceneFakes')).FakeSnakeRig }));
vi.mock('../../../src/game/bg/bgLoop', () => ({
  BgLoop: { isLoaded: () => true, create: () => ({ objects: [], width: 540, height: 960, setWind() { return this; } }) },
}));

const disposers: (() => void)[] = [];
afterEach(() => { disposers.splice(0).forEach(d => d()); vi.unstubAllGlobals(); setDisplaySettings(null); resetFakes(); });

function mount(webgl = true) {
  setDisplaySettings({ ...defaultSettings(), reducedMotion: false });
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  rigFlags.webgl = webgl;
  rigFlags.snake = true;
  const gameEvents = new Signals(), sceneEvents = new Signals(), scale = new Signals();
  const registry = new Map<string, unknown>([['balance', loadBalance()]]);
  const cache = new Map<string, { pages?: Map<string, string> }>();
  const put = (key: string): void => { cache.set(key, { pages: new Map([['p', `page:${key}`]]) }); };
  put(SKIN_RIG_REGISTRY.snake.key);
  put(LOGO_RIG.key);
  const track = <T extends DrawObject>(o: T): T => { o.destroy = () => { log.push(`destroy:${o.name || 'graphics'}`); }; return o; };
  const camera = () => ({ width: 540, height: 960, setBackgroundColor() {}, setZoom() {}, centerOn() {}, setSize() {}, ignore() {} });
  const main = camera();
  const done: (() => void)[] = [];
  const shared = {
    registry: { get: (k: string) => registry.get(k), set: (k: string, v: unknown) => { registry.set(k, v); } },
    cache: { custom: { rigby2d: { get: (k: string) => cache.get(k), remove: (k: string) => cache.delete(k) } } },
    textures: { exists: () => true, remove: (k: string) => { log.push(`texture.remove:${k}`); } },
  };
  const loader = new SkinRigLoader(shared, 0, 'snake');
  registry.set(SKIN_RIG_LOADER_KEY, loader);
  disposers.push(() => loader.dispose());
  loader.attach({ ...shared, load: { rigby: put, once: (_e: string, fn: () => void) => done.push(fn), start() {}, isLoading: () => false } });
  const scene = new MetaBgScene();
  Object.assign(scene, shared, {
    add: {
      graphics: () => track(recordingGraphics(new DrawObject())),
      rigby: () => {
        const rig = track(new DrawObject().setName('logo-rig'));
        Object.assign(rig, { skeleton: {}, pose: {}, state: { tracks: [{ time: 0 }], apply() {} }, play() {} });
        return rig;
      },
    },
    cameras: { main, add: () => camera() },
    scene: { key: 'MetaBg', sendToBack() {} },
    scale, events: sceneEvents,
    game: { renderer: { type: webgl ? 2 : 1 }, events: gameEvents, canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 540, height: 960 }) } },
  });
  const fired: string[] = [];
  for (const e of [META_BG_READY_EVENT, META_BG_FAILED_EVENT, META_LOGO_LIVE_EVENT]) gameEvents.on(e, () => fired.push(e));
  const rect = () => ({ left: 100, top: 100, width: 200, height: 200 });
  const show = (): void => {
    scene.setHeroSlot({ skin: 'snake', readRect: rect, readPedestalTint: () => 0xff0000, backdrop: { dimColor: 0, dimAlpha: .5, readRect: rect, layers: [] } });
    scene.setLogoSlot({ readRect: rect });
  };
  return { scene, loader, registry, sceneEvents, gameEvents, scale, fired, show, finish: () => done.splice(0).forEach(fn => fn()) };
}

describe('MetaBgScene contract', () => {
  it('META-BG-R1 announces ready once, and only the failure on Canvas', () => {
    const ok = mount();
    ok.scene.create();
    expect(ok.fired).toEqual([META_BG_READY_EVENT]);
    expect(ok.registry.get('metaBgReady')).toBe(true);
    const canvas = mount(false);
    canvas.scene.create();
    expect(canvas.fired).toEqual([META_BG_FAILED_EVENT]);
    expect(canvas.registry.get('metaBgReady')).toBeUndefined();
    expect(canvas.sceneEvents.count()).toBe(0);
  });

  it('SKA-R11 shutdown destroys the hero, logo, pedestal and backdrop and drops the resize and loader listeners', () => {
    const m = mount();
    m.scene.create();
    m.show();
    expect(m.scene.liveHeroSkins()).toEqual(['snake']);
    expect(m.scene.isLogoLive()).toBe(true);
    m.fired.length = log.length = 0;
    m.sceneEvents.emit('shutdown');
    expect([...log].sort()).toEqual(['destroy:graphics', 'destroy:graphics', 'destroy:logo-rig', 'snake.destroy:overlay:snake']);
    expect(m.fired).toEqual([META_LOGO_LIVE_EVENT]);
    expect([m.scene.liveHeroSkins(), m.scene.isLogoLive(), m.scale.count()]).toEqual([[], false, 0]);
    const rigs = FakeSnakeRig.made.length;
    m.loader.pin(RIGGED_SKINS.find(s => s !== 'snake')!);
    m.finish();
    expect(FakeSnakeRig.made.length).toBe(rigs); // a rig that lands later creates nothing on the dead scene
  });

  it('SKA-R11 SKA-R12b an evicted hero rig is destroyed before its textures; the new one comes when it lands', () => {
    const m = mount();
    m.scene.create();
    m.show();
    log.length = 0;
    const next = RIGGED_SKINS.find(s => s !== 'snake')!;
    m.loader.pin(next);
    m.finish();
    expect(log.filter(l => !l.startsWith('destroy:'))).toEqual(['snake.destroy:overlay:snake', `texture.remove:page:${SKIN_RIG_REGISTRY.snake.key}`]);
    expect(FakeSnakeRig.made.at(-1)!.skin).toBe(next);
    expect(m.scene.liveHeroSkins()).toEqual([]);
  });
});
