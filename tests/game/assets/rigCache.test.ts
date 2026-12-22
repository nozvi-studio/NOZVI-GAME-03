// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { rigPagesLoaded } from '../../../src/game/assets/rigCache';

describe('SKA-R16 a rig is loaded only with its page images', () => {
  it('SKA-R16 a rig whose atlas lists no page is not loaded (empty pages map)', () => {
    expect(rigPagesLoaded({ pages: new Map() }, () => true)).toBe(false);
    expect(rigPagesLoaded({ pages: new Map([['a.png', 'k']]) }, () => true)).toBe(true);
  });
  it('SKA-R16 one missing page is enough to be not loaded', () => {
    expect(rigPagesLoaded({ pages: new Map([['a.png', 'a'], ['b.png', 'b']]) }, k => k === 'a')).toBe(false);
  });
});
