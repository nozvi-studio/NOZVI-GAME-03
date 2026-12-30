// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultSave, memoryStore, save, type SaveDataV2 } from '../../../src/meta';
import { createSession } from '../../../src/session';
import { processEvents } from '../../../src/session/session';
import { resultsScreen } from '../../../src/game/dom/screens/resultsScreen';
import type { UiBridge } from '../../../src/game/dom/uiBridge';
import { marbleAsset } from '../../../src/game/marble/marbleAssets';
import { t } from '../../../src/game/text';
import { loadBalance } from '../../support/balance';
import { FakeClock } from './fakeClock';

const TODAY = 20_000;

function mount(patch: Partial<SaveDataV2>) {
  const balance = loadBalance(), store = memoryStore();
  save(store, { ...defaultSave(), giftDay: TODAY - 1, ...patch });
  const session = createSession({ balance, store, newSeed: () => 1, today: () => TODAY, now: () => 0 });
  session.startRun(1);
  processEvents(session, [{ type: 'died', cause: 'wall', x: 0, y: 0 }]); // no mango eaten
  const synth = { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() }, goHome = vi.fn(), clock = new FakeClock();
  const bridge = { session, balance, synth, t, goHome } as unknown as UiBridge;
  const root = document.createElement('div');
  document.body.appendChild(root);
  const cleanup = resultsScreen(root, { bridge, clock }) || (() => {});
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  return { q, goHome, synth, clock, cleanup };
}

describe('ECO-R30 the daily gift on Results', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('ECO-R30 one line tells the day and the marbles, in words for a screen reader too', () => {
    const { q, cleanup } = mount({ giftStep: 3 });
    const line = q('results-gift')!;
    expect(line.textContent).toContain('Day 4 of 7');
    expect(q('results-gift-marbles')!.textContent).toBe('+1515 marbles');
    expect(q('results-gift-marbles')!.querySelector('b')!.getAttribute('aria-hidden')).toBe('true');
    expect(q('results-gift-coins')).toBeNull();
    expect(q('results-card')!.contains(line)).toBe(true);
    cleanup();
  });
  it('ECO-R30 coins stay in the line: nothing flies', () => {
    const { q, clock, synth, cleanup } = mount({ giftStep: 2 });
    expect(q('results-gift-coins')!.textContent).toContain('+100');
    clock.advance(5000);
    expect(synth.play).not.toHaveBeenCalledWith('marbleFly');
    cleanup();
  });
  it('ECO-R30 on day 7 a button leads to the egg on Home', () => {
    const { q, goHome, synth, cleanup } = mount({ giftStep: 6 });
    const button = q('results-gift-egg')!;
    expect(button.tagName).toBe('BUTTON');
    expect(button.textContent).toContain('Your egg is waiting');
    expect(button.querySelector('img')!.getAttribute('src')).toBe(marbleAsset('eggCommonWhole'));
    button.click();
    expect(goHome).toHaveBeenCalledExactlyOnceWith('gift');
    expect(synth.play).toHaveBeenCalledWith('uiTap');
    cleanup();
  });
  it('ECO-R14, R18 no line for a later run of the day or with the switch off', () => {
    for (const patch of [{ giftDay: TODAY }, { settings: { ...defaultSave().settings, dailyGift: false } }]) {
      const { q, cleanup } = mount(patch);
      expect([q('results-gift'), q('results-gift-egg')]).toEqual([null, null]);
      cleanup();
    }
  });
});
