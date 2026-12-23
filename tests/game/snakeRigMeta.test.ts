import { afterEach, describe, expect, it, vi } from 'vitest';
import { fitScale, metaDrawnRect, metaHeroPlacement, metaPedestalPlacement, resolveSkinRigConfig, rigBoundsOf, boundsOfDraw, type DrawWalk } from '../../src/game/art/snakeRigModel';
import { SNAKE_RIG_KEY, SnakeRig } from '../../src/game/art/snakeRig';
import { SKIN_RIG_LOADER_KEY, SkinRigLoader, skinRigLoaderOf } from '../../src/game/art/skinRigLoader';
import { setActiveSkin } from '../../src/game/art/skins';
import { setDisplaySettings } from '../../src/game/render/palette';
import { META_BG_KEY, META_BG_READY_EVENT, META_HERO_LIVE_EVENT, MetaBgScene } from '../../src/game/scenes/MetaBgScene';
import { createPhaserPort } from '../../src/game/scenes/phaserPort';
import { RigLoaderScene } from '../../src/game/scenes/RigLoaderScene';
import { defaultSettings } from '../../src/meta';
import { loadBalance } from '../support/balance';
import { DrawObject, Signals } from '../support/scene';

vi.mock('phaser', () => ({
  default: {
    WEBGL: 2,
    CANVAS: 1,
    BlendModes: { ADD: 1 },
    Scene: class {},
    Loader: { Events: { FILE_LOAD_ERROR: 'loaderror' } },
    Scale: { Events: { RESIZE: 'resize' } },
    Scenes: { Events: { UPDATE: 'update', SHUTDOWN: 'shutdown', SLEEP: 'sleep', WAKE: 'wake' } },
  },
}));

/** SKA-R12b each harness registry may hold the shared SkinRigLoader; dispose it so it stops listening to setActiveSkin. */
const harnessRegistries: Map<string, unknown>[] = [];
afterEach(() => {
  for (const r of harnessRegistries.splice(0)) (r.get(SKIN_RIG_LOADER_KEY) as SkinRigLoader | undefined)?.dispose();
  setActiveSkin('snake');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setDisplaySettings(null);
});

class FakeRigObject extends DrawObject {
  timeScale = 1;
  rotation = 0;
  skeleton = {};
  pose = {};
  played: { name: string; loop: boolean; mix: number }[] = [];
  state = {
    tracks: [{ time: 0, alpha: 1, loop: true }] as ({ time: number; alpha: number; loop?: boolean } | null)[],
    apply: () => {},
  };
  play(name: string, loop = true, mix = 0) {
    this.played.push({ name, loop, mix });
    const entry = { time: 0, alpha: 1, loop };
    this.state.tracks[0] = entry;
    return entry;
  }
  override setRotation(rad: number): this {
    this.rotation = rad;
    return this;
  }
  boneWorld() { return null; }
  destroyed = false;
  override destroy(): void { this.destroyed = true; }
}

class FakeGraphics extends DrawObject {
  destroyed = false;
  redraws = 0;
  rect: unknown[] = [];
  override fillRect(...a: unknown[]): this { this.rect = a; return this; }
  fillEllipse(..._a: unknown[]): this { this.redraws++; return this; }
  destroy(): void { this.destroyed = true; }
}

function makeMetaBgHarness(opts: { webgl?: boolean; rigLoaded?: boolean | readonly string[]; reduced?: boolean } = {}) {
  const { webgl = true, rigLoaded = true, reduced = false } = opts;
  setDisplaySettings({ ...defaultSettings(), reducedMotion: reduced });
  vi.stubGlobal('window', {
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  });

  const balance = loadBalance();
  const gameEvents = new Signals();
  const sceneEvents = new Signals();
  const scaleEvents = new Signals();
  const registryMap = new Map<string, unknown>([['balance', balance]]);
  harnessRegistries.push(registryMap);
  const rigObjs: FakeRigObject[] = [];
  const graphicsObjs: FakeGraphics[] = [];
  const mainIgnored: unknown[] = [];
  const heroIgnored: unknown[] = [];

  const mainCam = {
    width: 540,
    height: 960,
    zoom: 1,
    setBackgroundColor: vi.fn(),
    setZoom(z: number) { this.zoom = z; },
    centerOn: vi.fn(),
    ignore: vi.fn((o: unknown) => { mainIgnored.push(o); }),
  };
  const heroCam = {
    width: 540,
    height: 960,
    setSize: vi.fn(function (this: { width: number; height: number }, w: number, h: number) {
      this.width = w;
      this.height = h;
    }),
    ignore: vi.fn((o: unknown) => { heroIgnored.push(o); }),
  };

  const scene = new MetaBgScene();
  const fxData = {
    'x-bgfx': {
      width: 540,
      height: 960,
      windBake: 1.5,
      loopDuration: 6,
      bgTexture: 'bg.png',
      fireflyTexture: 'ff.png',
      sparkleTexture: 'sp.png',
      centerGlow: { x: 270, y: 480, cycles: 1, alphaMin: 0.2, alphaMax: 0.5 },
      fireflies: [],
      sparkle: { x: 100, y: 100, localX: 0, localY: 0, cycles: 1, scaleMin: 0.5, scaleMax: 1, rotDeg: 10 },
    },
  };

  const loadedKeys = new Set<string>(Array.isArray(rigLoaded) ? rigLoaded : rigLoaded ? [SNAKE_RIG_KEY] : []);
  Object.assign(scene, {
    load: {
      on: vi.fn(),
      off: vi.fn(),
      once: vi.fn(),
      reset: vi.fn(),
      json: vi.fn(),
      image: vi.fn(),
      rigby: vi.fn(),
    },
    textures: { exists: () => true },
    cache: {
      json: {
        exists: (k: string) => k === 'marsh-bg:fx',
        get: (k: string) => (k === 'marsh-bg:fx' ? fxData : undefined),
      },
      custom: {
        rigby2d: { get: (k: string) => (k === 'marsh-bg' || loadedKeys.has(k) ? { skeleton: {} } : undefined) },
      },
    },
    add: {
      graphics: () => { const g = new FakeGraphics(); graphicsObjs.push(g); return g; },
      image: (x: number, y: number, key: string) => {
        const img = new DrawObject().setPosition(x, y).setTexture(key).setName(key);
        Object.assign(img, {
          setBlendMode() { return img; },
          setTint() { return img; },
          setAngle() { return img; },
        });
        return img;
      },
      rigby: (x: number, y: number, key: string, anim: string, loop: boolean) => {
        const r = new FakeRigObject().setPosition(x, y).setName(key);
        r.play(anim, loop, 0);
        rigObjs.push(r);
        return r;
      },
    },
    cameras: {
      main: mainCam,
      add: vi.fn(() => heroCam),
    },
    scene: {
      key: META_BG_KEY,
      sendToBack: vi.fn(),
    },
    scale: scaleEvents,
    events: sceneEvents,
    registry: {
      get: (k: string) => registryMap.get(k),
      set: (k: string, v: unknown) => { registryMap.set(k, v); },
    },
    game: {
      renderer: { type: webgl ? 2 : 1 },
      events: gameEvents,
      canvas: {
        getBoundingClientRect: () => ({ left: 100, top: 20, width: 360, height: 640 }),
      },
    },
  });

  // SKA-R12b production launches the persistent RigLoaderScene at boot, before MetaBgScene: it owns the runtime rig downloads.
  const rigLoaderScene = new RigLoaderScene();
  const rigLoad = { once: vi.fn(), rigby: vi.fn(), start: vi.fn(), isLoading: () => false };
  Object.assign(rigLoaderScene, {
    load: rigLoad,
    scene: { setVisible: vi.fn() },
    cache: (scene as unknown as { cache: unknown }).cache,
    events: new Signals(),
    registry: (scene as unknown as { registry: unknown }).registry,
    game: (scene as unknown as { game: unknown }).game,
  });
  rigLoaderScene.create();
  /** Land the runtime loads: the keys enter the fake Rigby2D cache, then the loader scene's 'complete' callbacks run. */
  const finish = (keys: readonly string[]): void => {
    for (const k of keys) loadedKeys.add(k);
    const calls = [...rigLoad.once.mock.calls];
    rigLoad.once.mockClear();
    for (const [ev, fn] of calls) if (ev === 'complete') (fn as () => void)();
  };

  return { scene, balance, gameEvents, sceneEvents, rigObjs, graphicsObjs, mainCam, heroCam, mainIgnored, heroIgnored, registryMap, loadedKeys, rigLoad, finish };
}

describe('ANIM-SNAKE-R8..R10 meta snake rig placement, MetaBgScene overlay, and PhaserPort', () => {
  it('ANIM-SNAKE-R8 metaHeroPlacement maps DOM slot rect to unzoomed Phaser game coords and rejects empty rects', () => {
    const cfg = loadBalance().ui.snakeRig;
    const canvasRect = { left: 100, top: 20, width: 360, height: 640 };
    const slotRect = { left: 190, top: 220, width: 180, height: 180 };

    const p = metaHeroPlacement(slotRect, canvasRect, 540, 960, cfg);
    expect(p.visible).toBe(true);
    // Horizontal center: (190 + 90 - 100) * (540 / 360) = 180 * 1.5 = 270
    expect(p.x).toBeCloseTo(270);
    // Top: (220 - 20) * 1.5 = 300; slotH = 180 * 1.5 = 270; feetY = 300 + 270 * metaFeetFrac
    expect(p.feetY).toBeCloseTo(300 + 270 * cfg.metaFeetFrac);
    // Scale: (270 * metaHeadFrac) / designHeight
    expect(p.scale).toBeCloseTo((270 * cfg.metaHeadFrac) / cfg.designHeight);

    expect(metaHeroPlacement(null, canvasRect, 540, 960, cfg).visible).toBe(false);
    expect(metaHeroPlacement({ left: 0, top: 0, width: 0, height: 100 }, canvasRect, 540, 960, cfg).visible).toBe(false);
    expect(metaHeroPlacement(slotRect, { left: 0, top: 0, width: 0, height: 640 }, 540, 960, cfg).visible).toBe(false);
  });

  it('META3-R39 fitScale: taller bounds shrink the scale, width-limited case, snake-like bounds unchanged', () => {
    const cfg = loadBalance().ui.snakeRig;
    const headPx = 221, slotW = 279;
    const base = headPx / cfg.designHeight;
    const snake = fitScale({ width: 219.71, height: 200 }, slotW, headPx, cfg.designHeight);
    expect(Math.abs(snake - base) / base).toBeLessThan(0.02);
    const fox = fitScale({ width: 353.92, height: 311.23 }, slotW, headPx, cfg.designHeight);
    expect(fox).toBeLessThan(base);
    expect(311.23 * fox).toBeLessThanOrEqual(headPx + 1e-6);
    const wide = fitScale({ width: 600, height: 200 }, slotW, headPx, cfg.designHeight);
    expect(wide).toBeCloseTo(slotW / 600);
    expect(fitScale(null, slotW, headPx, cfg.designHeight)).toBeCloseTo(base);
    expect(rigBoundsOf({ header: { width: 10, height: 20 } })).toEqual({ width: 10, height: 20 });
    expect(rigBoundsOf({})).toBeNull();
  });

  it('META3-R39 metaHeroPlacement scales a taller rig smaller than the snake for the same slot', () => {
    const cfg = loadBalance().ui.snakeRig;
    const canvasRect = { left: 0, top: 0, width: 393, height: 873 };
    const slotRect = { left: 57, top: 160, width: 279, height: 279 };
    const snake = metaHeroPlacement(slotRect, canvasRect, 393, 873, cfg, { width: 219.71, height: 200 });
    const fox = metaHeroPlacement(slotRect, canvasRect, 393, 873, cfg, { width: 353.92, height: 311.23 });
    expect(fox.scale).toBeLessThan(snake.scale);
    expect(fox.feetY).toBeCloseTo(snake.feetY);
  });

  it('META3-R38 metaPedestalPlacement puts the top edge metaPedestalOverlapFrac of the slot height above the feet line', () => {
    const cfg = loadBalance().ui.snakeRig;
    const canvasRect = { left: 100, top: 20, width: 360, height: 640 };
    const slotRect = { left: 190, top: 220, width: 180, height: 180 };
    const p = metaPedestalPlacement(slotRect, canvasRect, 540, 960, cfg);
    expect(p.visible).toBe(true);
    expect(p.x).toBeCloseTo(270);
    expect(p.topY).toBeCloseTo(300 + 270 * cfg.metaFeetFrac - 270 * cfg.metaPedestalOverlapFrac);
    expect(p.width).toBeCloseTo(270 * cfg.metaPedestalWidthFrac);
    expect(p.height).toBeCloseTo(270 * cfg.metaPedestalHeightFrac);
    expect(metaPedestalPlacement(null, canvasRect, 540, 960, cfg).visible).toBe(false);
  });

  it('META3-R38 the canvas pedestal sits under the rig only while a pedestal is requested and the rig is live; destroyed on shutdown', () => {
    const { scene, sceneEvents, graphicsObjs, mainIgnored } = makeMetaBgHarness();
    scene.create();
    const slotRect = { left: 190, top: 220, width: 180, height: 180 };
    // no pedestal requested (Home): nothing drawn
    scene.setHeroSlot({ skin: 'snake', readRect: () => slotRect });
    expect(graphicsObjs.filter(g => g.visible)).toHaveLength(0);
    // requested + live rig: drawn once, on the hero camera only
    let tint: number | null = 0x88ccee;
    scene.setHeroSlot({ skin: 'snake', readRect: () => slotRect, readPedestalTint: () => tint });
    expect(graphicsObjs).toHaveLength(1);
    const g = graphicsObjs[0]!;
    expect(g.visible).toBe(true);
    expect(mainIgnored).toContain(g);
    const draws = g.redraws;
    scene.update(0, 16);
    expect(g.redraws).toBe(draws); // unchanged size and tint: no redraw
    tint = 0xaa6622;
    scene.update(0, 16);
    expect(g.redraws).toBeGreaterThan(draws); // halo changed: redrawn
    // rig not live for the slot (locked / unrigged skin): pedestal hidden
    scene.setHeroSlot({ skin: 'capy', readRect: () => slotRect, readPedestalTint: () => tint });
    expect(g.visible).toBe(false);
    scene.setHeroSlot({ skin: 'snake', readRect: () => slotRect, readPedestalTint: () => tint });
    expect(g.visible).toBe(true);
    // Reduce Motion: hidden on the next update
    setDisplaySettings({ ...defaultSettings(), reducedMotion: true });
    scene.update(0, 16);
    expect(g.visible).toBe(false);
    (scene as unknown as { onShutdown: () => void }).onShutdown(); // direct call: the fake BgLoop has no scene to unhook
    expect(g.destroyed).toBe(true);
  });

  it('META3-R48 boundsOfDraw boxes only what is drawn: hidden (alpha 0) attachments are ignored', () => {
    const draw: DrawWalk = (_s, _p, _t, emit) => {
      emit(null, 'normal', [-10, 0, 20, 30], null, null, [1, 1, 1, 1]);
      emit(null, 'normal', [-100, -50, 100, 90], null, null, [1, 1, 1, 0]);
    };
    expect(boundsOfDraw(draw, {}, {})).toEqual({ x: -10, y: 0, width: 30, height: 30 });
    expect(boundsOfDraw(() => {}, {}, {})).toBeNull();
  });

  it('META3-R48 the canvas dim and rays are created with the bound slot, spin in update and are destroyed on clear / shutdown', () => {
    const { scene, graphicsObjs, mainIgnored, balance } = makeMetaBgHarness();
    const images: (DrawObject & { angle: number; side: number; destroyed: boolean })[] = [];
    const painted: string[] = [];
    scene.create();
    Object.assign((scene as unknown as { add: object }).add, {
      image: (_x: number, _y: number, key: string) => {
        const img = Object.assign(new DrawObject(), { angle: 0, side: 0, destroyed: false });
        img.setTexture(key);
        Object.assign(img, {
          setAngle: (a: number) => { img.angle = a; return img; },
          setDisplaySize: (w: number) => { img.side = w; return img; },
          destroy: () => { img.destroyed = true; },
        });
        images.push(img);
        return img;
      },
    });
    let lateIn = false; // ASSET-R11 a picture that is still downloading when the reveal opens
    Object.assign(scene, { textures: { exists: (k: string) => k === 'fan' || (k === 'late' && lateIn), createCanvas: (k: string) => ({ context: {}, refresh: () => painted.push(k) }) } });
    const slotRect = { left: 205, top: 235, width: 150, height: 150 };
    const head = { left: 190, top: 220, width: 180, height: 180 };
    const backdrop = { dimColor: 0x080414, dimAlpha: 0.87, readRect: () => head, layers: [{ key: 'fan', sizeFrac: 2.2, rpm: 5, alpha: 0.9 }, { key: 'glow', sizeFrac: 1.5, rpm: 0, alpha: 1, paint: () => {} }, { key: 'late', sizeFrac: 2, rpm: 0, alpha: 1 }] };
    expect(scene.heroDrawnRect()).toBeNull();
    // a box-fitted rig that cannot be measured is refused: the DOM keeps the portrait, never a smaller animal
    const measure = vi.spyOn(SnakeRig.prototype, 'visibleBounds').mockReturnValue(null);
    expect(scene.setHeroSlot({ skin: 'snake', readRect: () => slotRect, fit: 'box', backdrop })).toBe(false);
    expect(graphicsObjs).toHaveLength(0);
    measure.mockReturnValue({ x: -110, y: 0, width: 220, height: balance.ui.snakeRig.designHeight });
    expect(scene.setHeroSlot({ skin: 'snake', readRect: () => slotRect, fit: 'box', backdrop })).toBe(true);
    expect(scene.heroDrawnRect()!.width).toBeCloseTo(150);
    expect(graphicsObjs).toHaveLength(1);
    const dim = graphicsObjs[0]!;
    expect(dim.rect).toEqual([0, 0, 540, 960]); // the whole stage
    expect(mainIgnored).toContain(dim);
    expect(painted).toEqual(['glow']);
    expect(images.map(i => i.texture)).toEqual(['fan', 'glow']);
    for (const img of images) expect(mainIgnored).toContain(img);
    expect([images[0]!.x, images[0]!.y]).toEqual([270, (310 - 20) * 1.5]); // canvas 360 css px -> 540 game px
    expect(images[0]!.side).toBeCloseTo(2.2 * 180 * 1.5);
    scene.update(0, 100);
    scene.update(100, 100);
    expect(images[0]!.angle).toBeCloseTo(6); // 5 rpm = 30 deg/s
    expect(images).toHaveLength(2);
    lateIn = true;
    scene.update(200, 0);
    scene.update(200, 0);
    expect(images.map(i => i.texture)).toEqual(['fan', 'glow', 'late']);
    expect(images[2]!.side).toBeCloseTo(2 * 180 * 1.5);
    // the rig's own bounds are contain-fitted and centred in the slot
    const bounds = { width: 220, height: balance.ui.snakeRig.designHeight, x: -110, y: 0 };
    const drawn = metaDrawnRect(slotRect, { left: 100, top: 20, width: 360, height: 640 }, 540, 960, balance.ui.snakeRig, bounds, 'box')!;
    expect(drawn.width).toBeCloseTo(150);
    expect(drawn.left + drawn.width / 2).toBeCloseTo(280);
    expect(drawn.top + drawn.height / 2).toBeCloseTo(310);
    scene.setHeroSlot(null);
    expect(dim.destroyed).toBe(true);
    expect(images.every(i => i.destroyed)).toBe(true);
    scene.setHeroSlot({ skin: 'snake', readRect: () => slotRect });
    expect(graphicsObjs).toHaveLength(1); // a slot without a backdrop asks for none
    scene.setHeroSlot({ skin: 'snake', readRect: () => slotRect, backdrop });
    (scene as unknown as { onShutdown: () => void }).onShutdown();
    expect(graphicsObjs[1]!.destroyed).toBe(true);
    expect(images.every(i => i.destroyed)).toBe(true);
  });

  it('ANIM-SNAKE-R9 MetaBgScene renders snake rig on unzoomed hero camera, aligns to DOM rect, plays poke/celebrate/denied -> idle, and hides for non-snake or Reduce Motion', () => {
    const { scene, balance, rigObjs, mainIgnored, heroIgnored, registryMap } = makeMetaBgHarness();
    scene.create();

    expect(registryMap.get('metaSnakeRigReady')).toBe(true);
    expect(scene.isSnakeRigReady()).toBe(true);
    // BgLoop rig is index 0; meta SnakeRig overlay is index 1
    expect(rigObjs).toHaveLength(2);
    const snakeObj = rigObjs[1]!;
    expect(snakeObj.visible).toBe(false);
    expect(mainIgnored).toContain(snakeObj);
    expect(heroIgnored.length).toBeGreaterThan(0);

    // Bind snake slot -> visible & aligned
    const slotRect = { left: 190, top: 220, width: 180, height: 180 };
    expect(scene.setHeroSlot({ skin: 'snake', readRect: () => slotRect })).toBe(true);
    expect(snakeObj.visible).toBe(true);
    expect(snakeObj.x).toBeCloseTo(270);
    expect(scene.currentHeroAnim()).toBe('idle');

    const stepMs = (total: number): void => {
      for (let left = total; left > 0; left -= 50) scene.update(0, Math.min(50, left));
    };

    // Poke -> returns to idle after pokeMs
    scene.playHeroAnim('poke');
    expect(scene.currentHeroAnim()).toBe('poke');
    stepMs(resolveSkinRigConfig(balance.ui.snakeRig, 'snake').pokeMs + 10);
    expect(scene.currentHeroAnim()).toBe('idle');

    // Celebrate one-shot -> returns to idle after celebrateMs
    scene.playHeroAnim('celebrate');
    expect(scene.currentHeroAnim()).toBe('celebrate');
    stepMs(resolveSkinRigConfig(balance.ui.snakeRig, 'snake').celebrateMs + 10);
    expect(scene.currentHeroAnim()).toBe('idle');

    // Denied one-shot -> returns to idle after deniedMs
    scene.playHeroAnim('denied');
    expect(scene.currentHeroAnim()).toBe('denied');
    stepMs(resolveSkinRigConfig(balance.ui.snakeRig, 'snake').deniedMs + 10);
    expect(scene.currentHeroAnim()).toBe('idle');

    // Switch to non-snake skin -> hides rig
    expect(scene.setHeroSlot({ skin: 'capy', readRect: () => slotRect })).toBe(false);
    expect(snakeObj.visible).toBe(false);

    // Switch back to snake, then enable Reduce Motion -> hides rig on update
    expect(scene.setHeroSlot({ skin: 'snake', readRect: () => slotRect })).toBe(true);
    expect(snakeObj.visible).toBe(true);
    setDisplaySettings({ ...defaultSettings(), reducedMotion: true });
    scene.update(0, 16);
    expect(snakeObj.visible).toBe(false);
  });

  it('ANIM-SNAKE-R10 createPhaserPort buffers pending metaHero slot until META_BG_READY_EVENT', () => {
    const { scene, gameEvents } = makeMetaBgHarness();
    let ready = false;
    const fakeGame = {
      events: gameEvents,
      scene: {
        getScenes: () => [],
        getScene: (key: string) => (key === META_BG_KEY && ready ? scene : undefined),
      },
    } as unknown as Parameters<typeof createPhaserPort>[0];

    const port = createPhaserPort(fakeGame);
    const slotRect = { left: 190, top: 220, width: 180, height: 180 };
    expect(port.metaHero?.setSlot({ skin: 'snake', readRect: () => slotRect })).toBe(false);

    ready = true;
    scene.create();
    expect(scene.currentHeroAnim()).toBe('idle');
    port.metaHero?.play('poke');
    expect(scene.currentHeroAnim()).toBe('poke');
    expect(port.metaHero?.isLive()).toBe(true);
    // Re-emitting META_BG_READY_EVENT replays pendingSlot cleanly
    gameEvents.emit(META_BG_READY_EVENT);
    expect(port.metaHero?.isLive()).toBe(true);
  });

  it('ANIM-CAT-R5 MetaBgScene switches between snake, ginger, and tuxedo rigs with per-skin durations and hides for pup/capy', () => {
    const { scene, rigObjs } = makeMetaBgHarness({ rigLoaded: ['rig/snake', 'rig/ginger', 'rig/tuxedo'] });
    scene.create();
    // BgLoop rig + 3 rigged skin overlays
    expect(rigObjs).toHaveLength(4);
    const [, snakeObj, gingerObj, tuxedoObj] = rigObjs;
    const slotRect = { left: 190, top: 220, width: 180, height: 180 };

    const stepMs = (total: number): void => {
      for (let left = total; left > 0; left -= 50) scene.update(0, Math.min(50, left));
    };

    // Switch to ginger -> only ginger rig visible, denied duration is 660ms (ginger_v2 rig)
    expect(scene.setHeroSlot({ skin: 'ginger', readRect: () => slotRect })).toBe(true);
    expect(gingerObj!.visible).toBe(true);
    expect(snakeObj!.visible).toBe(false);
    expect(tuxedoObj!.visible).toBe(false);
    scene.playHeroAnim('denied');
    expect(scene.currentHeroAnim()).toBe('denied');
    stepMs(600);
    expect(scene.currentHeroAnim()).toBe('denied');
    stepMs(70);
    expect(scene.currentHeroAnim()).toBe('idle');

    // Switch to tuxedo -> only tuxedo rig visible, poke duration is 800ms
    expect(scene.setHeroSlot({ skin: 'tuxedo', readRect: () => slotRect })).toBe(true);
    expect(tuxedoObj!.visible).toBe(true);
    expect(gingerObj!.visible).toBe(false);
    expect(snakeObj!.visible).toBe(false);
    scene.playHeroAnim('poke');
    expect(scene.currentHeroAnim()).toBe('poke');
    stepMs(600);
    expect(scene.currentHeroAnim()).toBe('poke');
    stepMs(220);
    expect(scene.currentHeroAnim()).toBe('idle');

    // Switch to pup -> all hidden
    expect(scene.setHeroSlot({ skin: 'pup', readRect: () => slotRect })).toBe(false);
    expect(tuxedoObj!.visible).toBe(false);
    expect(gingerObj!.visible).toBe(false);
    expect(snakeObj!.visible).toBe(false);
  });
});

const SLOT = { left: 190, top: 220, width: 180, height: 180 };
const loaderOf = (scene: MetaBgScene) => skinRigLoaderOf(scene as never)!;
const metaRig = (rigObjs: FakeRigObject[], skin: string) => rigObjs.find(r => r.name === `${skin}-rig-meta`);

describe('SKA-R2 SKA-R11..R14 MetaBgScene on-demand hero rigs', () => {
  it('SKA-R13 SKA-R14 metaHero.load wakes the loop and requests the shared loader; setContext reaches MetaBgScene', () => {
    const request = vi.fn(() => true);
    const setHeroContext = vi.fn();
    const meta = { setHeroSlot: vi.fn(() => true), playHeroAnim: vi.fn(), isSnakeRigReady: () => true, setHeroContext };
    const wake = vi.fn();
    const game = {
      scene: { getScene: (k: string) => (k === META_BG_KEY ? meta : null), getScenes: () => [] },
      events: new Signals(),
      registry: { get: (k: string) => (k === SKIN_RIG_LOADER_KEY ? { request } : undefined) },
      loop: { wake },
    };
    const port = createPhaserPort(game as never);
    port.metaHero!.load!('ginger');
    expect(wake).toHaveBeenCalled();
    expect(request).toHaveBeenCalledWith('ginger');
    port.metaHero!.setContext!('reveal');
    expect(setHeroContext).toHaveBeenCalledWith('reveal');
  });
  it('SKA-R9 metaHero.load never wakes the slept loop under Reduce Motion or when no load can run', () => {
    let accepted = false;
    const request = vi.fn(() => accepted);
    const wake = vi.fn();
    const game = {
      scene: { getScene: () => null, getScenes: () => [] },
      events: new Signals(),
      registry: { get: (k: string) => (k === SKIN_RIG_LOADER_KEY ? { request } : undefined) },
      loop: { wake },
    };
    const port = createPhaserPort(game as never);
    port.metaHero!.load!('ginger');                 // no live scene: the loader refuses
    expect(wake).not.toHaveBeenCalled();
    accepted = true;
    setDisplaySettings({ ...defaultSettings(), reducedMotion: true });
    port.metaHero!.load!('ginger');
    expect(request).toHaveBeenCalledTimes(1);       // Reduce Motion: no rig load at all
    expect(wake).not.toHaveBeenCalled();
  });
  it('SKA-R12 SKA-R12b F10 equipping an unloaded skin then navigating (MetaBgScene sleep -> wake) never drops its load: the hero swaps in', () => {
    const { scene, sceneEvents, rigObjs, finish, rigLoad } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    scene.create();
    setActiveSkin('ginger');                                       // Characters: equip an unloaded skin
    expect(rigLoad.rigby).toHaveBeenCalledWith('rig/ginger', expect.any(String), expect.any(String));
    sceneEvents.emit('sleep');                                     // Back to Home: uiHost.mount sleeps then wakes MetaBg
    sceneEvents.emit('wake');
    expect(scene.setHeroSlot({ skin: 'ginger', readRect: () => SLOT })).toBe(false);   // static head while loading
    finish(['rig/ginger']);
    expect(loaderOf(scene).isReady('ginger')).toBe(true);
    expect(metaRig(rigObjs, 'ginger')!.visible).toBe(true);
    expect(scene.liveHeroSkins()).toEqual(['ginger']);
  });
  it('SKA-R11 SKA-R9 F3 a rig load that completes while MetaBgScene sleeps is tracked: resident within the LRU limit, overlay ready on wake', () => {
    const { scene, sceneEvents, rigObjs, finish, balance } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    scene.create();
    const loader = loaderOf(scene);
    for (const id of ['ginger', 'pup', 'tuxedo']) expect(loader.request(id)).toBe(true);
    sceneEvents.emit('sleep');                                     // a run starts while the downloads are in flight
    expect(loader.request('capy')).toBe(true);                     // the loader scene keeps serving requests
    finish(['rig/ginger', 'rig/pup', 'rig/tuxedo', 'rig/capy']);
    expect(loader.resident().length).toBeLessThanOrEqual(1 + balance.skinAnim.load.lruExtra);
    expect(loader.resident()[0]).toBe('snake');
    sceneEvents.emit('wake');
    const overlays = rigObjs.filter(r => r.name.endsWith('-rig-meta') && !r.destroyed).map(r => r.name).sort();
    expect(overlays).toEqual(loader.resident().map(id => `${id}-rig-meta`).sort());
  });
  it('SKA-R12b SKA-R13 a rig that becomes ready for the shown skin swaps the static head at idle t = 0; another skin only fills the LRU', () => {
    const { scene, rigObjs, finish, gameEvents } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    scene.create();
    const live = vi.fn();
    gameEvents.on(META_HERO_LIVE_EVENT, live);
    expect(scene.setHeroSlot({ skin: 'ginger', readRect: () => SLOT })).toBe(false);   // static head while loading
    expect(scene.liveHeroSkins()).toEqual([]);
    loaderOf(scene).request('pup');
    loaderOf(scene).request('ginger');
    finish(['rig/pup', 'rig/ginger']);
    expect(metaRig(rigObjs, 'pup')!.visible).toBe(false);
    const ginger = metaRig(rigObjs, 'ginger')!;
    expect(ginger.visible).toBe(true);
    expect(ginger.played.at(-1)).toEqual({ name: 'idle', loop: true, mix: 0 });
    expect(scene.currentHeroAnim()).toBe('idle');
    expect(scene.liveHeroSkins()).toEqual(['ginger']);
    expect(live).toHaveBeenCalled();
  });
  it('SKA-R11 eviction destroys that skin overlay rig; the shown skin stays most recently used', () => {
    const { scene, rigObjs, finish } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    scene.create();
    for (const id of ['ginger', 'pup']) { loaderOf(scene).request(id); finish([`rig/${id}`]); }
    expect(scene.setHeroSlot({ skin: 'ginger', readRect: () => SLOT })).toBe(true);   // touch: ginger is now most recent
    const pupRig = metaRig(rigObjs, 'pup')!;
    const destroyPup = vi.spyOn(pupRig, 'destroy');
    loaderOf(scene).request('tuxedo');
    finish(['rig/tuxedo']);
    expect(destroyPup).toHaveBeenCalled();
    expect(scene.liveHeroSkins()).toEqual(['ginger']);
    expect(loaderOf(scene).resident()).toEqual(['snake', 'ginger', 'tuxedo']);
  });
  it('SKA-R14 a rig not ready when the reveal begins stays static for the whole reveal; back in menu it swaps in', () => {
    const { scene, finish } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    scene.create();
    scene.setHeroSlot({ skin: 'snake', readRect: () => SLOT });
    scene.setHeroContext('reveal');
    loaderOf(scene).request('ginger');
    finish(['rig/ginger']);
    expect(scene.setHeroSlot({ skin: 'ginger', readRect: () => SLOT })).toBe(false);   // Equip inside the reveal
    expect(scene.liveHeroSkins()).toEqual([]);
    scene.setHeroContext('menu');
    expect(scene.liveHeroSkins()).toEqual(['ginger']);
    expect(scene.currentHeroAnim()).toBe('idle');
  });
  it('SKA-R2 the reveal context ignores poke and denied on the hero; celebrate still plays', () => {
    const { scene } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    scene.create();
    scene.setHeroSlot({ skin: 'snake', readRect: () => SLOT });
    scene.setHeroContext('reveal');
    scene.playHeroAnim('poke');
    scene.playHeroAnim('denied');
    expect(scene.currentHeroAnim()).toBe('idle');
    scene.playHeroAnim('celebrate');
    expect(scene.currentHeroAnim()).toBe('celebrate');
  });
  it('SKA-R7 only the MetaBgScene hero gets fidgets: overlay rigs are built with the skin profile count', () => {
    const { scene } = makeMetaBgHarness({ rigLoaded: ['rig/snake'] });
    const spy = vi.spyOn(SnakeRig, 'createOverlay');
    scene.create();
    expect(spy.mock.calls[0]![3]).toMatchObject({ context: 'menu', fidgets: { count: 0 } });  // snake: fidgets 0
  });
});
