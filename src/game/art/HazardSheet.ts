// BOARD-ART-R15 the frame sheets of rock and fence: drawn once from the shipped rigs, then shown as plain pictures.
import type Phaser from 'phaser';
import type { GameBalance } from '../config/gameBalance';
import type { RigbyGameObject } from '../vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';
import { HAZARD_RIG_REGISTRY, type HazardRigKind, type HazardRigPose } from './hazardRigModel';
import { frameName, packRows, sheetClips, sheetFrame, type SheetClip } from './hazardSheetModel';
import { createRigBatch, drawRigsInto, visibleBoundsOf } from './rigBatch';

const CELL = 96, MAX = 2048, PAD = 1; // px of one cell, of a sheet side, and of air around a frame
type PoseRig = (rig: RigbyGameObject, anim: string, timeSec: number, face: HazardRigPose['face']) => void;
/** A frame and the point of it that stands on the middle of the lower cell edge, as a share of its size. */
export interface SheetPicture {
  readonly key: string; readonly frame: string;
  readonly originX: number; readonly originY: number; readonly pxPerCell: number;
}

export class HazardSheet {
  /** Per texture manager; null = it cannot be made here, so no run tries again. */
  private static readonly made = new WeakMap<object, Map<HazardRigKind, HazardSheet | null>>();
  private readonly clips: ReadonlyMap<string, SheetClip>;
  private readonly origins = new Map<string, { x: number; y: number }>();
  /** False after a lost WebGL context: the sheet is empty then and the rigs draw again. */
  private live = true;

  /** The sheet of one kind, made on first use and kept for the whole game; null when it cannot be made. */
  static of(scene: Phaser.Scene, kind: HazardRigKind, b: GameBalance, pose: PoseRig): HazardSheet | null {
    if (b.ui.hazardRig.sheetFps <= 0 || !scene.textures?.addDynamicTexture) return null;
    const lost = (): boolean => (scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer).contextLost;
    if (lost()) return null; // drawing does nothing now; the next run tries again
    const all = HazardSheet.made.get(scene.textures) ?? new Map<HazardRigKind, HazardSheet | null>();
    HazardSheet.made.set(scene.textures, all);
    const have = all.get(kind);
    if (have === null || have?.live) return have;
    const sheet = new HazardSheet(kind, sheetClips(kind, b));
    scene.renderer.once('losewebgl', () => { sheet.live = false; });
    try {
      if (sheet.draw(scene, CELL / b.ui.hazardRig.designHeight, pose)) { all.set(kind, sheet); return sheet; }
    } catch (e) { // BOARD-ART-R2 a run always starts: the rigs draw instead
      console.warn(`hazard sheet ${kind}:`, e);
    }
    if (scene.textures.exists(sheet.key)) scene.textures.remove(sheet.key);
    if (!lost()) all.set(kind, null);
    return null;
  }

  private constructor(private readonly kind: HazardRigKind, clips: readonly SheetClip[]) {
    this.clips = new Map(clips.map(c => [c.id, c]));
  }

  private get key(): string { return `hazard-sheet:${this.kind}`; }

  picture(p: HazardRigPose): SheetPicture | null {
    const frame = this.live ? sheetFrame(p, this.clips) : null, origin = frame && this.origins.get(frame);
    return origin ? { key: this.key, frame, originX: origin.x, originY: origin.y, pxPerCell: CELL } : null;
  }

  private draw(scene: Phaser.Scene, scale: number, pose: PoseRig): boolean {
    const batch = createRigBatch(scene), rig = batch.make(HAZARD_RIG_REGISTRY[this.kind].key, 'idle', true);
    try {
      const shots = [...this.clips.values()].flatMap(c => Array.from({ length: c.count }, (_, i) => {
        pose(rig, c.anim, i / c.count * c.clipMs / 1000, c.face);
        const box = visibleBoundsOf(rig.skeleton, rig.pose);
        if (!box) return null; // nothing to see in this frame
        const left = -(box.x ?? 0) * scale + PAD, up = ((box.y ?? 0) + box.height) * scale + PAD;
        return { c, i, left, up, w: Math.ceil(box.width * scale) + 2 * PAD, h: Math.ceil(box.height * scale) + 2 * PAD };
      })).filter(s => s !== null);
      const packed = packRows(shots, MAX);
      if (!packed || shots.length === 0) return false;
      if (scene.textures.exists(this.key)) scene.textures.remove(this.key);
      const sheet = scene.textures.addDynamicTexture(this.key, MAX, packed.height);
      if (!sheet) return false;
      drawRigsInto(scene, sheet, shots.length, n => {
        const s = shots[n]!, at = packed.spots[n]!, name = frameName(s.c.id, s.i);
        pose(rig, s.c.anim, s.i / s.c.count * s.c.clipMs / 1000, s.c.face);
        rig.setPosition(at.x + s.left, at.y + s.up).setScale(scale).setAlpha(1).setVisible(true);
        sheet.add(name, 0, at.x, at.y, s.w, s.h);
        this.origins.set(name, { x: s.left / s.w, y: s.up / s.h });
        return rig;
      });
      return true;
    } finally {
      batch.destroy();
    }
  }
}
