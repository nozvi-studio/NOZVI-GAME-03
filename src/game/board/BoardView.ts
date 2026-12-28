// GRID-R3 GRID-R6 the board on screen: biome background, frame, ground, clip and layers; grid and biome changes, zoom and shake.
import Phaser from 'phaser';
import type { SimSnapshot } from '../../core';
import { BOARD, cellPx, RENDER_SCALE } from '../layout';
import { buildBoardTexture, drawBoardFrame, drawBoardShadow } from '../render/board';
import { boardLook, type BoardLook } from '../render/biomePalette';
import { FRAME } from '../render/boardParts';
import type { Palette } from '../render/palette';
import { BoardPlacement, resizeView, shakeSteps } from '../render/resizeView';
import { screenBackground } from '../ui/background';

/** The player's look settings, shared by the board parts; the scene rewrites them when Settings closes. */
export interface BoardPrefs { palette: Palette; reduced: boolean }

export type BoardLayers = Record<'ground' | 'skinFx' | 'terrain' | 'hazards' | 'mango' | 'skills' | 'snake' | 'overlay' | 'effects', Phaser.GameObjects.Graphics>;

/** What has to follow a grid change besides the board itself. */
export interface GridFollower {
  /** Before the zoom: move what is already on the board to the new grid. */
  regrid(from: number, to: number): void;
  /** After the board is redrawn: take the new cell size. */
  recell(cell: number): void;
}

export class BoardView {
  readonly container: Phaser.GameObjects.Container;
  readonly layers: BoardLayers;
  look: BoardLook = boardLook(1);
  private readonly border: Phaser.GameObjects.Graphics;
  private readonly shadow: Phaser.GameObjects.Graphics;
  private readonly clip: Phaser.GameObjects.Graphics;
  /** GRID-R6 running zoom tween and the board offset it contributes. */
  private zoomTween: Phaser.Tweens.Tween | null = null;
  private place = new BoardPlacement();
  private shakeTween: Phaser.Tweens.TweenChain | null = null;
  private bg?: Phaser.GameObjects.Image;
  private destroyed = false;

  /** `lookStale`: the next sync rebuilds the look even if the biome has not changed. */
  constructor(private readonly scene: Phaser.Scene, private readonly prefs: BoardPrefs, private readonly resizeMs: number,
    public cols: number, public lookStale: boolean) {
    const cell = cellPx(cols);
    this.setBackground(this.look.biome);
    this.border = scene.add.graphics().setName('board-border').setPosition(BOARD.x, BOARD.y);
    drawBoardFrame(this.border, this.look, BOARD.size, cell);
    const image = scene.add.image(0, 0, buildBoardTexture(scene, this.look, cols)).setOrigin(0).setDisplaySize(BOARD.size, BOARD.size);
    this.shadow = scene.add.graphics();
    drawBoardShadow(this.shadow, this.look, BOARD.size, cell);
    this.container = scene.add.container(BOARD.x, BOARD.y, [image, this.shadow]).setName('board');
    // The order of these calls is the draw order.
    this.layers = {
      ground: scene.add.graphics(),
      skinFx: scene.add.graphics(),
      terrain: scene.add.graphics(),
      hazards: scene.add.graphics(),
      mango: scene.add.graphics(),
      skills: scene.add.graphics(),
      snake: scene.add.graphics(),
      overlay: scene.add.graphics(),
      effects: scene.add.graphics(),
    };
    this.container.add(Object.values(this.layers));
    this.clip = scene.add.graphics().setName('board-clip').setPosition(BOARD.x, BOARD.y).setVisible(false);
    this.drawClip(cell);
    this.container.setMask(this.clip.createGeometryMask());
    scene.renderer?.on('restorewebgl', this.onRestore);
  }

  /** GRID-R3 the floor is a drawn texture: it is empty after a lost WebGL context, so the next sync draws it again. */
  private readonly onRestore = (): void => { this.lookStale = true; };

  /** GRID-R3 + GRID-R6 follow the snapshot's look and grid; one rebuild with the new look when a biome change moves both. */
  sync(snapshot: SimSnapshot, follower: GridFollower): void {
    const lookChanged = this.lookStale || snapshot.biome !== this.look.biome;
    if (lookChanged) {
      this.look = boardLook(snapshot.biome);
      this.lookStale = false;
      this.setBackground(this.look.biome);
    }
    if (snapshot.board.cols !== this.cols) this.onGrid(snapshot.board.cols, follower);
    else if (lookChanged) {
      drawBoardFrame(this.border.clear(), this.look, BOARD.size, cellPx(this.cols));
      buildBoardTexture(this.scene, this.look, this.cols);
    }
  }

  /** The look settings changed: redraw the frame and background now, the texture on the next draw. */
  restyle(): void {
    this.lookStale = true;
    drawBoardFrame(this.border.clear(), this.look, BOARD.size, cellPx(this.cols));
    this.setBackground(this.look.biome);
  }

  /** A board-sized texture right below the overlay layer, as sharp as the canvas (D3-R7b).
   * What is drawn into it lands where the layers would show it. */
  addComposite(name: string): Phaser.GameObjects.RenderTexture {
    const px = BOARD.size * RENDER_SCALE;
    const composite = this.scene.add.renderTexture(0, 0, px, px).setOrigin(0).setScale(1 / RENDER_SCALE).setName(name);
    composite.camera.setOrigin(0).setZoom(RENDER_SCALE);
    this.container.addAt(composite, this.container.getIndex(this.layers.overlay));
    return composite;
  }

  /** Puts the board back at rest for a new run. */
  reset(): void {
    this.scene.tweens.killTweensOf(this.container);
    this.zoomTween?.stop();
    this.zoomTween = null;
    this.shakeTween?.stop();
    this.shakeTween = null;
    this.place = new BoardPlacement();
    this.container.setScale(1);
    this.placeBoard();
  }

  /** The frame and clip stay on the board rect: only shake moves them, never the zoom offset. */
  followShake(): void {
    this.clip.setPosition(this.place.clipX(BOARD.x), this.place.clipY(BOARD.y));
    this.border.setPosition(this.place.clipX(BOARD.x), this.place.clipY(BOARD.y));
  }

  shake(px: number, ms: number): void {
    // GRID-R6 shake writes only the shake part of the placement, so a running zoom composes with it
    this.shakeTween?.stop();
    const st = { x: this.place.shakeX, y: this.place.shakeY };
    const apply = (): void => {
      this.place.shakeX = st.x;
      this.place.shakeY = st.y;
      this.placeBoard();
    };
    this.shakeTween = this.scene.tweens.chain({
      targets: st,
      tweens: shakeSteps(px, ms, apply),
      onComplete: () => {
        st.x = 0;
        st.y = 0;
        apply();
        this.shakeTween = null;
      },
    });
  }

  /** The graphics themselves go with the scene's display list; the mask does not. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.renderer?.off('restorewebgl', this.onRestore);
    this.container.clearMask(true);
  }

  // D3-R9 R6 dim screen background per biome, below the board (depth -1000).
  private setBackground(biome: number): void {
    this.bg?.destroy();
    this.bg = screenBackground(this.scene, biome, true);
  }

  /** GRID-R3 the single place that reacts to a grid change: ground texture, frame, shadow, clip and the cell px of the board effects. */
  private onGrid(cols: number, follower: GridFollower): void {
    const from = this.cols, cell = cellPx(cols);
    follower.regrid(from, cols);
    this.zoomBoard(from, cols);
    this.cols = cols;
    buildBoardTexture(this.scene, this.look, cols);
    drawBoardFrame(this.border.clear(), this.look, BOARD.size, cell);
    drawBoardShadow(this.shadow.clear(), this.look, BOARD.size, cell);
    this.drawClip(cell);
    follower.recell(cell);
  }

  /** GRID-R6 tween the board container from the old cell size to the new one (the sim does not wait); Reduce Motion snaps. */
  private zoomBoard(from: number, to: number): void {
    this.zoomTween?.stop();
    this.zoomTween = null;
    if (this.prefs.reduced) {
      this.applyZoom(1, 0);
      return;
    }
    const state = { t: 0 };
    const set = (t: number): void => {
      const v = resizeView(BOARD.size, from, to, t);
      this.applyZoom(v.scale, v.offset);
    };
    set(0);
    this.zoomTween = this.scene.tweens.add({
      targets: state,
      t: 1,
      duration: this.resizeMs,
      ease: Phaser.Math.Easing.Cubic.Out,
      onUpdate: () => set(state.t),
      onComplete: () => {
        set(1);
        this.zoomTween = null;
      },
    });
  }

  private applyZoom(scale: number, offset: number): void {
    this.place.zoom = offset;
    this.container.setScale(scale);
    this.placeBoard();
  }

  private placeBoard(): void {
    this.container.setPosition(this.place.x(BOARD.x), this.place.y(BOARD.y));
  }

  private drawClip(cell: number): void {
    this.clip.clear().fillStyle(0xffffff).fillRoundedRect(0, 0, BOARD.size, BOARD.size, cell * FRAME.groundRadius);
  }
}
