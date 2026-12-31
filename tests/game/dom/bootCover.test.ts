// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bootUncovered, createBootCover, firstPaintOf } from '../../../src/game/dom/bootCover';

const flush = (): Promise<void> => new Promise(r => setTimeout(r, 0));
function setup() {
  const timers: { fn: () => void; ms: number }[] = [];
  const clock = { setTimeout: (fn: () => void, ms: number) => { timers.push({ fn, ms }); return timers.length; } };
  const cover = createBootCover(clock as never, { fadeMs: 200, maxMs: 1500 });
  const el = (): HTMLElement | null => document.querySelector('.d4-boot-cover');
  return { cover, el, timers, fire: (ms: number) => { for (const t of timers.filter(x => x.ms === ms)) t.fn(); } };
}
afterEach(() => { document.querySelector('.d4-boot-cover')?.remove(); vi.unstubAllGlobals(); });

describe('ASSET-R7 the loading picture covers Home while it is built', () => {
  it('ASSET-R7 lies over the page until Home was really shown, then dissolves and goes', async () => {
    const { cover, el, fire } = setup();
    const done = vi.fn();
    let paint = (): void => undefined;
    cover.show(document.createElement('canvas'));
    cover.release(new Promise<void>(r => { paint = r; }), done);
    await flush();
    expect(el()!.classList.contains('is-out')).toBe(false);
    expect(done).not.toHaveBeenCalled();
    paint(); await flush();
    expect(el()!.classList.contains('is-out')).toBe(true);
    expect(done).toHaveBeenCalledTimes(1);
    fire(200);
    expect(el()).toBeNull();
  });
  it('ASSET-R7 never stays longer than the limit', async () => {
    const { cover, el, fire } = setup();
    cover.show(document.createElement('canvas'));
    cover.release(new Promise(() => undefined), vi.fn());
    fire(1500); await flush();
    expect(el()!.classList.contains('is-out')).toBe(true);
  });
  it('a browser without element timing leaves it to the limit', async () => {
    vi.stubGlobal('PerformanceObserver', class { static supportedEntryTypes: string[] = ['longtask']; });
    const settled = vi.fn();
    void firstPaintOf('home').then(settled);
    await flush();
    expect(settled).not.toHaveBeenCalled();
  });
});

describe('ONB-R5 nothing plays under the loading picture', () => {
  it('ONB-R5 is over at once without a cover, else when the cover starts to dissolve', async () => {
    const early = vi.fn(), late = vi.fn();
    void bootUncovered().then(early);
    await flush();
    expect(early).toHaveBeenCalled();
    const { cover, fire } = setup();
    cover.show(document.createElement('canvas'));
    void bootUncovered().then(late);
    cover.release(new Promise(() => undefined), vi.fn());
    await flush();
    expect(late).not.toHaveBeenCalled();
    fire(1500);
    await flush();
    expect(late).toHaveBeenCalled();
  });
});
