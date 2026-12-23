// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isRigLoaded, rigPagesLoaded } from '../../../src/game/assets/rigCache';

describe('SKA-R16 a rig is loaded only with its page images', () => {
  it('SKA-R16 a rig whose atlas lists no page is not loaded (empty pages map)', () => {
    expect(rigPagesLoaded({ pages: new Map() }, () => true)).toBe(false);
    expect(rigPagesLoaded({ pages: new Map([['a.png', 'k']]) }, () => true)).toBe(true);
  });
  it('RIG-BOARD-R8 TI-43 a rig in the cache without its page image is not loaded', () => {
    const home = (page: boolean) => ({ cache: { custom: { rigby2d: { get: () => ({ pages: new Map([['rock.png', 'k']]) }) } } }, textures: { remove: () => undefined, exists: () => page } });
    expect(isRigLoaded(home(false), 'rig/rock')).toBe(false);
    expect(isRigLoaded(home(true), 'rig/rock')).toBe(true);
    expect(isRigLoaded({ cache: { custom: {} } }, 'rig/rock')).toBe(false);
  });
  it('SKA-R16 one missing page is enough to be not loaded', () => {
    expect(rigPagesLoaded({ pages: new Map([['a.png', 'a'], ['b.png', 'b']]) }, k => k === 'a')).toBe(false);
  });
});
