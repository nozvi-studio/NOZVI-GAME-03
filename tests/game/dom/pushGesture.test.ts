// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { attachPushGesture } from '../../../src/game/dom/screens/pushGesture';
import { FakeClock } from './fakeClock';

const HOLD = 400;
function setup() {
  const button = document.createElement('button');
  document.body.appendChild(button);
  const clock = new FakeClock();
  const onTap = vi.fn(), onHold = vi.fn(), onRelease = vi.fn();
  const g = attachPushGesture(button, { clock, holdMs: HOLD, onTap, onHold, onRelease });
  const ptr = (type: string, id = 1, extra: PointerEventInit = {}) =>
    button.dispatchEvent(new PointerEvent(type, { pointerId: id, isPrimary: true, bubbles: true, cancelable: true, ...extra }));
  return { button, clock, onTap, onHold, onRelease, g, ptr };
}

describe('MM-R44 PUSH gesture', () => {
  it('MM-R44 a quick press fires one tap on pointerup and no hold', () => {
    const { ptr, clock, onTap, onHold } = setup();
    ptr('pointerdown'); clock.advance(HOLD - 1); ptr('pointerup');
    expect(onTap).toHaveBeenCalledTimes(1); expect(onHold).not.toHaveBeenCalled();
  });
  it('MM-R44 staying down past holdMs fires onHold once and no tap on release', () => {
    const { ptr, clock, onTap, onHold, onRelease, g } = setup();
    ptr('pointerdown'); clock.advance(HOLD);
    expect(onHold).toHaveBeenCalledTimes(1); expect(g.held).toBe(true);
    ptr('pointerup');
    expect(onTap).not.toHaveBeenCalled(); expect(onRelease).toHaveBeenCalledTimes(1); expect(g.held).toBe(false);
  });
  it('MM-R44 the click after a pointer gesture does not fire again; a keyboard click (detail 0) fires once', () => {
    const { ptr, button, onTap } = setup();
    ptr('pointerdown'); ptr('pointerup');
    button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(onTap).toHaveBeenCalledTimes(1);
    button.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    expect(onTap).toHaveBeenCalledTimes(2);
  });
  it('MM-R44 a lone click with detail 1 and no pointer events (assistive path) fires one tap', () => {
    const { button, onTap } = setup();
    button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(onTap).toHaveBeenCalledTimes(1);
  });
  it('MM-R44 a pointer hold and a cancelled gesture each swallow only their own following click', () => {
    const { ptr, button, clock, onTap } = setup();
    ptr('pointerdown'); clock.advance(HOLD); ptr('pointerup');
    button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(onTap).not.toHaveBeenCalled();
    button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true })); // the flag was consumed
    expect(onTap).toHaveBeenCalledTimes(1);
    ptr('pointerdown'); ptr('pointercancel');
    button.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    expect(onTap).toHaveBeenCalledTimes(1);
  });
  it('MM-R44 a keydown clears the pointer flag so the keyboard click still fires', () => {
    const { ptr, button, onTap } = setup();
    ptr('pointerdown'); ptr('pointerup'); // tap 1, click pending
    button.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
    button.dispatchEvent(new MouseEvent('click', { detail: 0, bubbles: true }));
    expect(onTap).toHaveBeenCalledTimes(2);
  });
  it('MM-R44 pointercancel and lostpointercapture stop without a tap', () => {
    for (const ev of ['pointercancel', 'lostpointercapture']) {
      const { ptr, clock, onTap, onHold, onRelease } = setup();
      ptr('pointerdown'); ptr(ev); clock.advance(HOLD * 2);
      expect(onTap).not.toHaveBeenCalled(); expect(onHold).not.toHaveBeenCalled(); expect(onRelease).toHaveBeenCalledTimes(1);
    }
  });
  it('MM-R44 a second pointer is ignored while one is tracked', () => {
    const { ptr, onTap } = setup();
    ptr('pointerdown', 1); ptr('pointerdown', 2); ptr('pointerup', 2); ptr('pointerup', 1);
    expect(onTap).toHaveBeenCalledTimes(1);
  });
  it('MM-R44 cancel() ends a hold and dispose() removes the listeners and the timer', () => {
    const { ptr, clock, onHold, onRelease, g } = setup();
    ptr('pointerdown'); clock.advance(HOLD); g.cancel();
    expect(g.held).toBe(false); expect(onRelease).toHaveBeenCalledTimes(1);
    ptr('pointerdown'); g.dispose(); clock.advance(HOLD);
    expect(onHold).toHaveBeenCalledTimes(1); expect(clock.pending()).toBe(0);
  });
  it('MM-R44 pointermove or pointerup outside the button bounds ends without a tap', () => {
    for (const ev of ['pointermove', 'pointerup']) {
      const { button, ptr, clock, onTap, onHold, onRelease } = setup();
      button.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON: () => ({}) });
      ptr('pointerdown', 1, { clientX: 50, clientY: 50 });
      ptr(ev, 1, { clientX: 500, clientY: 500 });
      clock.advance(HOLD * 2);
      expect(onTap, ev).not.toHaveBeenCalled(); expect(onHold, ev).not.toHaveBeenCalled(); expect(onRelease, ev).toHaveBeenCalledTimes(1);
    }
  });
  it('MM-R44 pointerup inside real bounds still taps', () => {
    const { button, ptr, onTap } = setup();
    button.getBoundingClientRect = () => ({ left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100, x: 0, y: 0, toJSON: () => ({}) });
    ptr('pointerdown', 1, { clientX: 50, clientY: 50 }); ptr('pointerup', 1, { clientX: 60, clientY: 60 });
    expect(onTap).toHaveBeenCalledTimes(1);
  });
  it('MM-R44 contextmenu on PUSH is suppressed', () => {
    const { button } = setup();
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    button.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
  });
});
