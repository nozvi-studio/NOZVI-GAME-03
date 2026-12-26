import Phaser from 'phaser';
import { getAudioEngine } from '../audio/engine';
import { enter } from '../motion';
import { showDomScreen } from './domScreen';
import { bridgeOf } from './phaserPort';

// D4-P4-R1 thin shim: the DOM screen owns Results.
export class ResultsScene extends Phaser.Scene {
  constructor() { super('Results'); }

  create(data?: { again?: boolean }): void {
    // GAMEOVER-R5 quick restart from the Game Over overlay. Wait for CREATE: inside create() Phaser reports this scene as
    // CREATING (not active), so the port would start the run from a stopped scene whose loader never finishes (white screen).
    // Consume the flag: Phaser keeps the same data object when Results is started later with no data.
    if (data?.again) {
      if (this.cameras?.main) enter(this, [], {});
      const bridge = bridgeOf(this);
      if (!bridge) return;
      // AUD-R8 quick retry skips the DOM mount; cross Results to clear death before the next Game entry.
      getAudioEngine().setScreen('menu');
      data.again = false; this.events.once(Phaser.Scenes.Events.CREATE, () => bridge.playAgain()); return;
    }
    showDomScreen(this, 'results');
  }
}
