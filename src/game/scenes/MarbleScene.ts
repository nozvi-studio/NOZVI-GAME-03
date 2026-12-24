import Phaser from 'phaser';
import { showDomScreen } from './domScreen';

// MM-R30 thin shim: the DOM screen owns the Marble machine.
export class MarbleScene extends Phaser.Scene {
  constructor() { super('Marble'); }

  create(): void { showDomScreen(this, 'marble', {}); }
}
