import { describe, expect, it } from 'vitest';
import { MAX_DAYS, PEOPLE, play, playMany, quantile, skinsWith } from '../../tools/economy/play';

const PLAYERS = 40;

describe('economy simulation on the real rules', () => {
  // The days themselves are a matter of tuning (section 1 of the design; `node tools/economy/simulate.mjs`), so no number is fixed here.
  it.each([0, 3])('ECO-R1..R16 everybody owns all skins in the end, players who play more sooner (%i Epics)', epics => {
    const lives = PEOPLE.map(person => playMany(person, skinsWith(epics), PLAYERS));
    for (const r of lives.flat()) expect(r.all ?? MAX_DAYS).toBeLessThan(MAX_DAYS);
    const days = lives.map(rows => quantile(rows, 'all'));
    expect(days).toEqual([...days].sort((a, b) => b - a));
    expect(new Set(days).size).toBe(PEOPLE.length);
  });
  it('ECO-R2 R3 the first skin comes in the first run', () => {
    for (const person of PEOPLE) expect(playMany(person, skinsWith(0), PLAYERS).map(r => r.firstRun)).toEqual(Array(PLAYERS).fill(1));
  });
  it('the same seed plays the same life', () => {
    expect(play(PEOPLE[1]!, skinsWith(3), 7)).toEqual(play(PEOPLE[1]!, skinsWith(3), 7));
  });
});
