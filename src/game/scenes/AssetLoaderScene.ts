// ASSET-R2 a scene without a picture: its Phaser loader runs every download of the asset store. Active from the first frame and never
// stopped, so no navigation drops a file. Skin rigs have their own loader (RigLoaderScene): a preview must not wait for a bundle.
import Phaser from 'phaser';
import { ASSET_LOADER_KEY } from '../assets/gameAssets';

export class AssetLoaderScene extends Phaser.Scene {
  constructor() {
    super({ key: ASSET_LOADER_KEY, active: true });
  }

  create(): void {
    this.scene.setVisible(false); // no empty render pass; Phaser resets `visible: false` from the config when a scene starts
  }
}
