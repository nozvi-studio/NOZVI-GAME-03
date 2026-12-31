// @vitest-environment happy-dom
// ONB-R16 the light, the bubble and the hand. happy-dom has no layout: rects and sizes are stubbed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { add, fire, makePage, q, stubRect } from './guideHarness';

let page: ReturnType<typeof makePage>;
beforeEach(() => {
  const size = (bubble: number, stage: number) => function (this: HTMLElement): number {
    if (this.classList.contains('d4-guide-bubble')) return bubble;
    return this.classList.contains('d4-guide-stage') ? stage : 0;
  };
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(size(200, 360));
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(size(60, 780));
  page = makePage();
});
afterEach(() => {
  page.layer.dispose();
  vi.restoreAllMocks();
});

const box = (node: HTMLElement) => [node.style.left, node.style.top, node.style.width, node.style.height];
const bubble = () => document.querySelector<HTMLElement>('[data-qa="guide-bubble"]');

describe('ONB-R16 the light', () => {
  it('ONB-R16 opens wide, closes after the delay, then brings bubble and hand', () => {
    page.layer.light(page.spec());
    const hole = q('guide-hole');
    page.clock.advance(299);
    expect(hole.classList.contains('is-wide')).toBe(true);
    page.clock.advance(20);
    expect(hole.classList.contains('is-wide')).toBe(false);
    expect(hole.style.transitionDuration).toBe('500ms');
    expect(box(hole)).toEqual(['103px', '383px', '74px', '74px']);
    expect(bubble()).toBeNull();
    expect(q('guide-hand').hidden).toBe(true);
    page.clock.advance(500);
    expect(bubble()?.textContent).toBe('Tap it');
    expect(bubble()?.closest('[role="status"]')).not.toBeNull();
    expect(q('guide-hand').hidden).toBe(false);
  });

  it('ONB-R16 a pill is the box of the target with its margin, a picture leads the text', () => {
    page.lit({ shape: 'pill', size: 8, picture: '/ui/currency/marble.webp' });
    expect(box(q('guide-hole'))).toEqual(['92px', '392px', '96px', '56px']);
    expect(q('guide-hole').style.borderRadius).toBe('28px');
    expect(bubble()?.firstElementChild?.getAttribute('src')).toBe('/ui/currency/marble.webp');
  });

  it('ONB-R16 follows a target that is drawn anew, and dims without a hole while there is none', () => {
    page.lit();
    q('target').remove();
    page.clock.advance(32);
    expect(q('guide-hole').hidden).toBe(true);
    expect(q('guide-stage').classList.contains('is-dim')).toBe(true);
    expect(bubble()).toBeNull();
    const next = add(page.screen, 'button', 'target');
    stubRect(next, 200, 500, 80, 40);
    page.clock.advance(32);
    expect(q('guide-hole').hidden).toBe(false);
    expect(q('guide-stage').classList.contains('is-dim')).toBe(false);
    expect(box(q('guide-hole'))).toEqual(['203px', '483px', '74px', '74px']);
    expect(document.activeElement).toBe(next);
    const seen = vi.fn();
    next.addEventListener('click', seen);
    fire(next, 'click');
    expect(seen).toHaveBeenCalled();
  });

  it('ONB-R16 measures in the px of a scaled stage', () => {
    stubRect(q('guide-stage'), 10, 20, 720, 1560);
    stubRect(page.target, 210, 820, 160, 80);
    page.lit();
    expect(box(q('guide-hole'))).toEqual(['103px', '383px', '74px', '74px']);
  });

  it('ONB-R16 writes only on change', () => {
    page.lit();
    const hole = q('guide-hole');
    hole.style.left = '1px';
    page.clock.advance(100);
    expect(hole.style.left).toBe('1px');
    stubRect(page.target, 120, 400, 80, 40);
    page.clock.advance(32);
    expect(hole.style.left).toBe('123px');
  });

  it('ONB-R16 the bubble stands above, its tip on the target', () => {
    page.lit();
    // hole 383..457, centre 140: above = 383 - 16 - 60
    expect([bubble()!.style.left, bubble()!.style.top]).toEqual(['140px', '307px']);
    expect(bubble()!.classList.contains('is-under')).toBe(false);
    expect(bubble()!.style.getPropertyValue('--tip')).toBe('0px');
  });

  it('ONB-R16 the bubble goes below without room and stays 12 px inside', () => {
    stubRect(page.target, 320, 100, 30, 30);
    page.lit();
    expect(bubble()!.classList.contains('is-under')).toBe(true);
    expect([bubble()!.style.left, bubble()!.style.top]).toEqual(['248px', '168px']);
    expect(bubble()!.style.getPropertyValue('--tip')).toBe('76px');
  });

  it('ONB-R16 the hand taps from the side that keeps it on the screen', () => {
    page.lit();
    const hand = q('guide-hand');
    expect(hand.classList.contains('is-mirrored')).toBe(false);
    expect(hand.style.getPropertyValue('--r')).toBe('-35deg');
    stubRect(page.target, 300, 720, 50, 40);
    page.clock.advance(32);
    expect(hand.classList.contains('is-mirrored')).toBe(true);
    expect(hand.style.getPropertyValue('--r')).toBe('-50deg');
  });

  it('ONB-R16 a light after shown pages keeps the dim while it waits', () => {
    page.layer.show(document.createElement('div'));
    expect(q('guide-stage').classList.contains('is-dim')).toBe(true);
    page.layer.light(page.spec());
    expect(q('guide-stage').classList.contains('is-dim')).toBe(false);
    expect(q('guide-hole').classList.contains('is-wide')).toBe(false);
    expect(box(q('guide-hole'))).toEqual(['180px', '900px', '0px', '0px']);
  });
});
