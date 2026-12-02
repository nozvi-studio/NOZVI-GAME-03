import type Phaser from 'phaser';

export interface RigbyBoneWorld {
  x: number;
  y: number;
  rotation: number;
}

export interface RigbyTrackEntry {
  alpha: number;
  time: number;
  loop?: boolean;
}

export interface RigbyAnimationState {
  tracks: (RigbyTrackEntry | null)[];
  update?(skeleton: unknown, dt: number): void;
  apply(skeleton: unknown, pose: unknown): void;
}

export interface RigbyGameObject {
  x: number;
  y: number;
  alpha: number;
  rotation: number;
  skeleton: unknown;
  pose: unknown;
  state: RigbyAnimationState;
  timeScale: number;
  setName(value: string): this;
  setPosition(x: number, y: number): this;
  setScale(x: number, y?: number): this;
  setRotation(radians: number): this;
  setAngle(degrees: number): this;
  setAlpha(value: number): this;
  setDepth(value: number): this;
  setVisible(value: boolean): this;
  play(name: string, loop?: boolean, mix?: number): RigbyTrackEntry;
  boneWorld(name: string): RigbyBoneWorld | null;
  destroy(fromScene?: boolean): void;
}

/** Mango Snake local patch (PERF-RIG-R1): one vertex/index batch renderer per WebGL context (cached as `renderer.rigby2d`). */
export interface RigbyBatchRenderer {
  attributes: number[];
  beginMatrix(m: number[]): void;
  use(texture: unknown, blend: string): void;
  emit(positions: ArrayLike<number>, uvs: ArrayLike<number>, triangles: ArrayLike<number>, light: number[], dark: number[] | null): void;
  end(): void;
}

/** Callback the skeleton walker calls once per drawable attachment (positions are skeleton space, y up). */
export type RigbyEmit = (texture: unknown, blend: string, positions: ArrayLike<number>, uvs: ArrayLike<number>, triangles: ArrayLike<number>, light: number[], dark: number[] | null) => void;

export interface RigbyInternals {
  Renderer: new (gl: WebGLRenderingContext) => RigbyBatchRenderer;
  drawSkeleton(skeleton: unknown, pose: unknown, textures: unknown, emit: RigbyEmit, opts?: { tint?: number[] }): void;
  atlasTextures(renderer: RigbyBatchRenderer, data: unknown, scene: Phaser.Scene): unknown;
  saveGl(gl: WebGLRenderingContext, attributes: number[]): unknown;
  restoreGl(gl: WebGLRenderingContext, saved: unknown): void;
}

export interface RigbyPhaserExports {
  RigbyPlugin: new (scene: Phaser.Scene, pluginManager: Phaser.Plugins.PluginManager, pluginKey: string) => Phaser.Plugins.ScenePlugin;
  RigbySkeleton: new (scene: Phaser.Scene, x: number, y: number, key: string, anim?: string, loop?: boolean) => RigbyGameObject;
  internals: RigbyInternals;
}

export function rigbyPhaser(phaser: typeof Phaser): RigbyPhaserExports;
