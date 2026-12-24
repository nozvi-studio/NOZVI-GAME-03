// @vitest-environment node
// Record again only for an approved rule change: $env:GOLDEN_WRITE=1; npx vitest run tests/core/golden --configLoader native --pool threads --maxWorkers 1
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stateOf } from '../../../src/core/simInternal';
import { chooseMove } from '../../../tools/bot/policy';
import { goldenBalance, goldenSim, LEVELS, playGolden, PROFILES, runKey, SEEDS, type GoldenRun, type Input, type Profile } from './golden';

const FILE = 'tests/fixtures/golden-runs.json';
const SKILL_EVERY_MS = 3_100;
const each = (profile: Profile): { level: number; seed: number; key: string }[] =>
  LEVELS.flatMap(level => SEEDS.map(seed => ({ level, seed, key: runKey(profile, level, seed) })));

if (process.env.GOLDEN_WRITE) {
  it('records the golden runs with the bot', { timeout: 1_800_000 }, () => {
    const out: Record<string, GoldenRun> = {};
    for (const profile of PROFILES) {
      const b = goldenBalance(profile);
      for (const { level, seed, key } of each(profile)) {
        const sim = goldenSim(b, level, seed), s = stateOf(sim), inputs: Input[] = [];
        let seen = '';
        const result = playGolden(sim, t => {
          const due: Input[] = [], head = `${s.snake[0]!.x},${s.snake[0]!.y}`;
          if (t % SKILL_EVERY_MS === SKILL_EVERY_MS - 1) due.push([t, (Math.floor(t / SKILL_EVERY_MS) % 2) as 0 | 1]);
          if (head !== seen) {
            seen = head;
            const m = chooseMove(b, s);
            if (m.x !== s.dir.x || m.y !== s.dir.y) due.push([t, m.x ? (m.x > 0 ? 'r' : 'l') : m.y > 0 ? 'd' : 'u']);
          }
          inputs.push(...due);
          return due;
        });
        out[key] = { inputs, ...result };
      }
    }
    writeFileSync(FILE, `{\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
  });
} else {
  const recorded = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, GoldenRun>;
  describe.each(PROFILES)('CC-01 golden runs, %s', profile => {
    const b = goldenBalance(profile);
    it.each(each(profile))('$key', { timeout: 60_000 }, ({ level, seed, key }) => {
      const run = recorded[key]!;
      let i = 0;
      const result = playGolden(goldenSim(b, level, seed), t => {
        const due: Input[] = [];
        while (run.inputs[i]?.[0] === t) due.push(run.inputs[i++]!);
        return due;
      });
      expect(result).toEqual({ hashes: run.hashes, end: run.end });
    });
  });
}
