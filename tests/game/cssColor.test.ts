import { describe, expect, it } from 'vitest';
import { cssColorToInt } from '../../src/game/art/cssColor';

describe('META3-R38 cssColorToInt reads the computed halo', () => {
  it('parses hex and rgb forms, rejects the rest', () => {
    expect(cssColorToInt('#a8e6ff')).toBe(0xa8e6ff);
    expect(cssColorToInt(' #fa0 ')).toBe(0xffaa00);
    expect(cssColorToInt('rgb(10, 20, 30)')).toBe(0x0a141e);
    expect(cssColorToInt('rgba(255 255 255 / 0.5)')).toBe(0xffffff);
    expect(cssColorToInt('var(--x)')).toBeNull();
    expect(cssColorToInt('')).toBeNull();
  });
});
