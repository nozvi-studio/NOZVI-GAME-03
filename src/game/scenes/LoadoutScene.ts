import Phaser from 'phaser';
import { showDomScreen } from './domScreen';

// D4-P4-R3 thin shim: the DOM screen owns Loadout.
export class LoadoutScene extends Phaser.Scene {
  private level = 1;
  private debug = false;
  private fromResults = false;
  constructor() { super('Loadout'); }

  init(data?: { level?: number; debug?: boolean; fromResults?: boolean }): void {
    this.level = data?.level ?? 1;
    this.debug = data?.debug === true;
    this.fromResults = data?.fromResults === true;
  }

  create(): void {
    showDomScreen(this, 'loadout', { level: this.level, debug: this.debug, fromResults: this.fromResults });
  }
}
