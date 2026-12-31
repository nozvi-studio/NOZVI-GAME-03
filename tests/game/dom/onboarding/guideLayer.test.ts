// @vitest-environment happy-dom
// ONB-R16 ONB-R19 the input filter of the guide layer and "Skip".
import { afterEach, describe, expect, it, vi } from 'vitest';
import { add, fire, key, makePage, PRESS, q } from './guideHarness';

/** Who got the event: listeners on the node itself and on document. */
function spy(node: Element, types: readonly string[] = PRESS) {
  const seen: string[] = [];
  const onNode = (e: Event): void => { seen.push(e.type); };
  const onDoc = (e: Event): void => { if (e.target === node) seen.push(`doc:${e.type}`); };
  for (const t of types) {
    node.addEventListener(t, onNode);
    document.addEventListener(t, onDoc);
  }
  return seen;
}
const tap = (node: Element): void => { for (const t of PRESS) fire(node, t); };
let page: ReturnType<typeof makePage>;
const make = () => (page = makePage());
afterEach(() => page.layer.dispose());

describe('ONB-R16 input filter', () => {
  it('ONB-R16 is the last child of the root', () => {
    const p = make();
    p.lit();
    expect(p.root.lastElementChild).toBe(q('guide'));
  });

  it('ONB-R16 a tap on anything but the target reaches nobody', () => {
    const p = make();
    const seen = [spy(p.other), spy(p.tab), spy(p.screen)];
    p.lit();
    tap(p.other);
    tap(p.tab);
    tap(p.screen);
    expect(seen.flat()).toEqual([]);
    expect(fire(p.other, 'click').defaultPrevented).toBe(true);
  });

  it('ONB-R16 the target and what is in it react only once the light stands', () => {
    const p = make();
    const seen = spy(p.inner, ['click']);
    p.layer.light(p.spec());
    tap(p.inner);
    p.clock.advance(799);
    tap(p.inner);
    expect(seen).toEqual([]);
    p.clock.advance(1);
    tap(p.inner);
    expect(seen).toEqual(['click', 'doc:click']);
  });

  it('ONB-R16 a press let through gets its release even when the light moved on', () => {
    const p = make();
    const seen = spy(p.target, ['pointerup', 'mouseup', 'touchend']);
    p.lit();
    for (const t of ['pointerdown', 'mousedown', 'touchstart']) fire(p.target, t);
    p.layer.light(p.spec({ target: () => p.tab }));
    for (const t of ['pointerup', 'mouseup', 'touchend']) fire(p.target, t);
    expect(seen.filter(t => !t.startsWith('doc:'))).toEqual(['pointerup', 'mouseup', 'touchend']);
  });

  it('ONB-R16 a press begun before the light stood does not end in a tap', () => {
    const p = make();
    const seen = spy(p.target);
    p.layer.light(p.spec());
    fire(p.target, 'pointerdown');
    p.clock.advance(900);
    fire(p.target, 'pointerup');
    fire(p.target, 'click', { detail: 1 });
    expect(seen).toEqual([]);
  });

  it('ONB-R16 the screen behind does not scroll', () => {
    const p = make();
    p.lit();
    for (const node of [p.screen, p.target]) {
      expect(fire(node, 'touchmove').defaultPrevented).toBe(true);
      expect(fire(node, 'wheel').defaultPrevented).toBe(true);
    }
    expect(fire(q('guide-skip'), 'wheel').defaultPrevented).toBe(false);
  });

  it('ONB-R16 Escape reaches no document listener, added before or after', () => {
    document.body.replaceChildren();
    const early = vi.fn();
    const late = vi.fn();
    document.addEventListener('keydown', early, true);
    const p = make();
    document.addEventListener('keydown', late, true);
    p.lit();
    key('Escape');
    p.layer.wait('.nothing');
    key('Escape');
    key('a');
    expect(early).not.toHaveBeenCalled();
    expect(late).not.toHaveBeenCalled();
    document.removeEventListener('keydown', early, true);
    document.removeEventListener('keydown', late, true);
  });

  it('ONB-R16 Enter and Space pass only on an allowed element', () => {
    const p = make();
    p.lit();
    expect(document.activeElement).toBe(p.target);
    const seen = vi.fn();
    document.addEventListener('keydown', seen);
    expect(key('Enter').defaultPrevented).toBe(false);
    p.other.focus();
    expect(key('Enter').defaultPrevented).toBe(true);
    expect(key(' ').defaultPrevented).toBe(true);
    expect(seen).toHaveBeenCalledTimes(1);
    document.removeEventListener('keydown', seen);
  });

  it('ONB-R16 Tab cycles through the target and Skip', () => {
    const p = make();
    p.lit();
    key('Tab');
    expect(document.activeElement).toBe(q('guide-skip'));
    key('Tab');
    expect(document.activeElement).toBe(p.target);
    key('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(q('guide-skip'));
    p.other.focus();
    key('Tab');
    expect(document.activeElement).toBe(p.target);
  });

  it('ONB-R16 show(): only the node and Skip react', () => {
    const p = make();
    const node = document.createElement('div');
    const next = add(node, 'button', 'next');
    const inNode = spy(next, ['click']);
    const foreign = spy(p.target);
    p.lit();
    p.layer.show(node);
    tap(p.target);
    fire(next, 'click');
    expect(foreign).toEqual([]);
    expect(inNode).toEqual(['click', 'doc:click']);
    next.focus();
    key('Tab');
    expect(document.activeElement).toBe(q('guide-skip'));
    key('Tab');
    expect(document.activeElement).toBe(next);
    p.lit();
    expect(node.isConnected).toBe(false);
  });

  it('ONB-R16 wait(): only what matches reacts, and nothing is shown', () => {
    const p = make();
    const egg = add(p.screen, 'div', 'egg');
    egg.className = 'egg';
    const open = add(egg, 'button', 'open');
    const inEgg = spy(open, ['click']);
    const foreign = spy(p.target);
    p.lit();
    p.layer.wait('.egg');
    tap(p.target);
    fire(open, 'click');
    expect(foreign).toEqual([]);
    expect(inEgg).toEqual(['click', 'doc:click']);
    expect(fire(open, 'touchmove').defaultPrevented).toBe(false);
    expect(q('guide-stage').hidden).toBe(true);
    key('Tab');
    expect(document.activeElement).toBe(open);
    expect(p.clock.pending()).toBe(0);
  });

  it('ONB-R16 dispose leaves nothing behind, twice', () => {
    const p = make();
    const seen = spy(p.other, ['click']);
    p.layer.light(p.spec());
    p.layer.dispose();
    p.layer.dispose();
    expect(p.clock.pending()).toBe(0);
    expect(document.querySelector('[data-qa="guide"]')).toBeNull();
    tap(p.other);
    expect(seen).toEqual(['click', 'doc:click']);
    p.other.focus();
    for (const k of ['Escape', 'Enter', 'Tab', 'a']) expect(key(k).defaultPrevented).toBe(false);
    expect(fire(p.screen, 'wheel').defaultPrevented).toBe(false);
  });
});

describe('ONB-R19 Skip', () => {
  const openSheet = (): void => { fire(q('guide-skip'), 'click'); };

  it('ONB-R19 asks once, with the big button focused, and only the sheet reacts', () => {
    const p = make();
    const seen = spy(p.target);
    p.lit();
    openSheet();
    const dialog = q('guide-sheet');
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('guide.skipTitle');
    expect(dialog.textContent).toContain('NOTE');
    expect(document.activeElement).toBe(q('guide-stay'));
    tap(p.target);
    expect(seen).toEqual([]);
    key('Tab');
    expect(document.activeElement).toBe(q('guide-leave'));
    key('Tab');
    expect(document.activeElement).toBe(q('guide-stay'));
    expect(p.synth.play).toHaveBeenCalledWith('uiTap');
  });

  it('ONB-R19 "Go on" and Escape close it and the light goes on', () => {
    const p = make();
    const seen = spy(p.target, ['click']);
    p.lit();
    for (const close of [() => fire(q('guide-stay'), 'click'), () => key('Escape')]) {
      openSheet();
      close();
      expect(document.querySelector('[data-qa="guide-sheet"]')).toBeNull();
      expect(document.activeElement).toBe(q('guide-skip'));
    }
    p.clock.advance(100);
    fire(p.target, 'click');
    expect(seen).toEqual(['click', 'doc:click']);
    expect(p.onSkip).not.toHaveBeenCalled();
  });

  it('ONB-R19 "Skip" of the sheet calls onSkip once', () => {
    const p = make();
    p.lit();
    openSheet();
    fire(q('guide-leave'), 'click');
    fire(q('guide-leave'), 'click');
    expect(p.onSkip).toHaveBeenCalledTimes(1);
  });

  it('ONB-R19 wait() takes Skip and an open sheet away', () => {
    const p = make();
    p.lit();
    openSheet();
    p.layer.wait('.nothing');
    expect(document.querySelector('[data-qa="guide-sheet"]')).toBeNull();
    expect(q('guide-stage').hidden).toBe(true);
  });
});
