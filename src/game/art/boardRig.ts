// RIG-BOARD-R1..R12 Phaser layer that shows animation-lab board rigs (pickups in slice 1) from pure poses.
import Phaser from 'phaser';
import type { Balance, SimEvent, SimSnapshot } from '../../core';
import type { RigbyGameObject } from '../vendor/rigby2d/rigby2d-phaser-0.5.1.mjs';
import { admitPoses, type BoardRigGroup, type BoardRigKind, type BoardRigPose } from './boardRigModel';
import {
  ghostPose, ghostsFromEvents, livePickupPose, pickupItems, shiftItems,
  type PickupGhost, type PickupItem,
} from './pickupRigModel';
import { createRigBatch, type BatchRig, type RigBatch } from './rigBatch';

export const BOARD_RIG_REGISTRY: Record<BoardRigKind, { key: string; skeleton: string; atlas: string }> = {
  mango: { key: 'rig/mango', skeleton: 'rigs/mango/mango.json', atlas: 'rigs/mango/mango.atlas' },
  golden: { key: 'rig/golden', skeleton: 'rigs/golden/golden.json', atlas: 'rigs/golden/golden.atlas' },
  orb: { key: 'rig/orb', skeleton: 'rigs/orb/orb.json', atlas: 'rigs/orb/orb.atlas' },
};

// RIG-BOARD-R10 Slice 1 ships the pickup rigs.
export const PICKUP_KINDS: readonly BoardRigKind[] = ['mango', 'golden', 'orb'];

const RIGBY_CACHE_KEY = 'rigby2d';
interface RigbyLoader { rigby?: (key: string, skeletonUrl: string, atlasUrl: string) => void }
interface Slot {
  rig: RigbyGameObject & Pick<BatchRig, 'group'>;
  kind: BoardRigKind;
  used: boolean;
  applied: boolean;
}
interface Entry {
  animation: string | number;
  name?: string;
  looping: boolean;
  time: number;
  alpha: number;
  mixTime: number;
  previous: Entry | null;
}
interface StateApi {
  tracks: (Entry | undefined)[];
  setAnimation(skeleton: unknown, track: number, name: string, loop: boolean, mix: number): Entry | null;
  clearTrack(track: number): void;
  apply(skeleton: unknown, pose: unknown): void;
}

// RIG-BOARD-R2 Rigby2D stores the clip index in animation and the clip name in name.
const clipName = (entry: Entry | undefined): string | number | undefined => entry?.name ?? entry?.animation;

// RIG-BOARD-R2 Sample indexed tracks and their outgoing mix directly on the simulation clock.
function applyPose(rig: RigbyGameObject, pose: BoardRigPose): void {
  const st = rig.state as unknown as StateApi;
  const active = new Set<number>();
  for (const t of pose.tracks) {
    active.add(t.track);
    let entry = st.tracks[t.track];
    const current = clipName(entry);
    if (t.mixFrom && current !== t.anim && current !== t.mixFrom.anim) {
      entry = st.setAnimation(rig.skeleton, t.track, t.mixFrom.anim, true, 0) ?? undefined;
    }
    if (!entry || clipName(entry) !== t.anim || entry.looping !== t.loop) {
      entry = st.setAnimation(rig.skeleton, t.track, t.anim, t.loop, t.mixDurSec ?? 0) ?? undefined;
    }
    if (!entry) continue;
    entry.time = t.timeSec;
    entry.alpha = t.alpha;
    if (t.mixFrom && entry.previous) {
      entry.previous.time = t.mixFrom.timeSec;
      entry.mixTime = t.mixSec ?? 0;
      if (entry.mixTime >= (t.mixDurSec ?? 0)) entry.previous = null;
    }
  }
  for (let i = 0; i < st.tracks.length; i++) {
    if (!active.has(i)) st.clearTrack(i);
  }
  st.apply(rig.skeleton, rig.pose);
}

export class BoardRigLayer {
  private readonly pool = new Map<string, Slot>();
  private readonly spare: Slot[] = [];
  private readonly batches = new Map<BoardRigGroup, RigBatch>();
  private readonly drawnKeys = new Set<string>();
  private prev: PickupItem[] = [];
  private ghosts: PickupGhost[] = [];
  private fallback = 0;

  // RIG-BOARD-R8 Rigby2D batches require WebGL.
  static isWebGL(scene: Phaser.Scene): boolean {
    return typeof Phaser.WEBGL === 'number' && scene.game?.renderer?.type === Phaser.WEBGL;
  }

  // RIG-BOARD-R8 Report the requested kinds whose assets are available on WebGL.
  static loadedKinds(scene: Phaser.Scene, kinds: readonly BoardRigKind[]): Set<BoardRigKind> {
    if (!BoardRigLayer.isWebGL(scene)) return new Set();
    const cache = scene.cache?.custom?.[RIGBY_CACHE_KEY] as { get?: (key: string) => unknown } | undefined;
    return new Set(kinds.filter(kind => Boolean(cache?.get?.(BOARD_RIG_REGISTRY[kind].key))));
  }

  // RIG-BOARD-R10 Queue only the shipped kinds that are not already cached.
  static preload(scene: Phaser.Scene, kinds: readonly BoardRigKind[]): boolean {
    if (!BoardRigLayer.isWebGL(scene)) return false;
    const loader = scene.load as unknown as RigbyLoader | undefined;
    if (typeof loader?.rigby !== 'function') return false;
    const loaded = BoardRigLayer.loadedKinds(scene, kinds);
    for (const kind of new Set(kinds)) {
      if (loaded.has(kind)) continue;
      const { key, skeleton, atlas } = BOARD_RIG_REGISTRY[kind];
      loader.rigby(key, skeleton, atlas);
    }
    return true;
  }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly board: Phaser.GameObjects.Container,
    private readonly anchors: Partial<Record<BoardRigGroup, Phaser.GameObjects.GameObject>>,
    private readonly balance: Balance,
    private readonly kinds: ReadonlySet<BoardRigKind>,
  ) {}

  /** RIG-BOARD-R7 Keys drawn by a rig this frame, including ghosts. */
  get rigged(): ReadonlySet<string> { return this.drawnKeys; }

  // RIG-BOARD-R12 Counts for the debug readout.
  get liveCount(): number { return this.drawnKeys.size; }
  get fallbackCount(): number { return this.fallback; }

  // RIG-BOARD-R9 ANIM-PICKUP-R4 Shift pending ghosts and resolve expiries in event order.
  onEvents(events: readonly SimEvent[], snapshot: SimSnapshot): void {
    for (const event of events) {
      if (event.type === 'boardResized') this.ghosts = shiftItems(this.ghosts, event.offset);
      const { ghosts, prev } = ghostsFromEvents(this.prev, [event], snapshot, snapshot.timeMs);
      this.ghosts.push(...ghosts);
      this.prev = prev;
    }
  }

  // RIG-BOARD-R6/R7 Draw admitted pickup poses in their cell centres and leave the rest to fallback.
  sync(snapshot: SimSnapshot, cell: number): void {
    const items = pickupItems(snapshot, this.balance).filter(item => this.kinds.has(item.kind));
    const ghosts: PickupGhost[] = [];
    const ghostPoses = this.ghosts.flatMap(ghost => {
      const pose = ghostPose(ghost, snapshot.timeMs, this.balance);
      if (!pose) return [];
      ghosts.push(ghost);
      return [pose];
    });
    this.ghosts = ghosts;
    const ghostKeys = new Set(ghostPoses.map(pose => pose.key));
    const poses = items.filter(item => !ghostKeys.has(item.key)).map(item => livePickupPose(item, this.balance));
    poses.push(...ghostPoses);

    const { maxLive, maxApply, cellUnits } = this.balance.ui.boardRig;
    const { drawn, apply } = admitPoses(poses, maxLive, maxApply);
    for (const slot of this.pool.values()) slot.used = false;
    for (const { key } of drawn) {
      const slot = this.pool.get(key);
      if (slot) slot.used = true;
    }
    for (const [key, slot] of this.pool) {
      if (!slot.used) this.recycle(key, slot);
    }

    this.drawnKeys.clear();
    for (const pose of drawn) {
      const slot = this.slotFor(pose);
      if (!slot) continue;
      const { rig } = slot;
      // RIG-BOARD-R7 A slot needs its first pose before it can freeze that pose.
      if (apply.has(pose.key) || !slot.applied) {
        applyPose(rig, pose);
        slot.applied = true;
      }
      rig.group = pose.kind;
      rig.setPosition((pose.x + 0.5) * cell, (pose.y + 0.5) * cell)
        .setScale(cell / cellUnits[pose.kind]).setAlpha(pose.alpha).setVisible(true);
      this.drawnKeys.add(pose.key);
    }
    this.fallback = poses.length - this.drawnKeys.size;
    this.prev = items;
  }

  // RIG-BOARD-R9 Clear event memory and hide all pooled rigs for the next run.
  reset(): void {
    this.prev = [];
    this.ghosts = [];
    this.drawnKeys.clear();
    this.fallback = 0;
    for (const [key, slot] of this.pool) this.recycle(key, slot);
  }

  // RIG-BOARD-R9 Each batch owns and destroys its detached rigs.
  destroy(): void {
    this.reset();
    this.spare.length = 0;
    for (const batch of this.batches.values()) batch.destroy();
    this.batches.clear();
  }

  // RIG-BOARD-R4 Create each batch only when an anchored pose needs it.
  private batchFor(group: BoardRigGroup): RigBatch | undefined {
    const existing = this.batches.get(group);
    if (existing) return existing;
    const anchor = this.anchors[group];
    if (!anchor) return undefined;
    const batch = createRigBatch(this.scene).setName(`board-rig-${group}`);
    this.board.addAt(batch, this.board.getIndex(anchor) + 1);
    this.batches.set(group, batch);
    return batch;
  }

  private recycle(key: string, slot: Slot): void {
    slot.rig.setVisible(false);
    this.pool.delete(key);
    this.spare.push(slot);
  }

  // RIG-BOARD-R2/R7 Reassign only matching skeletons and keep each batch's allocation bounded.
  private slotFor({ key, kind, group }: BoardRigPose): Slot | undefined {
    const have = this.pool.get(key);
    if (have?.kind === kind) return have;
    if (have) this.recycle(key, have);
    const batch = this.batchFor(group);
    if (!batch) return undefined;

    const spareIndex = this.spare.findIndex(slot => slot.kind === kind);
    let slot = spareIndex < 0 ? undefined : this.spare.splice(spareIndex, 1)[0];
    if (slot) {
      const st = slot.rig.state as unknown as StateApi;
      for (let i = 0; i < st.tracks.length; i++) st.clearTrack(i);
      slot.rig.setRotation(0).setAlpha(1);
      slot.applied = false;
    } else {
      if (batch.rigs.length >= this.balance.ui.boardRig.maxLive) {
        const index = this.spare.findIndex(candidate => batch.rigs.includes(candidate.rig));
        if (index < 0) return undefined;
        const [discarded] = this.spare.splice(index, 1);
        batch.rigs.splice(batch.rigs.indexOf(discarded.rig), 1);
        discarded.rig.destroy();
      }
      const rig = batch.make(BOARD_RIG_REGISTRY[kind].key, 'idle', true).setName(`board-rig-${kind}`);
      rig.timeScale = 0;
      slot = { rig, kind, used: false, applied: false };
    }
    this.pool.set(key, slot);
    return slot;
  }
}
