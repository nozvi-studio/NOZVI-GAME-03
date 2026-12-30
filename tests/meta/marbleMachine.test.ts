import { describe, expect, it } from 'vitest';
import { oddsTable } from '../../src/meta/marbleMachine';
import { loadBalance } from '../support/balance';

describe('MEC-010 the pockets', () => {
  it('MEC-010-R6 the public odds table sums to 100 and mirrors the config', () => {
    const t = oddsTable(loadBalance().marbleMachine);
    expect(t.map(r => r.percent)).toEqual([30, 17.5, 5, 17.5, 30]);
    expect(t.reduce((n, r) => n + r.percent, 0)).toBeCloseTo(100);
    expect(t[2]).toMatchObject({ kind: 'mystery' });
  });
});
