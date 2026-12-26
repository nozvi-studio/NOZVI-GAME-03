import Phaser from 'phaser';
import { showDomScreen } from './domScreen';

// D4-P3-R3 thin shim: the DOM screen owns Home.
export class HomeScene extends Phaser.Scene {
  constructor() { super('Home'); }

  create(): void { showDomScreen(this, 'home'); }
}
