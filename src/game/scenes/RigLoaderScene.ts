// ASSET-R2 SKA-R12b persistent loader scene: its Phaser loader runs every download of the asset store and of the shared SkinRigLoader.
// Active from the first frame, never slept or stopped and never rendered, so menu navigation, MetaBgScene sleep/wake and runs never drop a download.
import Phaser from 'phaser';
import { SnakeRig } from '../art/snakeRig';
import { RIG_LOADER_KEY, skinRigLoaderOf } from '../art/skinRigLoader';

export { RIG_LOADER_KEY };

export class RigLoaderScene extends Phaser.Scene {
  constructor() {
    super({ key: RIG_LOADER_KEY, active: true, visible: false });
  }

  create(): void {
    this.scene.setVisible(false);   // Phaser's Systems.start() resets the config's `visible: false` to true on launch
  }

  /** SKA-R12b serve runtime rig requests (Characters, Marble, equip) from now on; SKA-R10 never on Canvas. Boot calls it once Home's files are in. */
  serveSkins(): void {
    if (!SnakeRig.isWebGL(this)) return;
    const loader = skinRigLoaderOf(this);
    if (!loader) return;
    loader.attach(this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => loader.detach(this));
  }
}
