// MM-R47 generator for src/game/marble/launchTable.ts (skipped unless MARBLE_TABLE_WRITE=1).
// Regenerate: $env:MARBLE_TABLE_WRITE=1; npx vitest run --configLoader native --pool threads --maxWorkers 2 tools/marble-preview/launchTableGen.test.ts
import { writeFileSync } from 'node:fs';
import { describe, it } from 'vitest';
import { simulateShot, type PrizeSlot } from '../../src/game/marble/marbleSim';

const SIZE = 256;
const SLOTS = 5;
const OUT = new URL('../../src/game/marble/launchTable.ts', import.meta.url);

describe.skipIf(!process.env.MARBLE_TABLE_WRITE)('MM-R47 launch table generator', () => {
  it('MM-R47 writes launchTable.ts', () => {
    const rows: number[][] = Array.from({ length: SLOTS }, () => []);
    let scanned = 0;
    // One single-trial sim per candidate seed; bucket by where it landed.
    for (let seed = 1; rows.some(r => r.length < SIZE); seed++) {
      scanned = seed;
      const shot = simulateShot(0 as PrizeSlot, seed, { maxTries: 1 });
      const landed = shot.railClean !== false ? shot.landedSlot : null; // MM-R51 rail-art overlap counts as a miss
      if (landed !== null && landed >= 0 && landed < SLOTS && rows[landed].length < SIZE) rows[landed].push(seed);
    }
    const fmt = (row: number[]) => {
      const lines: string[] = [];
      for (let i = 0; i < row.length; i += 10) lines.push('    ' + row.slice(i, i + 10).join(', ') + ',');
      return '  [\n' + lines.join('\n') + '\n  ],';
    };
    const src = `// GENERATED FILE - do not edit. MM-R47 launch-seed table: seeds whose FIRST simulated trial lands in the slot.
// Regenerate (PowerShell): $env:MARBLE_TABLE_WRITE=1; npx vitest run --configLoader native --pool threads --maxWorkers 2 tools/marble-preview/launchTableGen.test.ts
// Candidate seeds 1..${scanned} were scanned. Regenerate whenever marbleLayout.ts or marbleSim.ts physics change.

import { rngFrom, seedRng } from '../../core';

export const LAUNCH_TABLE_SIZE = ${SIZE};

export const LAUNCH_TABLE: readonly (readonly number[])[] = [
${rows.map(fmt).join('\n')}
];

// MM-R47: pick a precomputed first-trial seed for the slot; simulateShot then needs one trial.
export function launchSeed(slot: number, shotSeed: number): number {
  const row = Number.isInteger(slot) ? LAUNCH_TABLE[slot] : undefined;
  if (!row || row.length === 0) return shotSeed;
  return row[rngFrom(seedRng((shotSeed ^ 0x85ebca6b) >>> 0)).int(row.length)];
}
`;
    writeFileSync(OUT, src.replace(/\r\n/g, '\n'));
    console.log(`MM-R47 scanned seeds 1..${scanned}`);
  }, 1_800_000);
});
