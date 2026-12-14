import { describe, expect, it } from 'vitest';
import {
  adoptRig, createRigLru, isRigReady, pinRig, requestRig, residentRigs, rigFailed, rigLoaded, touchRig, type RigLru,
} from '../../src/game/art/skinRigLoaderModel';

/** Load a list of ids to ready, one after another. */
const ready = (l: RigLru, ...ids: string[]): RigLru => ids.reduce((acc, id) => rigLoaded(requestRig(acc, id).lru, id).lru, l);
const pinnedSnake = (extra = 2): RigLru => rigLoaded(pinRig(createRigLru(extra), 'snake').lru, 'snake').lru;

describe('SKA-R11..R14 rig LRU model', () => {
  it('SKA-R11 keeps the pinned skin plus at most lruExtra others, evicting the least recently used ready rig', () => {
    const first = pinRig(createRigLru(2), 'snake');
    expect(first.load).toEqual(['snake']);
    const l = ready(pinnedSnake(), 'ginger', 'pup');
    const s = requestRig(l, 'tuxedo');
    expect(s.load).toEqual(['tuxedo']);
    expect(s.evict).toEqual(['ginger']);
    expect(residentRigs(s.lru)).toEqual(['snake', 'pup', 'tuxedo']);
  });
  it('SKA-R11 a request or a touch marks the entry most recently used without a second load', () => {
    let l = ready(pinnedSnake(), 'ginger', 'pup');
    const again = requestRig(l, 'ginger');
    expect(again.load).toEqual([]);
    l = again.lru;
    expect(requestRig(l, 'tuxedo').evict).toEqual(['pup']);
    const touched = touchRig(ready(pinnedSnake(), 'ginger', 'pup'), 'ginger');
    expect(requestRig(touched, 'tuxedo').evict).toEqual(['pup']);
    expect(touchRig(touched, 'capy')).toBe(touched);   // not resident: a touch never loads
  });
  it('SKA-R12 the pinned skin is never evicted; re-pinning turns the old pin into a normal LRU entry', () => {
    let l = ready(pinnedSnake(), 'ginger', 'pup');
    const s = pinRig(l, 'capy');
    expect(s.load).toEqual(['capy']);
    expect(s.evict).toEqual(['ginger']);
    expect(residentRigs(s.lru)).toEqual(['capy', 'pup', 'snake']);
    l = rigLoaded(s.lru, 'capy').lru;
    expect(requestRig(l, 'tuxedo').evict).toEqual(['pup']);
    l = rigLoaded(requestRig(l, 'tuxedo').lru, 'tuxedo').lru;
    expect(requestRig(l, 'ginger').evict).toEqual(['snake']);  // the old pin is evictable now
    expect(isRigReady(l, 'capy')).toBe(true);
  });
  it('SKA-R14 stale callback: a rig pushed out while loading is freed on arrival and never reported ready', () => {
    let l = pinnedSnake();
    for (const id of ['ginger', 'pup', 'tuxedo']) l = requestRig(l, id).lru;
    expect(l.discard).toEqual(['ginger']);
    const g = rigLoaded(l, 'ginger');
    expect(g.ready).toEqual([]);
    expect(g.evict).toEqual(['ginger']);
    expect(rigLoaded(g.lru, 'pup').ready).toEqual(['pup']);
  });
  it('SKA-R13 re-requesting a skin whose stale load is still in flight keeps it, without a second load', () => {
    let l = pinnedSnake();
    for (const id of ['ginger', 'pup', 'tuxedo']) l = requestRig(l, id).lru;
    const back = requestRig(l, 'ginger');
    expect(back.load).toEqual([]);
    expect(back.lru.discard).toEqual(['pup']);
    expect(rigLoaded(back.lru, 'ginger').ready).toEqual(['ginger']);
  });
  it('SKA-R16 a failed load is forgotten and retried on the next request (pinned included)', () => {
    let l = requestRig(pinnedSnake(), 'ginger').lru;
    l = rigFailed(l, 'ginger').lru;
    expect(residentRigs(l)).toEqual(['snake']);
    expect(requestRig(l, 'ginger').load).toEqual(['ginger']);
    const p = rigFailed(pinRig(createRigLru(2), 'snake').lru, 'snake').lru;
    expect(requestRig(p, 'snake').load).toEqual(['snake']);
  });
  it('SKA-R11 lruExtra 0 keeps only the pinned rig; a preview request is never loaded', () => {
    const s = requestRig(pinnedSnake(0), 'ginger');
    expect(s.load).toEqual([]);
    expect(residentRigs(s.lru)).toEqual(['snake']);
    expect(s.lru.discard).toEqual([]);
  });
  it('SKA-R11 adoptRig takes a rig already in the cache as ready, within the same limit', () => {
    let l = pinRig(createRigLru(1), 'snake').lru;
    l = adoptRig(l, 'snake').lru;
    expect(isRigReady(l, 'snake')).toBe(true);
    l = adoptRig(l, 'ginger').lru;
    const s = adoptRig(l, 'pup');
    expect(s.evict).toEqual(['ginger']);
    expect(s.load).toEqual([]);
    expect(residentRigs(s.lru)).toEqual(['snake', 'pup']);
  });
});
