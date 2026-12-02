// ANIM-HAZ-RIG-R1..R7 Phaser layer that shows Rigby2D rock/fence rigs on the board from pure poses (hazardRigModel.ts).
import Phaser from 'phaser';
import type { Balance, Dir, SimSnapshot } from '../../core';
import type { RigbyGameObject } from '../vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';
import {
  HAZARD_RIG_REGISTRY,
  allocateLive,
  breakPoses,
  breakSide,
  fixedTerrainPoses,
  timedHazardPoses,
  type ActiveBreak,
  type FenceFace,
  type HazardRigKind,
  type HazardRigPose,
} from './hazardRigModel';
import { createRigBatch, type RigBatch } from './rigBatch';

const RIGBY_CACHE_KEY = 'rigby2d';
const KINDS: readonly HazardRigKind[] = ['rock', 'fence'];
const LAYERED_FACE_SLOTS = new Set(['face_cheeks', 'face_eyes', 'face_pupils', 'face_blink_lines', 'face_brows', 'face_mouth']);

interface RigbyLoader { rigby?: (key: string, skeletonUrl: string, atlasUrl: string) => void }
interface Slot { rig: RigbyGameObject; kind: HazardRigKind; anim: string; used: boolean }
type PoseSlots = { attachment?: (string | null)[]; color?: number[][]; slotAttachment?: (string | null)[]; slotColor?: { a: number }[]; slots?: { attachment: string | null; color?: { a: number } }[] };

const isCalm = (f: FenceFace): boolean => f === 'look_l' || f === 'look_r' || f === 'sigh';

/** ANIM-HAZ-RIG-R6 fence face override applied after `state.apply` (ported from the animation-lab fence study). */
function applyFence(rig: RigbyGameObject, face: FenceFace): void {
  const skel = rig.skeleton as { slots?: { name: string }[] } | null;
  const pose = rig.pose as PoseSlots | null;
  if (!skel?.slots || !pose) return;
  // Rigby2D 0.5.1 keeps per-slot `attachment[]` and `color[]` ([r, g, b, a]) arrays on the pose; older builds used slotAttachment/slots.
  const get = (i: number): string | null => (pose.attachment ? pose.attachment[i] ?? null : pose.slotAttachment ? pose.slotAttachment[i] ?? null : pose.slots?.[i]?.attachment ?? null);
  const set = (i: number, v: string | null): void => {
    if (pose.attachment) pose.attachment[i] = v; else if (pose.slotAttachment) pose.slotAttachment[i] = v; else if (pose.slots?.[i]) pose.slots[i]!.attachment = v;
  };
  const opaque = (i: number): void => {
    const arr = pose.color?.[i];
    if (arr) arr[3] = 1;
    const c = pose.slotColor?.[i] ?? pose.slots?.[i]?.color;
    if (c) c.a = 1;
  };
  skel.slots.forEach((s, i) => {
    if (s.name === 'face') {
      const cur = get(i);
      // idle/warn key the `face` slot to alpha 0, so a calm face must also be made opaque.
      if (isCalm(face) && cur === null) opaque(i);
      // ANIM-HAZ-RIG-R6 calm faces fill the clip's empty face slot (idle/warn); clip faces (rise/crumble/break) still win.
      set(i, face === 'none' ? 'face_none' : face === 'puff' && cur === 'face_angry' ? 'face_angry_puff' : isCalm(face) && cur === null ? `face_${face}` : cur);
    } else if (LAYERED_FACE_SLOTS.has(s.name)) {
      if (face === 'none' || isCalm(face)) set(i, null);
      else if (face === 'puff' && s.name === 'face_cheeks') opaque(i);
    }
  });
}

export class HazardRigLayer {
  private readonly pool = new Map<string, Slot>();
  private readonly spare: Slot[] = [];
  private breaks: ActiveBreak[] = [];
  private kindAt = new Map<string, HazardRigKind>();
  private hidden = new Set<string>(); // ANIM-HAZ-RIG-R8 cells whose rig was replaced by a death-hit break
  private realNow = 0;
  private batch: RigBatch | null = null; // PERF-RIG-R1 one Extern draws every hazard rig

  static isWebGL(scene: Phaser.Scene): boolean {
    return typeof Phaser.WEBGL === 'number' && scene.game?.renderer?.type === Phaser.WEBGL;
  }

  /** ANIM-HAZ-RIG-R1 true when both hazard rigs are cached. */
  static isLoaded(scene: Phaser.Scene): boolean {
    const cache = scene.cache?.custom?.[RIGBY_CACHE_KEY] as { get?: (k: string) => unknown } | undefined;
    return KINDS.every(k => Boolean(cache?.get?.(HAZARD_RIG_REGISTRY[k].key)));
  }

  /** ANIM-HAZ-RIG-R1 queue the rock and fence rigs on WebGL. */
  static preload(scene: Phaser.Scene): boolean {
    if (!HazardRigLayer.isWebGL(scene)) return false;
    const loader = scene.load as unknown as RigbyLoader | undefined;
    if (typeof loader?.rigby !== 'function') return false;
    const cache = scene.cache?.custom?.[RIGBY_CACHE_KEY] as { get?: (k: string) => unknown } | undefined;
    for (const k of KINDS) {
      const e = HAZARD_RIG_REGISTRY[k];
      if (!cache?.get?.(e.key)) loader.rigby(e.key, e.skeleton, e.atlas);
    }
    return true;
  }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly board: Phaser.GameObjects.Container,
    private readonly afterLayer: Phaser.GameObjects.GameObject,
    private readonly balance: Balance,
  ) {}

  /** ANIM-HAZ-RIG-R4 start a break overlay when Shield breaks a rock/fence cell drawn by this layer last frame. */
  onShieldBroke(x: number, y: number, dir: Dir, nowMs: number): void {
    const kind = this.kindAt.get(`${x},${y}`);
    if (kind) this.breaks.push({ kind, x, y, side: breakSide(dir), startMs: nowMs });
  }

  /** Number of rigs shown this frame (debug FPS readout). */
  get liveCount(): number { return this.pool.size; }

  /** ANIM-HAZ-RIG-R8 the snake died on a rock/fence: play its break clip on the real clock. `died` reports either the hit cell or the head before it. */
  onDeathHit(x: number, y: number, dir: Dir, realNowMs: number): boolean {
    for (const [cx, cy] of [[x, y], [x + dir.x, y + dir.y]] as const) {
      const kind = this.kindAt.get(`${cx},${cy}`);
      if (!kind) continue;
      this.breaks.push({ kind, x: cx, y: cy, side: breakSide(dir), startMs: realNowMs, clock: 'real', alpha: 1 });
      this.hidden.add(`${cx},${cy}`);
      return true;
    }
    return false;
  }

  reset(): void {
    this.breaks = [];
    this.hidden.clear();
    this.kindAt.clear();
    for (const s of this.pool.values()) { s.rig.setVisible(false); this.spare.push(s); }
    this.pool.clear();
  }

  /** Current poses (exposed for tests and QA). */
  poses(snapshot: SimSnapshot): HazardRigPose[] {
    const b = this.balance, now = snapshot.timeMs, real = this.realNow;
    this.breaks = this.breaks.filter(k => (k.clock === 'real' ? real : now) - k.startMs < b.ui.hazardRig[k.kind].breakMs);
    const cells = [...timedHazardPoses(snapshot.hazards, b), ...fixedTerrainPoses(snapshot.fixedTerrain.cells, b, now)].filter(p => !this.hidden.has(`${p.x},${p.y}`));
    const all = [...breakPoses(this.breaks, now, b, real), ...cells];
    return allocateLive(all, b.ui.hazardRig.maxLive, b);
  }

  /** ANIM-HAZ-RIG-R2/R7 place and pose every rig for this frame; poses are sim-time driven, so pause and Slow-mo hold. */
  sync(snapshot: SimSnapshot, cell: number, realNowMs = this.realNow): void {
    this.realNow = realNowMs;
    const poses = this.poses(snapshot), seen = new Set<string>(), scale = cell / this.balance.ui.hazardRig.designHeight;
    this.kindAt.clear();
    for (const p of poses) {
      if (p.priority !== 0) this.kindAt.set(`${p.x},${p.y}`, p.kind);
      seen.add(p.key);
      const s = this.slotFor(p.key, p.kind);
      if (!s) continue;
      if (s.anim !== p.anim) { s.rig.play(p.anim, true, 0); s.rig.timeScale = 0; s.anim = p.anim; }
      const tr = s.rig.state.tracks[0];
      if (tr) tr.time = p.timeSec;
      s.rig.state.apply(s.rig.skeleton, s.rig.pose);
      if (p.face) applyFence(s.rig, p.face);
      s.rig.setPosition((p.x + 0.5) * cell, (p.y + 1) * cell).setScale(scale).setAlpha(p.alpha).setVisible(true);
    }
    for (const [key, s] of this.pool) {
      if (seen.has(key)) continue;
      s.rig.setVisible(false);
      this.pool.delete(key);
      this.spare.push(s);
    }
  }

  destroy(): void {
    this.pool.clear();
    this.spare.length = 0;
    this.batch?.destroy(); // also destroys every rig it owns
    this.batch = null;
  }

  /** PERF-RIG-R1 the shared batch, added to the board right above the procedural hazard layer on first use. */
  private batchFor(): RigBatch {
    if (this.batch) return this.batch;
    const b = createRigBatch(this.scene).setName('hazard-rig-batch');
    this.board.addAt(b, this.board.getIndex(this.afterLayer) + 1);
    return (this.batch = b);
  }

  private slotFor(key: string, kind: HazardRigKind): Slot | null {
    const have = this.pool.get(key);
    if (have?.kind === kind) return have;
    // ANIM-HAZ-RIG-R6 a cell key can change kind (rock -> fence at a biome change): recycle the wrong-kind rig.
    if (have) { have.rig.setVisible(false); this.spare.push(have); this.pool.delete(key); }
    const i = this.spare.findIndex(s => s.kind === kind);
    let s: Slot | undefined = i >= 0 ? this.spare.splice(i, 1)[0] : undefined;
    if (!s) {
      // PERF-RIG-R1 detached skeleton: not on the display/update list; `sync` poses it and the batch draws it.
      const rig = this.batchFor().make(HAZARD_RIG_REGISTRY[kind].key, 'idle', true).setName(`hazard-rig-${kind}`);
      rig.timeScale = 0;
      s = { rig, kind, anim: 'idle', used: true };
    }
    this.pool.set(key, s);
    return s;
  }
}
