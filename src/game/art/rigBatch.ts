// PERF-RIG-R1..R4 one Phaser Extern draws every board hazard rig in a single Rigby2D batch, so Phaser clears/rebinds its pipeline once per frame instead of once per rig.
import Phaser from 'phaser';
import { rigbyPhaser } from '../vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';
import type { RigbyBatchRenderer, RigbyEmit, RigbyGameObject, RigbyPhaserExports } from '../vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';
import { boundsOfDraw, type DrawWalk, type RigBounds } from './snakeRigModel';

export interface BatchPass { pass: number; skip: ((slot: number) => boolean) | null }

/** The fields of a Rigby2D skeleton object the batch reads (RigbySkeleton is a Phaser GameObject). */
export interface BatchRig {
  x: number; y: number; scaleX: number; scaleY: number; rotation: number; alpha: number;
  visible: boolean; flipX: boolean; flipY: boolean; skeleton: unknown; pose: unknown;
  /** RIG-BOARD-R3/R5 draw passes; absent = one pass 0 without a skip filter. */
  passes?: readonly BatchPass[];
  /** RIG-BOARD-R4 atlas group: entries of one row are grouped by it to avoid texture flushes. */
  group?: string;
}

type DrawSkeleton = (
  skel: unknown, pose: unknown, tex: unknown, emit: RigbyEmit,
  opts: { tint: number[]; skip?: ((slot: number, att: unknown) => boolean) | null },
) => void;

/** Renderer pieces the batch needs; real ones come from the vendored runtime, tests pass fakes. */
export interface BatchDeps {
  renderer: Pick<RigbyBatchRenderer, 'attributes' | 'beginMatrix' | 'use' | 'emit' | 'end'>;
  drawSkeleton: DrawSkeleton;
  textures: (rig: BatchRig) => unknown;
  saveGl: () => unknown;
  restoreGl: (saved: unknown) => void;
}

interface Affine { a: number; b: number; c: number; d: number; e: number; f: number }

interface Entry { r: BatchRig; pass: number; skip: ((slot: number) => boolean) | null }

const entries: Entry[] = [];
const ONE_PASS: readonly BatchPass[] = [{ pass: 0, skip: null }];
const scratch: number[] = [];
const tint = [1, 1, 1, 1];
const byEntry = (p: Entry, q: Entry): number =>
  p.pass - q.pass || p.r.y - q.r.y || (p.r.group ?? '').localeCompare(q.r.group ?? '') || p.r.x - q.r.x;

/**
 * PERF-RIG-R1..R4 draw `rigs` with one beginMatrix/end pair. `m` is the batch object's calc matrix (camera x parents),
 * each rig's own translate/rotate/scale (Phaser applyITRS) and flip are applied to its vertices on the CPU.
 * RIG-BOARD-R3..R5 orders draw entries by pass, row, atlas group and column and applies each pass's slot filter.
 * Returns the number of rig-pass entries drawn.
 */
export function drawRigBatch(deps: BatchDeps, rigs: readonly BatchRig[], m: Affine, width: number, height: number, cameraAlpha: number, saveState: boolean): number {
  entries.length = 0;
  for (const r of rigs) {
    if (r.visible && r.alpha > 0) {
      for (const { pass, skip } of r.passes ?? ONE_PASS) entries.push({ r, pass, skip });
    }
  }
  if (entries.length === 0) return 0;
  entries.sort(byEntry); // PERF-RIG-R4 lower rows overlap upper rows
  const rt = deps.renderer;
  const saved = saveState ? deps.saveGl() : null;
  rt.beginMatrix([2 * m.a / width, -2 * m.b / height, 0, 2 * m.c / width, -2 * m.d / height, 0, 2 * m.e / width - 1, 1 - 2 * m.f / height, 1]);
  for (const entry of entries) {
    const { r, skip } = entry;
    const cos = Math.cos(r.rotation), sin = Math.sin(r.rotation);
    const h = r.flipX ? -1 : 1, g = r.flipY ? -1 : 1;
    // applyITRS: a = cos*sx, b = sin*sx, c = -sin*sy, d = cos*sy; skeleton y is up, so the y input is negated.
    const a = cos * r.scaleX * h, b = sin * r.scaleX * h, c = sin * r.scaleY * g, d = -cos * r.scaleY * g, e = r.x, f = r.y;
    const emit: RigbyEmit = (tex, blend, pos, uvs, tris, light, dark) => {
      const n = pos.length;
      scratch.length = n;
      for (let i = 0; i < n; i += 2) {
        const px = pos[i]!, py = pos[i + 1]!;
        scratch[i] = a * px + c * py + e;
        scratch[i + 1] = b * px + d * py + f;
      }
      rt.use(tex, blend);
      rt.emit(scratch, uvs, tris, light, dark);
    };
    tint[3] = r.alpha * cameraAlpha; // PERF-RIG-R3
    deps.drawSkeleton(r.skeleton, r.pose, deps.textures(r), emit, { tint, skip });
  }
  rt.end();
  if (saveState) deps.restoreGl(saved);
  return entries.length;
}

let runtime: RigbyPhaserExports | null = null;
const rigby = (): RigbyPhaserExports => (runtime ??= rigbyPhaser(Phaser));

type RigData = { textures?: unknown };
type GlRenderer = Phaser.Renderer.WebGL.WebGLRenderer & { rigby2d?: RigbyBatchRenderer; renderNodes?: unknown };

/** PERF-RIG-R1 a single Extern that owns detached Rigby2D skeletons and draws them all in one batch. */
export interface RigBatch extends Phaser.GameObjects.Extern {
  readonly rigs: RigbyGameObject[];
  /** Rig-pass entries drawn last frame (debug readout). */
  drawn: number;
  /** Create a skeleton that is not on the display or update list: only this batch draws it, and the owner drives its pose. */
  make(key: string, anim: string, loop: boolean): RigbyGameObject;
}

/** A lost WebGL context kills what the rig renderer made and Phaser restores only its own: the next draw makes a new one. */
type AnyRenderer = Phaser.Renderer.Canvas.CanvasRenderer | Phaser.Renderer.WebGL.WebGLRenderer;
export function renewRigRendererAfterLoss(renderer: AnyRenderer): void {
  renderer.on('losewebgl', () => { delete (renderer as GlRenderer).rigby2d; });
}

function depsOf(renderer: GlRenderer, scene: Phaser.Scene): BatchDeps {
  const gl = renderer.gl;
  const I = rigby().internals;
  const rt = (renderer.rigby2d ??= new I.Renderer(gl));
  return {
    renderer: rt,
    drawSkeleton: I.drawSkeleton as unknown as DrawSkeleton,
    textures: r => {
      const data = (r as unknown as { data_: RigData }).data_;
      return (data.textures ??= I.atlasTextures(rt, data, scene));
    },
    saveGl: () => I.saveGl(gl, rt.attributes),
    restoreGl: s => I.restoreGl(gl, s),
  };
}

type Sheet = Phaser.Textures.DynamicTexture;
/** BOARD-ART-R15 draw `count` rigs, one after the other, into a texture. `next` poses and places rig `n` in texture px (y down). */
export function drawRigsInto(scene: Phaser.Scene, target: Sheet, count: number, next: (n: number) => RigbyGameObject): void {
  const renderer = scene.renderer as GlRenderer, buffer = target.renderTarget?.framebuffer;
  if (!buffer) return;
  const deps = depsOf(renderer, scene), { width, height } = target;
  const topFirst = { a: 1, b: 0, c: 0, d: -1, e: 0, f: height }; // row 0 of the texture is the top row, as in a loaded picture
  renderer.pipelines.clear();
  renderer.pushFramebuffer(buffer, true, true);
  const saved = deps.saveGl();
  try {
    for (let n = 0; n < count; n++) drawRigBatch(deps, [next(n) as unknown as BatchRig], topFirst, width, height, 1, false);
  } finally {
    deps.restoreGl(saved);
    renderer.popFramebuffer(true, true);
    renderer.pipelines.rebind();
  }
}

let RigBatchClass: (new (scene: Phaser.Scene) => RigBatch) | null = null;

/** META3-R48 the box of what a skeleton really draws in its current pose (the header box is much larger); null when the runtime cannot walk it. */
export function visibleBoundsOf(skeleton: unknown, pose: unknown): RigBounds | null {
  try {
    return boundsOfDraw(rigby().internals.drawSkeleton as unknown as DrawWalk, skeleton, pose);
  } catch {
    return null;
  }
}

/** PERF-RIG-R1 create the batch object (the class is built on first use so modules importing this stay loadable under a mocked Phaser). */
export function createRigBatch(scene: Phaser.Scene): RigBatch {
  RigBatchClass ??= defineRigBatch();
  return new RigBatchClass(scene);
}

const defineRigBatch = (): new (scene: Phaser.Scene) => RigBatch => class extends Phaser.GameObjects.Extern implements RigBatch {
  readonly rigs: RigbyGameObject[] = [];
  drawn = 0;

  make(key: string, anim: string, loop: boolean): RigbyGameObject {
    const rig = new (rigby().RigbySkeleton)(this.scene, 0, 0, key, anim, loop);
    this.rigs.push(rig);
    return rig;
  }

  render(renderer: GlRenderer, camera: Phaser.Cameras.Scene2D.Camera, calc: Phaser.GameObjects.Components.TransformMatrix): void {
    const deps = depsOf(renderer, this.scene);
    const saveState = !renderer.renderNodes; // Phaser 3 path, same as RigbySkeleton.render
    this.drawn = drawRigBatch(deps, this.rigs as unknown as BatchRig[], calc, renderer.width, renderer.height, camera.alpha, saveState);
    if (saveState) renderer.setBlendMode(Phaser.BlendModes.NORMAL, true);
  }

  preDestroy(): void {
    for (const r of this.rigs) r.destroy();
    this.rigs.length = 0;
  }
};
