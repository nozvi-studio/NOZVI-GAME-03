// P3a-R1..R9: the JuicePlayer of a run: sounds, haptics (through the gated buzz), board / screen visuals and the death sequence.
import type Phaser from 'phaser';
import type { BoardSize, SimSnapshot } from '../../core';
import type { Session } from '../../session';
import type { Synth } from '../audio/synth';
import type { GameBalance } from '../config/gameBalance';
import type { UiBridge } from '../dom/uiBridge';
import { isFirstRun } from '../flow/firstRun';
import { colorOf } from '../juice/colors';
import { JuicePlayer, type BoardFxSink, type DeathExit } from '../juice/JuicePlayer';
import { ScreenFx } from '../juice/ScreenFx';
import type { JuiceHud } from '../juice/types';
import { currentPalette } from '../render/palette';
import { deathCardView } from './deathCard';
import type { DeathHero } from './DeathHero';

/** What the effects need from the scene that draws the board; GameScene is one. */
export interface JuiceBoard extends BoardFxSink {
  snapshot(): Readonly<SimSnapshot> | null;
  /** ANIM-HAZ-RIG-R8 */
  hazardDeathHoldMs(): number;
}

export interface RunJuiceDeps {
  balance: GameBalance;
  session: Session;
  synth: Pick<Synth, 'play' | 'buzz'>;
  board: JuiceBoard;
  anchors: JuiceHud;
  overlays: UiBridge['overlays'];
  hero: DeathHero;
  leave(exit: DeathExit): void;
}

export function createRunJuice(scene: Phaser.Scene, deps: RunJuiceDeps): JuicePlayer {
  const { balance, session, board } = deps;
  const { perf, skill } = balance.juice;
  const grid = (): BoardSize => board.snapshot()?.board ?? balance.board;
  return new JuicePlayer({
    balance,
    synth: deps.synth,
    board,
    screen: new ScreenFx(scene, deps.anchors, id => colorOf(id, currentPalette()), perf, skill.iconRingScale, balance.juice),
    settings: () => {
      const s = session.save().settings;
      return { sound: s.sfxVolume > 0, haptics: s.haptics };
    },
    headCell: () => { // MOT-3-R8
      const head = board.snapshot()?.snake[0];
      return head ? { x: head.x, y: head.y } : null;
    },
    deathHoldMs: () => board.hazardDeathHoldMs(), // ANIM-HAZ-RIG-R8
    grid, // GRID-R3 current grid; JuicePlayer undoes a boardResized for older events
    makeCard: () => deathCardView(scene, deps.overlays, balance, deps.hero, isFirstRun(board.snapshot())), // ONB-R12
    later: (ms, fn) => scene.time.delayedCall(ms, fn),
    onDone: exit => deps.leave(exit),
  });
}
