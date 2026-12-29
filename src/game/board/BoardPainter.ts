// Draws one snapshot into the board layers, in draw order, and hands the head and rigs their frame.
import type { SimSnapshot } from '../../core';
import { boardArtPoses } from '../art/boardArt';
import type { BoardArtLayer } from '../art/BoardArtLayer';
import type { GameBalance } from '../config/gameBalance';
import type { FlowStatus } from '../flow/runFlow';
import { BOARD, cellPx } from '../layout';
import type { Motion } from '../motion';
import { mangoGrow } from '../motion/curves';
import { drawBlasts } from '../render/blasts';
import { drawCycles } from '../render/cycles';
import { drawFixedTerrain, invulnAlpha } from '../render/fixedTerrain';
import { drawHazards, drawTerrains } from '../render/hazards';
import { HitBeats, telegraphEdges } from '../render/hitBeat';
import { createJellyBodyState, resetJellyBodyState, triggerGulp, type JellyBodyState } from '../render/jellyBodyModel';
import { drawMango } from '../render/mango';
import { drawMovers } from '../render/movers';
import { drawShrink } from '../render/shrink';
import { drawSkillObjects, drawSkillOverlay } from '../render/skills';
import { drawSkinFx } from '../render/skinFx';
import { skinFxStep, skinFxTrail } from '../render/skinFxModel';
import { drawSnake, type JellyDrawOptions } from '../render/snake';
import { SnakeFade } from '../render/SnakeFade';
import { telegraphCtx, type TelegraphCtx } from '../render/telegraph';
import { drawIceArrow, drawTiles } from '../render/tiles';
import type { BoardFx } from './BoardFx';
import type { BoardRigs } from './BoardRigs';
import type { BoardPrefs, BoardView } from './BoardView';
import type { HeadView } from './HeadView';

export class BoardPainter {
  private readonly beats: HitBeats;
  private readonly tel: TelegraphCtx;
  private prev: SimSnapshot | null = null;
  private readonly jellyState: JellyBodyState = createJellyBodyState();
  private readonly jellyOpts: JellyDrawOptions;
  private readonly fade: SnakeFade;
  private readonly headPt = { x: 0, y: 0 };
  private readonly tailPt = { x: 0, y: 0 };

  constructor(motion: Motion, private readonly balance: GameBalance, private readonly prefs: BoardPrefs,
    private readonly view: BoardView, private readonly fx: BoardFx, private readonly head: HeadView, private readonly rigs: BoardRigs,
    private readonly art: BoardArtLayer | null = null) {
    this.beats = new HitBeats(motion, balance.motion);
    this.tel = telegraphCtx(balance, key => this.beats.scale(key));
    this.fade = new SnakeFade(() => view.addComposite('snake-fade'));
    this.jellyOpts = { state: this.jellyState, cfg: balance.ui.jellyBody, timeMs: 0, reduced: prefs.reduced, manaReady: false }; // BODY-JELLY-R10
  }

  reset(): void {
    resetJellyBodyState(this.jellyState); // BODY-JELLY-R10
    this.art?.reset();
  }

  /** Starts the hit beat of every warning that turned into a hit since the last frame. */
  beat(snapshot: SimSnapshot): void {
    this.beats.play(telegraphEdges(this.prev, snapshot));
    this.prev = snapshot;
  }

  gulp(time: number, golden: boolean): void {
    triggerGulp(this.jellyState, time, golden, this.balance.ui.jellyBody); // BODY-JELLY-R10
  }

  draw(snapshot: SimSnapshot, time: number, dtMs: number, status: FlowStatus): void {
    this.view.followShake();
    const cell = cellPx(this.view.cols), p = this.prefs.palette, reduced = this.prefs.reduced;
    for (const layer of Object.values(this.view.layers)) layer.clear();
    this.drawGround(snapshot, time, cell, status === 'playing');
    this.drawDangers(snapshot, time, cell);
    // RIG-BOARD-R6 ANIM-PICKUP-R2 ANIM-PICKUP-R5 Sync pickup poses before drawing fallbacks while keeping the existing juice.
    this.rigs.syncPickups(snapshot, cell);
    const { layers, look } = this.view, mo = this.balance.motion;
    drawMango(layers.mango, snapshot, cell, p, look, time, reduced, mangoGrow(time, this.fx.mangoBornAt, mo.popInMs, mo.overshoot, mo.popFromScale), this.rigs.rigged);
    // BOARD-ART-R1 the snip wall is a picture
    drawSkillObjects(layers.skills, snapshot, cell, p, look, this.balance, time, this.rigs.rigged, !this.art);
    this.drawSnakeAndHead(snapshot, time, dtMs, cell, status === 'paused');
    drawSkillOverlay(layers.overlay, snapshot, cell, BOARD.size);
    this.drawArrow(snapshot, cell);
    this.fx.effects.draw(layers.effects, p);
    const h = snapshot.snake[0];
    if (h) {
      this.headPt.x = (h.x + 0.5) * cell;
      this.headPt.y = (h.y + 0.5) * cell;
    }
    this.fx.steer.update(time, h ? this.headPt : null);
  }

  destroy(): void {
    this.beats.clear();
    this.art?.destroy();
  }

  /** Tiles, then the skin particles below everything that can hurt. */
  private drawGround(snapshot: SimSnapshot, time: number, cell: number, playing: boolean): void {
    const { layers } = this.view;
    this.drawFloorTiles(snapshot, cell);
    const tail = snapshot.snake[snapshot.snake.length - 1];
    if (tail) {
      this.tailPt.x = tail.x + 0.5;
      this.tailPt.y = tail.y + 0.5;
      skinFxTrail(this.fx.skinFx, time, this.tailPt, playing, Math.random); // MEC-011-R23 presentation RNG only
    }
    drawSkinFx(layers.skinFx, skinFxStep(this.fx.skinFx, time), time, cell); // MEC-011-R22/R23/R24
  }

  // BOARD-ART-R1 ice and its arrow are pictures, placed with the other pieces in drawDangers; mud is still drawn by code.
  private drawFloorTiles(snapshot: SimSnapshot, cell: number): void {
    const { layers, look } = this.view, tiles = this.art ? snapshot.tiles.filter(t => t.family !== 'ice') : snapshot.tiles;
    drawTiles(layers.ground, tiles, cell, this.tel, this.prefs.reduced, look);
  }

  private drawArrow(snapshot: SimSnapshot, cell: number): void {
    if (!this.art) drawIceArrow(this.view.layers.overlay, snapshot, cell, this.view.look); // BOARD-ART-R2
  }

  private drawDangers(snapshot: SimSnapshot, time: number, cell: number): void {
    const { layers, look } = this.view, { balance, tel } = this, reduced = this.prefs.reduced, rigged = this.rigs.useHazardRig;
    drawTerrains(layers.terrain, snapshot.terrains, cell, look, balance, reduced, tel);
    drawFixedTerrain(layers.hazards, snapshot.fixedTerrain, cell, look, balance, reduced, tel, rigged);
    const coded = this.art ? snapshot.hazards.filter(h => h.type !== 'maze') : snapshot.hazards; // BOARD-ART-R1 hedges are pictures
    drawHazards(layers.hazards, coded, cell, look, balance, reduced, tel, rigged);
    this.rigs.syncHazards(snapshot, cell);
    if (this.art) { // BOARD-ART-R1 all pieces are pictures; the bird (random director only) is still drawn by code
      this.art.sync(boardArtPoses(snapshot, { tel, reduced, cfg: balance.ui.boardArt, crumbleMs: balance.hazard.crumbleMs }), cell);
      if (snapshot.families.bird) {
        const bird = { ...snapshot, families: { ...snapshot.families, coconut: [], npc: [] } };
        drawMovers(layers.hazards, bird, cell, tel, reduced, look);
      }
    } else { // BOARD-ART-R2
      drawCycles(layers.hazards, snapshot, cell, tel, reduced, look);
      drawMovers(layers.hazards, snapshot, cell, tel, reduced, look);
      drawBlasts(layers.hazards, snapshot, cell, tel, reduced, look);
      drawShrink(layers.hazards, snapshot, cell, time, tel, reduced, look);
    }
  }

  private drawSnakeAndHead(snapshot: SimSnapshot, time: number, dtMs: number, cell: number, paused: boolean): void {
    const { layers, look } = this.view, effects = this.fx.effects, reduced = this.prefs.reduced;
    this.jellyOpts.timeMs = time;
    this.jellyOpts.reduced = reduced;
    this.jellyOpts.manaReady = snapshot.skills.some(sk => sk.id !== null && sk.affordable && !sk.active);
    drawSnake(layers.snake, snapshot, cell, look, Math.max(effects.gulp, effects.pop), this.balance.ui.capy.headCellScale, false,
      effects.turnBulge * (this.balance.juice.events.turnBodyBulge - 1), this.jellyOpts);
    layers.snake.setAlpha(1);
    this.head.draw(snapshot, time, dtMs, cell, effects.turnDeg, paused);
    this.fade.apply(invulnAlpha(snapshot.invuln, time, reduced, this.balance.ui), [layers.snake, ...this.head.parts]); // MEC-019-R7
  }
}
