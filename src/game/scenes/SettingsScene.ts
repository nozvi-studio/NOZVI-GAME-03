import Phaser from 'phaser';
import { showDomScreen } from './domScreen';

// D4-P4-R2 thin shim: the DOM screen owns Settings. Over a paused run it opens without this scene (bridge.openSettingsOverlay).
export class SettingsScene extends Phaser.Scene {
  private returnTo = 'Home';
  constructor() { super('Settings'); }

  init(data?: { returnTo?: string }): void { this.returnTo = data?.returnTo ?? 'Home'; }

  create(): void { showDomScreen(this, 'settings', { returnTo: this.returnTo }); }
}
