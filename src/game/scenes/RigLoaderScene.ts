// SKA-R11 / SKA-R12b persistent loader scene: owns the Phaser loader of the shared SkinRigLoader. Launched once by Boot,
// never slept or stopped and never rendered, so menu navigation, MetaBgScene sleep/wake and runs never drop a rig download.
import Phaser from 'phaser';
import { SnakeRig } from '../art/snakeRig';
import { RIG_LOADER_KEY, skinRigLoaderOf } from '../art/skinRigLoader';

export { RIG_LOADER_KEY };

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
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => loader.detach(this));
  }
}
