// SKA-R11 / SKA-R12b persistent loader scene: owns the Phaser loader of the shared SkinRigLoader. Launched once by Boot,
// never slept or stopped and never rendered, so menu navigation, MetaBgScene sleep/wake and runs never drop a rig download.
import Phaser from 'phaser';
import { SnakeRig } from '../art/snakeRig';
import { BoardRigLayer, PICKUP_KINDS } from '../art/boardRig';
import { HazardRigLayer } from '../art/hazardRig';
import { hudIconKey, preloadHudIcons } from '../hud/hudIcons';
import { run, x } from '../lab/x';
import { RIG_LOADER_KEY, skinRigLoaderOf } from '../art/skinRigLoader';

export { RIG_LOADER_KEY };

/** SPIKE in-run assets that ?x=lean keeps out of the loading screen. */
export function queueRunAssets(scene: Phaser.Scene): void {
  if (!scene.textures.exists(hudIconKey('star'))) preloadHudIcons(scene.load);
  HazardRigLayer.preload(scene);
  BoardRigLayer.preload(scene, PICKUP_KINDS);
}

export class RigLoaderScene extends Phaser.Scene {
  constructor() {
    super({ key: RIG_LOADER_KEY, visible: false });
  }

  /** SKA-R12b serve runtime rig requests (Characters, Marble, equip); SKA-R10 never on Canvas. */
  create(): void {
    this.scene.setVisible(false);   // Phaser's Systems.start() resets the config's `visible: false` to true on launch
    if (!SnakeRig.isWebGL(this)) return;
    const loader = skinRigLoaderOf(this);
    if (!loader) return;
    loader.attach(this);
    if (x('lean')) window.addEventListener('lab:home-live', () => { window.setTimeout(() => { if (x('gate')) run.pending = new Promise(done => { this.load.once('complete', () => { run.ready = true; done(); }); }); queueRunAssets(this); this.load.once('complete', () => { (window as unknown as { __runReady?: number }).__runReady = Math.round(performance.now()); }); this.load.start(); }, x('gate') ? 0 : 1000); }, { once: true });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => loader.detach(this));
  }
}
