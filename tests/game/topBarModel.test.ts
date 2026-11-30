import { expect, it } from 'vitest';
import { barEnqueue, barMode, barTick, eatCancelsBar, IDLE_BAR, type BarStep } from '../../src/game/hud/topBarModel';

const msg = (text: string): BarStep => ({ kind: 'msg', msg: { text, icon: 'up', tone: 'gold' }, ms: 1000 });
const seq: BarStep[] = [{ kind: 'fill', ms: 450 }, msg('Level 12!'), msg('Mint Frost'), { kind: 'drain', ms: 350 }];

it('HUD-TOP-R6 idle bar shows progress; a level-up runs fill -> messages -> drain -> progress', () => {
  expect(barMode(IDLE_BAR)).toEqual({ mode: 'progress' });
  let s = barEnqueue(IDLE_BAR, seq, 8);
  expect(barMode(s)).toEqual({ mode: 'full' });
  s = barTick(s, 450); expect(barMode(s)).toEqual({ mode: 'message', msg: { text: 'Level 12!', icon: 'up', tone: 'gold' } });
  s = barTick(s, 1000); expect(barMode(s)).toMatchObject({ mode: 'message', msg: { text: 'Mint Frost' } });
  s = barTick(s, 1000); expect(barMode(s)).toEqual({ mode: 'drain', k: 0 });
  s = barTick(s, 175); expect(barMode(s)).toEqual({ mode: 'drain', k: 0.5 });
  s = barTick(s, 175); expect(barMode(s)).toEqual({ mode: 'progress' });
});
it('HUD-TOP-R5 a large dt skips across several steps; extra time is dropped when idle', () => {
  const s = barTick(barEnqueue(IDLE_BAR, seq, 8), 2500);
  expect(barMode(s)).toMatchObject({ mode: 'drain' });
  expect(barTick(s, 99_999)).toEqual(IDLE_BAR);
});
it('HUD-TOP-R5 enqueue appends behind a running sequence and caps the queue', () => {
  let s = barEnqueue(IDLE_BAR, [msg('A')], 8);
  s = barTick(s, 400);
  s = barEnqueue(s, [msg('B'), msg('C')], 2);
  expect(s.steps.length).toBe(2);
  expect(barMode(s)).toMatchObject({ msg: { text: 'A' } });
  expect(s.leftMs).toBe(600);
});
it('HUD-TOP-R7 eating cancels a showing message, but not the eat that caused the level-up', () => {
  const ate = { type: 'ate', x: 1, y: 1, golden: false, points: 1, progressGain: 1, source: 'mango' } as const;
  const lvl = { type: 'levelUp', level: 2, biome: 1, challenge: false, biomeChanged: false, clearedLevelTimeMs: 1 } as const;
  expect(eatCancelsBar([ate])).toBe(true);
  expect(eatCancelsBar([ate, lvl])).toBe(false);
  expect(eatCancelsBar([lvl])).toBe(false);
  expect(eatCancelsBar([])).toBe(false);
});
