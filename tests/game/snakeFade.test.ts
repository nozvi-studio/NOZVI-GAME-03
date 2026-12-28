import { describe, expect, it, vi } from 'vitest';
import { SnakeFade, type FadePart } from '../../src/game/render/SnakeFade';

const LOW = 0.45;
const part = (visible = true): FadePart => ({ visible, alpha: 1, setAlpha(a: number) { this.alpha = a; return this; } });

/** A composite that remembers how opaque each part was when it was drawn. */
function composite() {
  const seen = { drawn: [] as { part: FadePart; alpha: number }[], alpha: 1, visible: true };
  const target = {
    clear() { seen.drawn = []; },
    draw(parts: readonly FadePart[]) { seen.drawn.push(...parts.map(p => ({ part: p, alpha: p.alpha }))); },
    setAlpha(a: number) { seen.alpha = a; },
    setVisible(v: boolean) { seen.visible = v; },
  };
  return { seen, create: vi.fn(() => target) };
}

describe('MEC-019-R7 the invulnerable snake fades as one picture', () => {
  it('a faded frame draws the opaque parts into one composite and shows only that, at the low alpha', () => {
    const c = composite(), body = part(), head = part();
    new SnakeFade(c.create).apply(LOW, [body, head]);
    expect(c.seen.drawn).toEqual([{ part: body, alpha: 1 }, { part: head, alpha: 1 }]);
    expect([body.alpha, head.alpha, c.seen.alpha, c.seen.visible]).toEqual([0, 0, LOW, true]);
  });

  it('a hidden part (the mango of the eating head) is not drawn into the composite', () => {
    const c = composite(), body = part(), mango = part(false);
    new SnakeFade(c.create).apply(LOW, [body, mango]);
    expect(c.seen.drawn.map(d => d.part)).toEqual([body]);
    expect(mango.alpha).toBe(1);
  });

  it('a full frame leaves the parts alone and hides the composite of the frame before', () => {
    const c = composite(), fade = new SnakeFade(c.create), body = part();
    fade.apply(LOW, [body]);
    body.setAlpha(1);
    fade.apply(1, [body]);
    expect([body.alpha, c.seen.visible]).toEqual([1, false]);
  });

  it('the composite is made once, and only when the snake first fades', () => {
    const c = composite(), fade = new SnakeFade(c.create);
    fade.apply(1, [part()]);
    expect(c.create).not.toHaveBeenCalled();
    fade.apply(LOW, [part()]);
    fade.apply(LOW, [part()]);
    expect(c.create).toHaveBeenCalledTimes(1);
  });
});
