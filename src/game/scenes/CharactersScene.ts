import Phaser from 'phaser';
import { showDomScreen } from './domScreen';

// D4-P3-R3 thin shim: the DOM screen owns Characters.
export class CharactersScene extends Phaser.Scene {
  constructor() { super('Characters'); }

  create(): void { showDomScreen(this, 'characters'); }
}
