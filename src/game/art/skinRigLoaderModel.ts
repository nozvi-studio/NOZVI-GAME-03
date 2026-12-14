// SKA-R11..R14 pure LRU of resident skin rigs: the equipped skin is pinned, at most `extra` others stay resident. No Phaser.
export type RigStatus = 'loading' | 'ready';
export interface RigLru {
  readonly extra: number;
  readonly pinned: string | null;
  /** Unpinned resident ids, least recently used first. */
  readonly order: readonly string[];
  readonly status: Readonly<Record<string, RigStatus>>;
  /** Ids pushed out while their load was in flight: freed when the load lands (stale callback). */
  readonly discard: readonly string[];
}
export interface RigLruStep {
  readonly lru: RigLru;
  /** Start loading these ids. */
  readonly load: readonly string[];
  /** Free these ids now (overlay rigs, Rigby2D cache entry, textures). */
  readonly evict: readonly string[];
  /** Emit rigReady for these ids. */
  readonly ready: readonly string[];
}

const NONE: readonly string[] = [];
const same = (lru: RigLru): RigLruStep => ({ lru, load: NONE, evict: NONE, ready: NONE });
const without = (xs: readonly string[], x: string): string[] => xs.filter(v => v !== x);
function omit(rec: Readonly<Record<string, RigStatus>>, id: string): Record<string, RigStatus> {
  const out: Record<string, RigStatus> = {};
  for (const [k, v] of Object.entries(rec)) if (k !== id) out[k] = v;
  return out;
}

export function createRigLru(extra: number): RigLru {
  return { extra, pinned: null, order: [], status: {}, discard: [] };
}

/** SKA-R11 pinned first, then the unpinned entries least recently used first. */
export const residentRigs = (l: RigLru): readonly string[] => (l.pinned === null ? l.order : [l.pinned, ...l.order]);
export const isRigReady = (l: RigLru, id: string): boolean => l.status[id] === 'ready' && residentRigs(l).includes(id);

/** SKA-R11 trim the unpinned list to `extra`: a ready rig is evicted, an in-flight one is discarded on arrival, a not-started one is dropped. */
function trim(l: RigLru, fresh: readonly string[]): RigLruStep {
  let order = l.order, status = l.status, discard = l.discard;
  const evict: string[] = [];
  let load = [...fresh];
  while (order.length > l.extra) {
    const id = order[0]!;
    order = order.slice(1);
    if (load.includes(id)) load = without(load, id);
    else if (status[id] === 'loading') discard = [...discard, id];
    else evict.push(id);
    status = omit(status, id);
  }
  return { lru: { ...l, order, status, discard }, load, evict, ready: NONE };
}

/** SKA-R11 / SKA-R13 / SKA-R14 use a rig: most recently used, loaded if not resident (a pinned rig whose load failed is retried). */
export function requestRig(l: RigLru, id: string): RigLruStep {
  if (id === l.pinned) {
    if (l.status[id] !== undefined) return same(l);
    return { lru: { ...l, status: { ...l.status, [id]: 'loading' } }, load: [id], evict: NONE, ready: NONE };
  }
  const discard = without(l.discard, id);
  const inFlight = discard.length !== l.discard.length; // its stale load is still running: keep it, no second load
  const known = l.status[id] !== undefined;
  const status = known ? l.status : { ...l.status, [id]: 'loading' as const };
  return trim({ ...l, order: [...without(l.order, id), id], status, discard }, known || inFlight ? NONE : [id]);
}

/** SKA-R11 the hero slot shows a resident rig: most recently used, never a load. */
export function touchRig(l: RigLru, id: string): RigLru {
  if (!l.order.includes(id) || l.order[l.order.length - 1] === id) return l;
  return { ...l, order: [...without(l.order, id), id] };
}

/** SKA-R12 pin the equipped skin (never evicted); the old pin becomes the most recently used normal entry. */
export function pinRig(l: RigLru, id: string): RigLruStep {
  if (id === l.pinned) return requestRig(l, id);
  const discard = without(l.discard, id);
  const inFlight = discard.length !== l.discard.length;
  const known = l.status[id] !== undefined;
  const status = known ? l.status : { ...l.status, [id]: 'loading' as const };
  const order = without(l.order, id);
  // SKA-R11 only a resident or loading old pin is demoted; a failed or never-started one would be a phantom LRU entry.
  const withOld = l.pinned !== null && l.status[l.pinned] !== undefined ? [...order, l.pinned] : order;
  return trim({ ...l, pinned: id, order: withOld, status, discard }, known || inFlight ? NONE : [id]);
}

/** SKA-R12b / SKA-R14 a load landed: rigReady if still wanted, else free it (stale callback). */
export function rigLoaded(l: RigLru, id: string): RigLruStep {
  if (l.discard.includes(id)) return { lru: { ...l, discard: without(l.discard, id) }, load: NONE, evict: [id], ready: NONE };
  if (l.status[id] !== 'loading') return { lru: l, load: NONE, evict: residentRigs(l).includes(id) ? NONE : [id], ready: NONE };
  return { lru: { ...l, status: { ...l.status, [id]: 'ready' } }, load: NONE, evict: NONE, ready: [id] };
}

/** SKA-R16 a load failed: forget it so a later request retries; the static head stays. */
export function rigFailed(l: RigLru, id: string): RigLruStep {
  const loading = l.status[id] === 'loading';
  return same({
    ...l,
    status: loading ? omit(l.status, id) : l.status,
    order: loading ? without(l.order, id) : l.order,
    discard: without(l.discard, id),
  });
}

/** SKA-R11 a rig already in the cache when the loader starts: resident and ready without a load, same limit. */
export function adoptRig(l: RigLru, id: string): RigLruStep {
  const r = requestRig(l, id);
  const m = rigLoaded(r.lru, id);
  return { lru: m.lru, load: NONE, evict: [...r.evict, ...m.evict], ready: m.ready };
}
