// ANIM-SNAKE-R1..R7 typed Phaser wrapper for the Rigby2D snake head + synchronized mango/eat_burst props.
import Phaser from 'phaser';
import type { SimSnapshot, SnakeRigShared } from '../../core';
import { snakeHeadPoint } from '../render/snake';
import { visibleBoundsOf } from './rigBatch';
import type { RigbyGameObject } from '../vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';
import {
  SKIN_RIG_REGISTRY,
  evalEatProps,
  headingRotationRad,
  resolveSkinRigConfig,
  rigBoundsOf,
  rigWorldPoint,
  skinRigEntry,
  type FidgetClip,
  type RigBounds,
  type RiggedSkinId,
  type SnakeRigClip,
  type SnakeRigConfig,
} from './snakeRigModel';
import type { SkinFidgets } from '../../core';
import {
  DEFAULT_RIG_CONTEXT, NO_RAND, availableFidgets as fidgetsFor, createSnakeRigMachine, requestRigClip, resetRigMachine, stepRigMachine,
  type FidgetCadence, type SnakeRigContext, type SnakeRigMachine, type SnakeRigMachineEnv,
} from './snakeRigMachine';
import type { SkinId } from './skins';
import { rigPagesLoaded, type RigbyCacheEntry } from '../assets/rigCache';

/** SKA-R2 / SKA-R7 instance options: context (default menu) and, for the MetaBgScene hero only, the skin's fidgets. */
export interface SnakeRigOptions {
  readonly context?: SnakeRigContext;
  readonly fidgets?: { readonly count: SkinFidgets; readonly cadence: FidgetCadence; readonly rand: () => number };
}

/** SKA-R1 / SKA-R16 clip names in the loaded Rigby2D skeleton data (`animations: { name }[]`, or an object keyed by name); [] if unreadable. */
export function rigClipNames(rig: { readonly skeleton: unknown }): readonly string[] {
  const sk = rig.skeleton as { animations?: unknown; data?: { animations?: unknown } } | null | undefined;
  const raw = sk?.animations ?? sk?.data?.animations;
  if (Array.isArray(raw)) return raw.flatMap(a => (typeof (a as { name?: unknown })?.name === 'string' ? [(a as { name: string }).name] : []));
  return raw && typeof raw === 'object' ? Object.keys(raw) : [];
}

export const SNAKE_RIG_KEY = SKIN_RIG_REGISTRY.snake.key;
export const SNAKE_MANGO_KEY = 'item/mango';
export const SNAKE_BURST_KEY = 'item/eat_burst';

export const SNAKE_RIG_URLS = {
  skeleton: SKIN_RIG_REGISTRY.snake.skeleton,
  atlas: SKIN_RIG_REGISTRY.snake.atlas,
  mango: 'items/mango.png',
  burst: 'items/eat_burst.png',
} as const;

const RIGBY_CACHE_KEY = 'rigby2d';

interface RigbyFactory {
  rigby?: (x: number, y: number, key: string, anim: string, loop: boolean) => RigbyGameObject;
}

export class SnakeRig {
  readonly skin: RiggedSkinId;
  readonly rig: RigbyGameObject;
  readonly mango: Phaser.GameObjects.Image | null;
  readonly burst: Phaser.GameObjects.Image | null;
  private readonly cfg: SnakeRigConfig;
  private machine: SnakeRigMachine;
  private env: SnakeRigMachineEnv;
  private visible = true;
  private alpha = 1;

  static isWebGL(scene: Phaser.Scene): boolean {
    return typeof Phaser.WEBGL === 'number' && scene.game?.renderer?.type === Phaser.WEBGL;
  }

  /** ANIM-CAT-R4 / SKA-R16 true when the given rigged skin's skeleton is cached in Rigby2D with every atlas page texture loaded. */
  static isLoaded(scene: Phaser.Scene, skin: SkinId = 'snake'): boolean {
    const entry = skinRigEntry(skin);
    if (!entry) return false;
    const cache = scene.cache?.custom?.[RIGBY_CACHE_KEY] as { get?: (k: string) => RigbyCacheEntry | undefined } | undefined;
    const textures = scene.textures as { exists?(key: string): boolean } | undefined;
    return rigPagesLoaded(cache?.get?.(entry.key), textures?.exists ? k => textures.exists!(k) : undefined);
  }

  /** ANIM-SNAKE-R5 / SKA-R12 shared mango / eat_burst props; skin rigs load on demand through SkinRigLoader. */
  static preloadProps(scene: Phaser.Scene): boolean {
    if (!SnakeRig.isWebGL(scene)) return false;
    if (scene.textures && !scene.textures.exists(SNAKE_MANGO_KEY)) scene.load.image(SNAKE_MANGO_KEY, SNAKE_RIG_URLS.mango);
    if (scene.textures && !scene.textures.exists(SNAKE_BURST_KEY)) scene.load.image(SNAKE_BURST_KEY, SNAKE_RIG_URLS.burst);
    return true;
  }

  /** ANIM-CAT-R4 create a board-space Rigby2D head for a rigged skin (defaults to snake). */
  static create(
    scene: Phaser.Scene,
    board: Phaser.GameObjects.Container,
    afterLayer: Phaser.GameObjects.GameObject,
    cfg: SnakeRigShared,
    headCellScale: number,
    skin: RiggedSkinId = 'snake',
    opts: SnakeRigOptions = {},
  ): SnakeRig {
    return new SnakeRig(scene, board, afterLayer, cfg, headCellScale, skin, opts);
  }

  /** ANIM-SNAKE-R9 / ANIM-CAT-R4 create a standalone overlay rig (no board container or gameplay eat props) for meta/death screens. */
  static createOverlay(scene: Phaser.Scene, cfg: SnakeRigShared, skin: RiggedSkinId = 'snake', opts: SnakeRigOptions = {}): SnakeRig {
    return new SnakeRig(scene, null, null, cfg, 1, skin, opts);
  }

  private constructor(
    scene: Phaser.Scene,
    board: Phaser.GameObjects.Container | null,
    afterLayer: Phaser.GameObjects.GameObject | null,
    cfg: SnakeRigShared,
    private readonly headCellScale: number,
    skin: RiggedSkinId,
    opts: SnakeRigOptions,
  ) {
    this.skin = skin;
    this.cfg = resolveSkinRigConfig(cfg, skin);
    const factory = scene.add as unknown as RigbyFactory;
    if (typeof factory?.rigby !== 'function') {
      throw new Error('RigbyPlugin is not registered on scene');
    }
    // SKA-R15 rig ids are plain strings now: resolve through the registry and fail clearly on an unregistered skin.
    const entry = skinRigEntry(skin);
    if (!entry) throw new Error(`SnakeRig: unregistered rigged skin "${skin}"`);
    const key = entry.key;
    this.rig = factory.rigby(0, 0, key, 'idle', true).setName(board ? `${skin}-rig-head` : `${skin}-rig-meta`);
    this.rig.timeScale = 0;
    this.bounds = rigBoundsOf(this.rig.skeleton);

    if (board && afterLayer) {
      this.mango = scene.textures?.exists(SNAKE_MANGO_KEY)
        ? scene.add.image(0, 0, SNAKE_MANGO_KEY).setVisible(false).setName('snake-rig-mango')
        : null;
      this.burst = scene.textures?.exists(SNAKE_BURST_KEY)
        ? scene.add.image(0, 0, SNAKE_BURST_KEY).setVisible(false).setName('snake-rig-burst')
        : null;

      let idx = board.getIndex(afterLayer) + 1;
      board.addAt(this.rig as unknown as Phaser.GameObjects.GameObject, idx++);
      if (this.mango) board.addAt(this.mango, idx++);
      if (this.burst) board.addAt(this.burst, idx++);
    } else {
      this.mango = null;
      this.burst = null;
    }

    // SKA-R2 / SKA-R7 / SKA-R16 context and the fidgets this rig can really play (profile count, clip in the JSON, duration).
    const fidgets: readonly FidgetClip[] = opts.fidgets ? fidgetsFor(opts.fidgets.count, rigClipNames(this.rig), this.cfg) : [];
    this.env = {
      context: opts.context ?? DEFAULT_RIG_CONTEXT,
      fidgets,
      cadence: opts.fidgets && fidgets.length > 0 ? opts.fidgets.cadence : null,
      rand: opts.fidgets?.rand ?? NO_RAND,
    };
    this.machine = createSnakeRigMachine(this.env);
    this.applyRigTime();
  }

  private drawnBounds: RigBounds | null = null;

  /** META3-R48 what the rig draws in its current pose, measured once (call it right after `reset`); null when it cannot be measured. */
  visibleBounds(): RigBounds | null {
    return (this.drawnBounds ??= visibleBoundsOf(this.rig.skeleton, this.rig.pose));
  }

  /** META3-R39 setup-pose bounds, read once from the loaded skeleton header; null when unreadable. */
  readonly bounds: RigBounds | null;

  get currentAnim(): SnakeRigClip { return this.machine.clip.anim; }
  get context(): SnakeRigContext { return this.env.context; }
  get availableFidgets(): readonly FidgetClip[] { return this.env.fidgets; }

  /** SKA-R2 the owner sets the context (Marble reveal: reveal, back to menu after). */
  setContext(context: SnakeRigContext): void { this.env = { ...this.env, context }; }

  /** SKA-R2..R5 request a clip under this rig's context; false when dropped (lower priority, sticky dead, context). */
  play(anim: SnakeRigClip, opts?: { loop?: boolean }): boolean {
    const r = requestRigClip(this.machine, anim, this.env, opts);
    this.machine = r.machine;
    if (r.started) this.applyClip();
    return r.started;
  }

  /** SKA-R4 forced idle at t = 0: new run, skin swap, scene exit, death card closed. */
  reset(): void {
    this.machine = resetRigMachine(this.machine, this.env);
    this.applyClip();
    this.mango?.setVisible(false);
    this.burst?.setVisible(false);
  }

  private applyClip(): void {
    const s = this.machine.clip;
    this.rig.play(s.anim, s.loop, 0);
    this.rig.timeScale = 0;
    this.applyRigTime();
  }

  /** SKA-R6 / SKA-R7 advance the machine; switch the Rigby2D track when a one-shot ends or a fidget starts. */
  private stepClock(dtMs: number): void {
    const { machine, switched } = stepRigMachine(this.machine, dtMs, this.cfg, this.env);
    this.machine = machine;
    if (switched) {
      this.rig.play(machine.clip.anim, machine.clip.loop, 0);
      this.rig.timeScale = 0;
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.rig.setVisible(visible);
    if (!visible) {
      this.mango?.setVisible(false);
      this.burst?.setVisible(false);
    }
  }

  setAlpha(alpha: number): void {
    this.alpha = alpha;
    this.rig.setAlpha(alpha);
  }

  update(snapshot: SimSnapshot, dtMs: number, cell: number, tiltDeg = 0, paused = false): void {
    if (!this.visible) return;
    if (!paused) this.stepClock(dtMs);
    this.applyRigTime();

    const pt = snakeHeadPoint(snapshot, cell);
    const headPx = cell * this.headCellScale;
    const scale = headPx / this.cfg.designHeight;
    const rot = headingRotationRad(snapshot.dir.x, snapshot.dir.y) + (tiltDeg * Math.PI) / 180;
    const pos = rigWorldPoint(pt.x, pt.y, headPx, rot, 0);
    this.rig.setPosition(pos.x, pos.y).setScale(scale).setRotation(rot);

    const props = evalEatProps(this.machine.clip, this.cfg, headPx, this.mango?.width ?? 1, this.burst?.width ?? 1);
    if (this.mango) {
      if (props.mango.visible) {
        const mp = rigWorldPoint(pt.x, pt.y, headPx, rot, props.mango.localY);
        this.mango
          .setVisible(true)
          .setPosition(mp.x, mp.y)
          .setScale(props.mango.scale)
          .setRotation(rot + props.mango.rotationRad)
          .setAlpha(props.mango.alpha * this.alpha);
      } else {
        this.mango.setVisible(false);
      }
    }
    if (this.burst) {
      if (props.burst.visible) {
        const bp = rigWorldPoint(pt.x, pt.y, headPx, rot, props.burst.localY);
        this.burst
          .setVisible(true)
          .setPosition(bp.x, bp.y)
          .setScale(props.burst.scale)
          .setRotation(rot)
          .setAlpha(props.burst.alpha * this.alpha);
      } else {
        this.burst.setVisible(false);
      }
    }
  }

  /** ANIM-SNAKE-R9 step and position the standalone meta-screen overlay rig in game coordinates. */
  updateOverlay(dtMs: number, x: number, feetY: number, scale: number, paused = false): void {
    if (!this.visible) return;
    if (!paused) this.stepClock(dtMs);
    this.applyRigTime();
    this.rig.setPosition(x, feetY).setScale(scale).setRotation(0);
  }

  destroy(): void {
    this.rig.destroy();
    this.mango?.destroy();
    this.burst?.destroy();
  }

  private applyRigTime(): void {
    const entry = this.rig.state.tracks[0];
    if (entry) entry.time = this.machine.clip.timeMs / 1000;
    this.rig.state.apply(this.rig.skeleton, this.rig.pose);
  }
}
