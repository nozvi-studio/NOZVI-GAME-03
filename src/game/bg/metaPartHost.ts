// What the live parts of MetaBgScene (hero, logo) need from the scene that owns them.
import Phaser from 'phaser';

export interface MetaPartHost {
  readonly scene: Phaser.Scene;
  /** LOGO-R4 the unzoomed overlay camera shared with the hero rigs (created once). */
  ensureHeroCam(): Phaser.Cameras.Scene2D.Camera | null;
  /** The longest step one frame may take, from the balance the part was set up with. */
  capFrameDelta(ms: number): void;
}
