// The live rigs on the board: hazard rigs (rock / fence) and pickup / tile rigs, their events, sync and lifetime.
import type Phaser from 'phaser';
import type { SimEvent, SimSnapshot } from '../../core';
import { BoardRigLayer, PICKUP_KINDS } from '../art/boardRig';
import { HazardRigLayer } from '../art/hazardRig';
import type { GameBalance } from '../config/gameBalance';
import type { BoardLayers } from './BoardView';

type Died = Extract<SimEvent, { type: 'died' }>;
type ShieldBroke = Extract<SimEvent, { type: 'shieldBroke' }>;

export class BoardRigs {
  private hazardRig: HazardRigLayer | null = null; // ANIM-HAZ-RIG-R1
  private boardRig: BoardRigLayer | null = null;
  private deathHit = false; // ANIM-HAZ-RIG-R8 the last death played a rock/fence hit animation
  /** The hazard rigs are on: the procedural rock and fence art is skipped. */
  useHazardRig = false;

  constructor(private readonly scene: Phaser.Scene, private readonly board: Phaser.GameObjects.Container,
    private readonly layers: BoardLayers, private readonly balance: GameBalance) {}

  sync(reduced: boolean): void {
    this.syncHazardRig(reduced);
    this.syncBoardRig(reduced);
  }

  reset(): void {
    this.hazardRig?.reset();
    this.boardRig?.reset(); // RIG-BOARD-R9
    this.deathHit = false;
  }

  /** RIG-BOARD-R9 the board rigs hear a frame's events before they are synced to it. */
  onEvents(events: SimEvent[], snapshot: SimSnapshot): void {
    this.boardRig?.onEvents(events, snapshot);
  }

  // ANIM-HAZ-RIG-R8 timed rock/fence die as 'rock'/'fence', fixed terrain as 'terrain'; the layer checks the hit cell really is a rig.
  onDeath(event: Died, snapshot: SimSnapshot): void {
    this.deathHit = this.useHazardRig && (event.cause === 'rock' || event.cause === 'fence' || event.cause === 'terrain')
      && (this.hazardRig?.onDeathHit(event.x, event.y, snapshot.dir, this.scene.time.now) ?? false);
  }

  onShieldBroke(event: ShieldBroke, snapshot: SimSnapshot): void { // ANIM-HAZ-RIG-R4
    if (this.useHazardRig) this.hazardRig?.onShieldBroke(event.x, event.y, snapshot.dir, snapshot.timeMs);
  }

  syncHazards(snapshot: SimSnapshot, cell: number): void {
    if (this.useHazardRig) this.hazardRig?.sync(snapshot, cell, this.scene.time.now);
  }

  syncPickups(snapshot: SimSnapshot, cell: number): void {
    this.boardRig?.sync(snapshot, cell);
  }

  /** The pickups drawn as rigs this frame; their procedural art is skipped. */
  get rigged(): ReadonlySet<string> | undefined { return this.boardRig?.rigged; }
  get hazardCount(): number { return this.useHazardRig ? this.hazardRig?.liveCount ?? 0 : 0; }
  get boardCount(): number { return this.boardRig?.liveCount ?? 0; }
  get fallbackCount(): number { return this.boardRig?.fallbackCount ?? 0; }

  /** ANIM-HAZ-RIG-R8 Game Over card delay so the rock/fence hit animation plays first. */
  deathHoldMs(): number {
    return this.deathHit ? this.balance.ui.hazardRig.deathHoldMs : 0;
  }

  destroy(): void {
    this.hazardRig?.destroy();
    this.hazardRig = null;
    this.useHazardRig = false;
    this.boardRig?.destroy(); // RIG-BOARD-R9
    this.boardRig = null;
  }

  // ANIM-HAZ-RIG-R1 Rigby2D rock/fence on WebGL with both rigs loaded and Reduce Motion off; otherwise procedural art.
  private syncHazardRig(reduced: boolean): void {
    const want = HazardRigLayer.isWebGL(this.scene) && !reduced && HazardRigLayer.isLoaded(this.scene);
    if (want && !this.hazardRig) this.hazardRig = new HazardRigLayer(this.scene, this.board, this.layers.hazards, this.balance);
    if (!want && this.hazardRig) {
      this.hazardRig.destroy();
      this.hazardRig = null;
    }
    this.useHazardRig = want && this.hazardRig !== null;
  }

  // RIG-BOARD-R4 RIG-BOARD-R8 Insert pickups above the skill layer and recreate the layer after Reduce Motion.
  private syncBoardRig(reduced: boolean): void {
    const want = BoardRigLayer.isWebGL(this.scene) && !reduced;
    if (want && !this.boardRig) {
      const kinds = BoardRigLayer.loadedKinds(this.scene, PICKUP_KINDS);
      this.boardRig = new BoardRigLayer(this.scene, this.board, { items: this.layers.skills }, this.balance, kinds);
    }
    if (!want && this.boardRig) {
      this.boardRig.destroy();
      this.boardRig = null;
    }
  }
}
