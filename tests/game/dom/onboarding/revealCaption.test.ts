// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { openEggReveal } from '../../../../src/game/dom/reveal/eggReveal';
import { setup } from './harness';

afterEach(() => { document.body.innerHTML = ''; });

const egg = { rolled: 'common', colour: 'common', prize: { kind: 'skin', skinId: 'snake' } } as const;
function open(caption?: string) {
  const s = setup('done');
  const host = document.createElement('div');
  host.className = 'd4-screen';
  s.root.appendChild(host);
  const onClose = vi.fn();
  openEggReveal({ bridge: s.bridge, host, egg, clock: s.clock, onClose, ...(caption && { caption }) });
  return { ...s, onClose };
}

describe('ONB-R6 the reveal with a caption', () => {
  it('ONB-R6 no Equip button; the line stands under the name and appears with it', () => {
    const s = open('Your first friend!');
    const name = s.q('marble-reveal-name')!, caption = s.q('marble-reveal-caption')!;
    expect(caption.tagName).toBe('P');
    expect(caption.className).toContain('mm-reveal-caption');
    expect(name.nextElementSibling).toBe(caption);
    expect(s.q('marble-reveal-equip')).toBeNull();
    expect(caption.classList.contains('is-pending')).toBe(true);
    for (let ms = 0; ms < 8000 && name.classList.contains('is-pending'); ms += 50) {
      if (s.q('marble-reveal-egg-btn')) s.q('marble-reveal-egg-btn')!.click();
      s.clock.advance(50);
    }
    expect(caption.classList.contains('is-pending')).toBe(false);
    for (let ms = 0; ms < 8000; ms += 50) s.clock.advance(50);
    expect(s.q('marble-reveal-continue')!.classList.contains('is-in')).toBe(true);
    s.q('marble-reveal')!.click();
    s.clock.advance(5000);
    expect(s.onClose).toHaveBeenCalledTimes(1);
  });
  it('ONB-R6 a tap or a hidden tab that jumps to the end shows it too', () => {
    const s = setup('done');
    const host = document.createElement('div');
    s.root.appendChild(host);
    const handle = openEggReveal({ bridge: s.bridge, host, egg, clock: s.clock, caption: 'x', onClose: () => {} });
    s.clock.advance(5000);
    s.q('marble-reveal-egg-btn')!.click();
    handle.snapOpen();
    expect(s.q('marble-reveal-caption')!.classList.contains('is-pending')).toBe(false);
  });
  it('ONB-R6 without a caption nothing is added and Equip is there', () => {
    const s = open();
    expect(s.q('marble-reveal-caption')).toBeNull();
    expect(s.q('marble-reveal-equip')).not.toBeNull();
  });
});
