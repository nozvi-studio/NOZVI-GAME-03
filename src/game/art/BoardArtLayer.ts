// BOARD-ART-R1 R2 R4 R7 the sprites of the board pieces: one texture, three groups in the board, sprites reused in draw order.
import type Phaser from 'phaser';
import type { BoardLayers } from '../board/BoardView';
import type { ArtPose } from './boardArt';
import { BOARD_ART, type FrameTable } from './boardArt/frames';

type Board = Phaser.GameObjects.Container;
type Layers = Pick<BoardLayers, 'ground' | 'hazards' | 'overlay'>;
type Group = { readonly box: Phaser.GameObjects.Container; readonly sprites: Phaser.GameObjects.Image[] };

export class BoardArtLayer {
  private readonly groups: Record<ArtPose['layer'], Group>;

  /** Null when the picture or its frame table did not load: the painter then keeps the code drawing. */
  static create(scene: Phaser.Scene, board: Board, layers: Layers, fill: number): BoardArtLayer | null {
    const table = scene.textures.exists(BOARD_ART.key) ? scene.cache.json.get(BOARD_ART.frames.key) as FrameTable | null | undefined : null;
    if (!table) return null;
    const texture = scene.textures.get(BOARD_ART.key);
    for (const [name, r] of Object.entries(table)) if (!texture.has(name)) texture.add(name, 0, r.x, r.y, r.w, r.h);
    return new BoardArtLayer(scene, board, layers, fill);
  }

  private constructor(private readonly scene: Phaser.Scene, board: Board, layers: Layers, private readonly fill: number) {
    const group = (name: string, above: Phaser.GameObjects.GameObject): Group => {
      const box = scene.add.container(0, 0).setName(name);
      board.addAt(box, board.getIndex(above) + 1); // the hazard rigs insert themselves right above their layer later, so they stay below
      return { box, sprites: [] };
    };
    this.groups = {
      ground: group('board-art-ground', layers.ground),
      danger: group('board-art-danger', layers.hazards),
      top: group('board-art-top', layers.overlay),
    };
  }

  sync(poses: readonly ArtPose[], cell: number): void {
    for (const layer of ['ground', 'danger', 'top'] as const) {
      const { box, sprites } = this.groups[layer];
      const list = poses.filter(p => p.layer === layer).sort((a, b) => a.y - b.y); // stable: lower rows lie over upper rows
      list.forEach((p, i) => {
        let s = sprites[i];
        if (!s) { s = this.scene.add.image(0, 0, BOARD_ART.key, p.frame); box.add(s); sprites.push(s); }
        s.setFrame(p.frame).setPosition((p.x + 0.5) * cell, (p.y + (p.dy ?? 0) + 0.5) * cell)
          .setDisplaySize(p.scaleX * cell / this.fill, p.scaleY * cell / this.fill)
          .setRotation(p.rotation).setFlipX(p.flipX).setAlpha(p.alpha).setVisible(true);
      });
      for (let i = list.length; i < sprites.length; i++) sprites[i]!.setVisible(false);
    }
  }

  reset(): void { this.sync([], 1); }

  destroy(): void {
    for (const g of Object.values(this.groups)) { g.box.destroy(); g.sprites.length = 0; }
  }
}
