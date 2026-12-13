// MM-R51 board metrics (skipped unless MARBLE_METRICS=1): per-slot tries, median contacts, direct swoops, sample trajectories.
// Run (PowerShell): $env:MARBLE_METRICS=1; $env:MARBLE_SIM_SEEDS=200; npx vitest run --configLoader native --pool threads --maxWorkers 2 tools/marble-preview/boardMetrics.test.ts
import { writeFileSync } from 'node:fs';
import { Console } from 'node:console';
import { describe, it } from 'vitest';
import { simulateShot, type PrizeSlot } from '../../src/game/marble/marbleSim';

const SEEDS = Number(process.env.MARBLE_SIM_SEEDS ?? 200);
const SWOOP_CONTACTS = 3; // fewer contacts than this into an outer pocket counts as a direct swoop
const SAMPLES = 4;
const out = new Console(process.stdout, process.stderr);
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

describe.skipIf(!process.env.MARBLE_METRICS)('MM-R51 board metrics', () => {
  it('MM-R51 prints metrics', () => {
    const all: number[] = [];
    let swoops = 0, walls = 0;
    const samples: Record<number, unknown[]> = {};
    for (const slot of [0, 1, 2, 3, 4] as PrizeSlot[]) {
      const results = Array.from({ length: SEEDS }, (_, seed) => simulateShot(slot, seed));
      const tries = results.map(r => r.tries).sort((a, b) => a - b);
      const contacts = results.map(r => r.hits.filter(h => h.kind !== 'wall').length);
      const sw = slot === 0 || slot === 4 ? contacts.filter(c => c < SWOOP_CONTACTS).length : 0;
      swoops += sw; all.push(...contacts);
      walls += results.filter(r => r.hits.some(h => h.kind === 'wall' && h.frame <= 3)).length;
      const ok = results.filter(r => r.ok).length;
      out.log(`MM-R51 slot=${slot} ok=${ok}/${SEEDS} mean=${(tries.reduce((a, b) => a + b, 0) / tries.length).toFixed(2)} p95=${tries[Math.ceil(tries.length * 0.95) - 1]} max=${tries[tries.length - 1]} medContacts=${median(contacts)} swoops=${sw}`);
      samples[slot] = results.slice(0, SAMPLES).map(r => r.frames.map(p => [Math.round(p.x), Math.round(p.y)]));
    }
    out.log(`MM-R51 overall medContacts=${median(all)} swoops(0,4)=${swoops} earlyWall=${walls}`);
    if (process.env.MARBLE_SAMPLES_OUT) writeFileSync(process.env.MARBLE_SAMPLES_OUT, JSON.stringify(samples));
  }, 1_800_000);
});
