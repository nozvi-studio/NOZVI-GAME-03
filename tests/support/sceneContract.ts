// Mounts the real GameScene (create / update / shutdown), and HudScene over it, on the boundary doubles with a real session.
// The test file must mock `phaser`, the three rig modules and `ui/background` (see gameScene.contract.test.ts).
import { vi } from 'vitest';
import type { SimSnapshot } from '../../src/core';
import { GameScene } from '../../src/game/scenes/GameScene';
import { HudScene } from '../../src/game/scenes/HudScene';
import { memoryStore, SAVE_KEY, type KeyValueStore, type SaveDataV2 as SaveData } from '../../src/meta';
import { createSession } from '../../src/session';
import { loadBalance } from './balance';
import { fakeBridge } from './fakeBridge';
import { playerStore } from './playerStore';
import { DrawObject, sceneHarness, Signals } from './scene';
import { recordingGraphics } from './sceneFakes';

export const FRAME_MS = 50;

/** `newPlayer`: the first run is still to play (ONB-R4). `store`: a save to go on from. `touch`: a touch device (mountPair). */
type Opts = { startLevel?: number; save?: Partial<SaveData>; newPlayer?: boolean; store?: KeyValueStore; touch?: boolean };

export function mountGame(opts: Opts = {}) {
  const browser = new Signals(), doc = new Signals(), media = new Signals();
  const document = { hidden: false, addEventListener: doc.on.bind(doc), removeEventListener: doc.off.bind(doc) };
  vi.stubGlobal('document', document);
  vi.stubGlobal('window', { addEventListener: browser.on.bind(browser), removeEventListener: browser.off.bind(browser),
    matchMedia: () => ({ matches: false, addEventListener: media.on.bind(media), removeEventListener: media.off.bind(media) }) });
  const balance = loadBalance();
  const store = opts.store ?? (opts.newPlayer ? memoryStore() : playerStore());
  if (opts.save) store.set(SAVE_KEY, JSON.stringify({ version: 2, data: opts.save }));
  const session = createSession({ balance, store, newSeed: () => 7, today: () => 20_000, now: () => 0 });
  session.startRun(opts.startLevel ?? 1);
  const h = sceneHarness(), game = new GameScene();
  h.registry.set('balance', balance); h.registry.set('session', session);
  const add = h.scene.add;
  Object.assign(game, h.scene, {
    time: { ...h.scene.time, now: 1000 },
    add: { ...add,
      graphics: () => recordingGraphics(add.graphics()),
      image: (x: number, y: number, key: string) => { const o = add.image(x, y, key); o.width = o.height = 200; return o; },
      renderTexture: (_x: number, _y: number, width: number) => {
        const camera = { zoom: 1, setZoom(z: number) { this.zoom = z; return this; }, setOrigin() { return this; } };
        const t = Object.assign(new DrawObject(), { width, camera });
        t.draw = (parts?: unknown) => { t.commands.push(['draw', ...[parts].flat().map(p => ({ part: p, alpha: (p as DrawObject).alpha }))]); return t; };
        h.objects.push(t);
        return t;
      } },
    game: { events: h.scene.game.events, canvas: { addEventListener() {}, removeEventListener() {} }, loop: { actualFps: 60 } },
    textures: { ...h.scene.textures, exists: (k: string) => /\/head\//.test(k) || h.scene.textures.exists(k) },
    children: { getByName: () => null },
  });
  let time = 1000;
  const update = (ms = FRAME_MS): void => { time += ms; (game as unknown as { time: { now: number } }).time.now = time; game.update(time, ms); };
  /** The board's graphics children, bottom first: the drop shadow and then the nine draw layers. */
  const layers = () => {
    const [shadow, ground, skinFx, terrain, hazards, mango, skills, snake, overlay, effects] =
      h.last('board').list.filter(o => (o as unknown as { kind?: string }).kind === 'graphics');
    return { shadow: shadow!, ground: ground!, skinFx: skinFx!, terrain: terrain!, hazards: hazards!, mango: mango!, skills: skills!,
      snake: snake!, overlay: overlay!, effects: effects! };
  };
  return {
    h, game, session, balance, browser, doc, document, update, layers,
    /** Runs the countdown and gives the first input, so the sim is running. */
    play(): void {
      for (let k = 0; game.flow.status === 'countdown' && k < 200; k++) update();
      game.turn(0, -1);
    },
    /** From now on the scene sees `snapshot`, and each frame returns the queued events. */
    script(snapshot: () => SimSnapshot, events: () => ReturnType<typeof session.frame> = () => []) {
      return { snapshot: vi.spyOn(session, 'snapshot').mockImplementation(snapshot),
        frame: vi.spyOn(session, 'frame').mockImplementation(events) };
    },
  };
}

/** The real HudScene over a mounted GameScene, as beginRun leaves them: Game created first, then Hud launched. */
export function mountPair(opts: Opts = {}) {
  const g = mountGame(opts);
  const h = sceneHarness(), hud = new HudScene();
  h.scene.sys.game.device.input.touch = opts.touch ?? false;
  const started: string[] = [], startData: unknown[] = [], stopped: string[] = [];
  const { ui, bridge } = fakeBridge(event => g.h.scene.game.events.emit(event));
  h.registry.set('uiBridge', bridge); h.registry.set('session', g.session); h.registry.set('balance', g.balance);
  const keyboard = new Signals();
  Object.assign(hud, h.scene, {
    game: { events: g.h.scene.game.events, canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 720, height: 1280 }) } },
    input: Object.assign(h.scene.input, { keyboard }),
    cameras: undefined,
    scene: { get: (k: string) => (k === 'Game' ? g.game : null), start: (k: string, d?: unknown) => { started.push(k); startData.push(d); },
      stop: (k: string) => stopped.push(k), isActive: () => false },
  });
  g.game.create();
  hud.create();
  let hudTime = 1000;
  return { ...g, hud, hudH: h, ui, bridge, keyboard, started, startData, stopped,
    /** One Phaser step: HudScene first, then GameScene (main.contract.test.ts pins that order). */
    step(ms = FRAME_MS): void { hudTime += ms; hud.update(hudTime); g.update(ms); },
    message(): string { const m = h.find('bar-message'); return m.visible ? m.text : ''; },
    click(name: string): void { h.find(name).emit('pointerdown'); h.find(name).emit('pointerup'); },
  };
}
