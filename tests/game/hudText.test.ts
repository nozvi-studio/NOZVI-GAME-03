import { describe, it, expect } from 'vitest';
import { levelTitle, biomeName } from '../../src/game/hudText';
import { t } from '../../src/game/text';

describe('P3b2-R6 HUD header text', () => {
  it('P3b2-R6 level title and biome name; star only on a challenge level', () => {
    expect(levelTitle({ level: 7, challenge: false }, t)).toBe('Level 7');
    expect(levelTitle({ level: 10, challenge: true }, t)).toBe('Level 10 ★');
    expect(biomeName(2, t)).toBe('Berry Jelly');
  });
});
