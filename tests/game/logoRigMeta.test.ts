import { afterEach, describe, expect, it, vi } from 'vitest';
import { setDisplaySettings } from '../../src/game/render/palette';
import { META_BG_FAILED_EVENT, META_BG_READY_EVENT, META_LOGO_LIVE_EVENT, MetaBgScene } from '../../src/game/scenes/MetaBgScene';
import { createPhaserPort } from '../../src/game/scenes/phaserPort';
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

afterEach(() => {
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
    const entry = { time: 0, alpha: 1, loop, mixTime: 0, mixDuration: mix, previous: (mix > 0 ? {} : null) as object | null };
    this.state.tracks[0] = entry;
    return entry;
  }
  override setRotation(rad: number): this { this.rotation = rad; return this; }
  boneWorld() { return null; }
  destroyed = false;
  override destroy(): void { this.destroyed = true; }
  get last() { return this.played[this.played.length - 1]!; }
  get time() { return this.state.tracks[0]?.time ?? -1; }
}

function makeLogoHarness(opts: { webgl?: boolean; logoLoaded?: boolean; reduced?: boolean } = {}) {
  const { webgl = true, logoLoaded = true, reduced = false } = opts;
  setDisplaySettings({ ...defaultSettings(), reducedMotion: reduced });
  vi.stubGlobal('window', { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) });
  const balance = loadBalance();
  const gameEvents = new Signals();
  const registryMap = new Map<string, unknown>([['balance', balance]]);
  const rigObjs: FakeRigObject[] = [];
  const heroIgnored: unknown[] = [];
  const mainIgnored: unknown[] = [];
  const mainCam = {
    width: 540, height: 960, zoom: 1, setBackgroundColor: vi.fn(),
    setZoom(z: number) { this.zoom = z; }, centerOn: vi.fn(),
    ignore: vi.fn((o: unknown) => { mainIgnored.push(o); }),
  };
  const heroCam = { width: 540, height: 960, setSize: vi.fn(), ignore: vi.fn((o: unknown) => { heroIgnored.push(o); }) };
  const fxData = {
    'x-bgfx': {
      width: 540, height: 960, windBake: 1.5, loopDuration: 6, bgTexture: 'bg.png', fireflyTexture: 'ff.png', sparkleTexture: 'sp.png',
      centerGlow: { x: 270, y: 480, cycles: 1, alphaMin: 0.2, alphaMax: 0.5 }, fireflies: [],
      sparkle: { x: 100, y: 100, localX: 0, localY: 0, cycles: 1, scaleMin: 0.5, scaleMax: 1, rotDeg: 10 },
    },
  };
  const loadHandlers = new Map<string, (...a: unknown[]) => void>();
  const rigbyLoads: string[] = [];
  const scene = new MetaBgScene();
  Object.assign(scene, {
    load: {
      on: vi.fn((ev: string, fn: (...a: unknown[]) => void) => { loadHandlers.set(ev, fn); }),
      off: vi.fn(), once: vi.fn(), reset: vi.fn(), json: vi.fn(), image: vi.fn(),
      rigby: vi.fn((key: string) => { rigbyLoads.push(key); }),
    },
    cache: {
      json: { exists: (k: string) => k === 'marsh-bg:fx', get: (k: string) => (k === 'marsh-bg:fx' ? fxData : undefined) },
      custom: { rigby2d: { get: (k: string) => (k === 'logo' && logoLoaded ? { skeleton: {} } : undefined) } },
    },
    add: {
      image: (x: number, y: number, key: string) => {
        const img = new DrawObject().setPosition(x, y).setTexture(key).setName(key);
        Object.assign(img, { setBlendMode() { return img; }, setTint() { return img; }, setAngle() { return img; } });
        return img;
      },
      rigby: (x: number, y: number, key: string, anim: string, loop: boolean) => {
        const r = new FakeRigObject().setPosition(x, y).setName(key);
        r.play(anim, loop, 0);
        rigObjs.push(r);
        return r;
      },
    },
    cameras: { main: mainCam, add: vi.fn(() => heroCam) },
    scene: { key: 'MetaBg', sendToBack: vi.fn() },
    scale: new Signals(),
    events: new Signals(),
    registry: { get: (k: string) => registryMap.get(k), set: (k: string, v: unknown) => { registryMap.set(k, v); } },
    game: {
      renderer: { type: webgl ? 2 : 1 },
      events: gameEvents,
      canvas: { getBoundingClientRect: () => ({ left: 100, top: 20, width: 360, height: 640 }) },
    },
  });
  const logoRig = (): FakeRigObject | undefined => rigObjs.find(r => r.name === 'logo');
  const events: string[] = [];
  gameEvents.on(META_LOGO_LIVE_EVENT, () => events.push('live'));
  gameEvents.on(META_BG_FAILED_EVENT, () => events.push('bg-failed'));
  return { scene, balance, gameEvents, rigObjs, logoRig, heroIgnored, mainIgnored, events, loadHandlers, rigbyLoads, registryMap };
}

const SLOT = { left: 190, top: 220, width: 180, height: 90 };
const slot = (rect = SLOT) => ({ readRect: () => rect });

describe('LOGO-R4..R9 MetaBgScene logo overlay', () => {
  it('LOGO-R4 preload loads the logo rig; create draws it on the hero camera only, hidden until a slot is bound', () => {
    const h = makeLogoHarness();
    h.scene.preload();
    expect(h.rigbyLoads).toContain('logo');
    h.scene.create();
    const rig = h.logoRig()!;
    expect(rig).toBeDefined();
    expect(rig.visible).toBe(false);
    expect(h.mainIgnored).toContain(rig);
    expect(h.scene.isLogoLive()).toBe(false);
  });

  it('LOGO-R4 / LOGO-R6 setLogoSlot starts intro, places the rig at the slot centre and scale, and fires the live event', () => {
    const { scene, logoRig, balance, events } = makeLogoHarness();
    scene.create();
    scene.setLogoSlot(slot());
    const rig = logoRig()!;
    expect(rig.last).toEqual({ name: 'intro', loop: false, mix: 0 });
    expect(rig.visible).toBe(true);
    // centre (190+90-100)*1.5 = 270, (220+45-20)*1.5 = 367.5; scale = 180*1.5/887
    expect(rig.x).toBeCloseTo(270);
    expect(rig.y).toBeCloseTo(367.5);
    expect(rig.scale).toBeCloseTo(270 / balance.ui.logoRig.unitsW);
    expect(scene.isLogoLive()).toBe(true);
    expect(events).toContain('live');
  });

  it('LOGO-R6 intro hands over to loop (loop=true, mix 0) at its end, then loops forever', () => {
    const { scene, logoRig, balance } = makeLogoHarness();
    scene.create();
    scene.setLogoSlot(slot());
    const rig = logoRig()!;
    const n0 = rig.played.length;
    const steps = Math.ceil((balance.ui.logoRig.introS * 1000) / 50) - 2;
    for (let i = 0; i < steps; i++) scene.update(0, 50);
    expect(rig.played.length).toBe(n0); // still intro
    expect(rig.time).toBeGreaterThan(0);
    for (let i = 0; i < 4; i++) scene.update(0, 50);
    expect(rig.last).toEqual({ name: 'loop', loop: true, mix: 0 });
    for (let i = 0; i < 200; i++) scene.update(0, 50);
    expect(rig.last.name).toBe('loop');
  });

  it('LOGO-R7 a tap during loop plays tap with the mix; tap ends back on loop at t = 0; taps during intro / tap are ignored', () => {
    const { scene, logoRig, balance } = makeLogoHarness();
    scene.create();
    scene.setLogoSlot(slot());
    const rig = logoRig()!;
    scene.tapLogo(); // intro: ignored
    expect(rig.last.name).toBe('intro');
    for (let i = 0; i < 70; i++) scene.update(0, 50); // 3.5 s -> loop
    expect(rig.last.name).toBe('loop');
    scene.tapLogo();
    expect(rig.last).toEqual({ name: 'tap', loop: false, mix: balance.ui.logoRig.tapMixS });
    const n = rig.played.length;
    scene.tapLogo(); // tap: ignored
    expect(rig.played.length).toBe(n);
    // advance exactly tapS: tap ends at loop t = 0
    const tapMs = balance.ui.logoRig.tapS * 1000;
    for (let left = tapMs; left > 0; left -= 50) scene.update(0, Math.min(50, left));
    expect(rig.last).toEqual({ name: 'loop', loop: true, mix: 0 });
    expect(rig.time).toBeCloseTo(0, 5);
  });

  it('LOGO-R7 the tap mix follows the model time and drops the previous entry at tapMixS', () => {
    const { scene, logoRig, balance } = makeLogoHarness();
    scene.create();
    scene.setLogoSlot(slot());
    for (let i = 0; i < 70; i++) scene.update(0, 50);
    scene.tapLogo();
    const e = () => logoRig()!.state.tracks[0] as unknown as { time: number; mixTime: number; mixDuration: number; previous: object | null };
    expect(e().mixDuration).toBe(balance.ui.logoRig.tapMixS);
    scene.update(0, 50);
    expect(e().mixTime).toBeCloseTo(0.05, 5);
    expect(e().previous).not.toBeNull();
    for (let i = 0; i < 4; i++) scene.update(0, 50);
    expect(e().mixTime).toBeCloseTo(0.25, 5);
    expect(e().previous).toBeNull();
  });

  it('LOGO-R5 scene shutdown while live fires the live event and the logo is no longer live', () => {
    const { scene, events } = makeLogoHarness();
    scene.create();
    scene.setLogoSlot(slot());
    const n = events.length;
    (scene as unknown as { onShutdown(): void }).onShutdown();
    expect(scene.isLogoLive()).toBe(false);
    expect(events.length).toBe(n + 1);
  });

  it('LOGO-R6 the per-frame step is capped like the hero (maxFrameDeltaMs)', () => {
    const { scene, logoRig, balance } = makeLogoHarness();
    scene.create();
    scene.setLogoSlot(slot());
    scene.update(0, 60_000);
    expect(logoRig()!.time).toBeCloseTo(balance.flow.maxFrameDeltaMs / 1000, 5);
  });

  it('LOGO-R9 clearing the slot hides the rig, stops stepping and fires the live event; re-binding restarts at intro', () => {
    const { scene, logoRig, events } = makeLogoHarness();
    scene.create();
    scene.setLogoSlot(slot());
    for (let i = 0; i < 10; i++) scene.update(0, 50);
    const rig = logoRig()!;
    const before = events.length;
    scene.setLogoSlot(null);
    expect(rig.visible).toBe(false);
    expect(scene.isLogoLive()).toBe(false);
    expect(events.length).toBe(before + 1);
    const t = rig.time;
    scene.update(0, 50);
    expect(rig.time).toBe(t);
    scene.setLogoSlot(slot());
    expect(rig.last).toEqual({ name: 'intro', loop: false, mix: 0 });
    expect(rig.time).toBe(0);
    expect(rig.visible).toBe(true);
  });

  it('LOGO-R4 the rig follows the slot every frame', () => {
    const { scene, logoRig } = makeLogoHarness();
    scene.create();
    const rect = { ...SLOT };
    scene.setLogoSlot({ readRect: () => rect });
    rect.top += 100;
    scene.update(0, 16);
    expect(logoRig()!.y).toBeCloseTo((220 + 100 + 45 - 20) * 1.5);
  });

  it('LOGO-R8 Reduce Motion: no intro, the loop first frame held, taps ignored', () => {
    const { scene, logoRig } = makeLogoHarness({ reduced: true });
    scene.create();
    scene.setLogoSlot(slot());
    const rig = logoRig()!;
    expect(rig.last).toEqual({ name: 'loop', loop: true, mix: 0 });
    expect(scene.isLogoLive()).toBe(true);
    const n = rig.played.length;
    for (let i = 0; i < 40; i++) scene.update(0, 50);
    expect(rig.time).toBe(0);
    scene.tapLogo();
    expect(rig.played.length).toBe(n);
  });

  it('LOGO-R5 rig not loaded or non-WebGL: never live, nothing drawn', () => {
    const a = makeLogoHarness({ logoLoaded: false });
    a.scene.create();
    a.scene.setLogoSlot(slot());
    expect(a.logoRig()).toBeUndefined();
    expect(a.scene.isLogoLive()).toBe(false);
    a.scene.tapLogo(); // no throw

    const b = makeLogoHarness({ webgl: false });
    b.scene.preload();
    expect(b.rigbyLoads).not.toContain('logo');
    b.scene.setLogoSlot(slot());
    expect(b.scene.isLogoLive()).toBe(false);
  });

  it('LOGO-R5 a slot bound before the scene is created is applied once the logo rig exists', () => {
    const { scene, logoRig } = makeLogoHarness();
    scene.setLogoSlot(slot());
    expect(scene.isLogoLive()).toBe(false);
    scene.create();
    expect(logoRig()!.visible).toBe(true);
    expect(scene.isLogoLive()).toBe(true);
    expect(logoRig()!.last.name).toBe('intro');
  });

  it('LOGO-R5 a logo load error stays on the logo path: the background is not failed', () => {
    const h = makeLogoHarness({ logoLoaded: false });
    h.scene.preload();
    const onError = h.loadHandlers.get('loaderror')!;
    onError({ key: 'rigby2d:logo:skeleton' });
    h.scene.create();
    expect(h.events).not.toContain('bg-failed');
    expect(h.registryMap.get('metaBgReady')).toBe(true);
    expect(h.scene.isLogoLive()).toBe(false);
  });

  it('LOGO-R5 a non-logo load error still fails the background', () => {
    const h = makeLogoHarness();
    h.scene.preload();
    h.loadHandlers.get('loaderror')!({ key: 'marsh-bg:fx' });
    h.scene.create();
    expect(h.events).toContain('bg-failed');
  });

  it('LOGO-R4 createPhaserPort forwards metaLogo slot (replayed on ready) and taps to the scene', () => {
    const { scene, gameEvents, logoRig } = makeLogoHarness();
    let ready = false;
    const fakeGame = {
      events: gameEvents,
      scene: { getScenes: () => [], getScene: (k: string) => (k === 'MetaBg' && ready ? scene : undefined) },
    } as unknown as Parameters<typeof createPhaserPort>[0];
    const port = createPhaserPort(fakeGame);
    port.metaLogo!.setSlot(slot());
    ready = true;
    scene.create();
    gameEvents.emit(META_BG_READY_EVENT);
    expect(scene.isLogoLive()).toBe(true);
    for (let i = 0; i < 70; i++) scene.update(0, 50);
    port.metaLogo!.tap();
    expect(logoRig()!.last.name).toBe('tap');
    port.metaLogo!.setSlot(null);
    expect(scene.isLogoLive()).toBe(false);
  });
});
