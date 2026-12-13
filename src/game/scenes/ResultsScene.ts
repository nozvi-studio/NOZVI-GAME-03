import Phaser from 'phaser';
import { getAudioEngine } from '../audio/engine';
import { enter } from '../motion';
import { bridgeOf } from './phaserPort';

// D4-P4-R1 thin shim: the DOM screen owns Results; close(token) is order-safe.
export class ResultsScene extends Phaser.Scene {
  constructor() { super('Results'); }

  create(data?: { again?: boolean }): void {
    if (this.cameras?.main) enter(this, [], {});
    const bridge = bridgeOf(this);
    if (!bridge) return;
    // GAMEOVER-R5 quick restart from the Game Over overlay. Wait for CREATE: inside create() Phaser reports this scene as
    // CREATING (not active), so the port would start the run from a stopped scene whose loader never finishes (white screen).
    // Consume the flag: Phaser keeps the same data object when Results is started later with no data.
    if (data?.again) {
      // AUD-R8 quick retry skips the DOM mount; cross Results to clear death before the next Game entry.
      getAudioEngine().setScreen('menu');
      data.again = false; this.events.once(Phaser.Scenes.Events.CREATE, () => bridge.playAgain()); return;
    }
    const token = bridge.open('results');
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { bridge.close(token); });
  }
}
