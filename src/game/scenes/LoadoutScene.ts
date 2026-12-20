import Phaser from 'phaser';
import { enter } from '../motion';
import { bridgeOf } from './phaserPort';

// D4-P4-R3 thin shim: the DOM screen owns Loadout; close(token) is order-safe.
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
    if (this.cameras?.main) enter(this, [], {});
    const bridge = bridgeOf(this);
    if (!bridge) return;
    const token = bridge.open('loadout', { level: this.level, debug: this.debug, fromResults: this.fromResults });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { bridge.close(token); });
  }
}
