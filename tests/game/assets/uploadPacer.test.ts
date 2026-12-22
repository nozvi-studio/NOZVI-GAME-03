// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createUploadPacer } from '../../../src/game/assets/uploadPacer';

function setup() {
  const frames: (() => void)[] = [];
  const done: string[] = [];
  const pacer = createUploadPacer(fn => { frames.push(fn); });
  return { pacer, frames, done, add: (n: string) => pacer.push(() => { done.push(n); }), frame: () => frames.shift()?.() };
}

describe('ASSET-R6 upload pacer', () => {
  it('ASSET-R6 finishes one image per frame, in order', () => {
    const { add, frame, done, frames } = setup();
    add('a'); add('b'); add('c');
    expect(done).toEqual([]);
    expect(frames).toHaveLength(1); // one frame request for the whole queue
    frame(); expect(done).toEqual(['a']);
    frame(); frame(); expect(done).toEqual(['a', 'b', 'c']);
    expect(frames).toHaveLength(0); // idle: no frame is requested for nothing
  });
  it('ASSET-R6 a covered screen has no limit', () => {
    const { pacer, add, frame, done } = setup();
    pacer.cover(true);
    add('a'); add('b'); add('c');
    frame();
    expect(done).toEqual(['a', 'b', 'c']);
  });
  it('ASSET-R6 covering the screen in the middle of a load finishes the rest at the next frame; uncovering paces again', () => {
    const { pacer, add, frame, done } = setup();
    add('a'); add('b'); add('c');
    frame();
    pacer.cover(true);
    frame(); expect(done).toEqual(['a', 'b', 'c']);
    pacer.cover(false);
    add('d'); add('e');
    frame(); expect(done).toEqual(['a', 'b', 'c', 'd']);
  });
  it('ASSET-R3 one failing image does not stop the queue', () => {
    const { pacer, add, frame, done } = setup();
    pacer.push(() => { throw new Error('bad image'); });
    add('b');
    expect(frame).toThrow('bad image'); // still reported, not swallowed
    frame();
    expect(done).toEqual(['b']);
  });
  it('reports how many images wait', () => {
    const { pacer, add, frame } = setup();
    add('a'); add('b'); frame();
    expect(pacer.waiting).toBe(1);
  });
});
