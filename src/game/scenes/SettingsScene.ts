import Phaser from 'phaser';
import type { SettingsEntry } from '../flow/settingsView';
import { showDomScreen } from './domScreen';
import { bridgeOf } from './phaserPort';

// D4-P4-R2 thin shim: the DOM screen owns Settings (both full screen and overlay fallback).
export class SettingsScene extends Phaser.Scene {
  private entry: SettingsEntry = {};
  constructor() { super('Settings'); }

  init(data: SettingsEntry): void { this.entry = data ?? {}; }

  create(): void {
    if (this.entry.overlay) bridgeOf(this)?.openSettingsOverlay(() => { this.scene.stop(); });
    else showDomScreen(this, 'settings', { returnTo: this.entry.returnTo ?? 'Home' });
  }
}
