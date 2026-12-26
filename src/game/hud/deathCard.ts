// GAMEOVER-R1..R5 the Game Over card as the JuicePlayer drives it: the DOM card, and the live hero in its slot.
import type Phaser from 'phaser';
import { SnakeRig } from '../art/snakeRig';
import { isRiggedSkin, shouldUseSkinRig } from '../art/snakeRigModel';
import { activeSkin } from '../art/skins';
import type { GameBalance } from '../config/gameBalance';
import type { UiBridge } from '../dom/uiBridge';
import type { DeathCardView, DeathExit } from '../juice/JuicePlayer';
import { reduceMotion } from '../render/palette';
import type { DeathHero } from './DeathHero';

export function deathCardView(scene: Phaser.Scene, overlays: UiBridge['overlays'], balance: GameBalance, hero: DeathHero): DeathCardView {
  const { skipLockMs: lockMs, continueMs } = balance.juice.death;
  let skipFn: ((exit?: DeathExit) => void) | null = null;
  // A choice made during the skip lock waits here until the player arms the skip.
  let pending: DeathExit | null = null;
  const onChoice = (choice: DeathExit): void => {
    if (skipFn) skipFn(choice);
    else pending = choice;
  };
  return {
    show(): void {
      const skin = activeSkin();
      const live = shouldUseSkinRig({
        isWebGL: SnakeRig.isWebGL(scene),
        reduced: reduceMotion(),
        skin,
        rigLoaded: SnakeRig.isLoaded(scene, skin),
      });
      const onSlot = live && isRiggedSkin(skin) ? (readRect: Parameters<DeathHero['show']>[0]) => hero.show(readRect, skin) : undefined;
      overlays.deathCard({ lockMs, continueMs, onChoice }, { skin, live, onSlot });
    },
    armSkip(onSkip: (exit?: DeathExit) => void): void {
      skipFn = onSkip;
      if (!pending) return;
      const choice = pending;
      pending = null;
      onSkip(choice);
    },
    destroy(): void {
      skipFn = null;
      pending = null;
      hero.destroy();
      overlays.hideAll();
    },
  };
}
