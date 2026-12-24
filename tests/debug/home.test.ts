// @vitest-environment happy-dom
// DBG-R9 the debug build on Home: the log export pill, the query start level, and runs from Loadout.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachHomeTools } from '../../src/debug/home';
import { runPlanner } from '../../src/debug/runPlan';
import { installSummarize } from '../../src/debug/summarize';
import { createUiBridge } from '../../src/game/dom/bridge';
import { homeScreen } from '../../src/game/dom/screens/homeScreen';
import type { LoopHooks, PhaserPort, RunPlanner } from '../../src/game/dom/uiBridge';
import { createUiHost } from '../../src/game/dom/uiHost';
import { setLocale } from '../../src/game/i18n';
import { t } from '../../src/game/text';
import { memoryStore } from '../../src/meta';
import { createSession } from '../../src/session';
import { FakeClock } from '../game/dom/fakeClock';
import { loadBalance } from '../support/balance';

const cleanups: (() => void)[] = [];
afterEach(() => { for (const c of cleanups.splice(0)) c(); document.body.replaceChildren(); setLocale('en'); });

function setup(opts: { tools?: boolean; planRun?: RunPlanner; exportLog?: (json: string) => Promise<void> } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, now: () => 0 });
  const hooks = { sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() } as unknown as LoopHooks;
  const host = createUiHost(root, hooks);
  const startScene = vi.fn();
  const port: PhaserPort = { prepareRun: d => d(), startScene };
  const clock = new FakeClock();
  const bridge = createUiBridge({ host, session, balance, synth: { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() }, t, port,
    screens: { home: homeScreen, loadout: () => {}, characters: () => {} }, planRun: opts.planRun, clock });
  if (opts.tools !== false) cleanups.push(attachHomeTools({ root, bridge: () => bridge, exportLog: opts.exportLog }));
  cleanups.push(() => host.dispose());
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const started = (): unknown => { clock.advance(1000); return startScene.mock.calls.at(-1); };
  return { bridge, session, q, started };
}

describe('MEC-003-R21 log export', () => {
  it('DBG-R9 the pill sits in the Home top bar, hands the run log over and says so; it comes back after a re-render', async () => {
    const exportLog = vi.fn(async (_json: string) => {});
    const m = setup({ exportLog });
    m.bridge.open('home');
    const button = m.q('home-export')!;
    expect(button.parentElement!.classList.contains('d4-home-top')).toBe(true);
    expect(button.textContent).toBe('Export log');
    button.click();
    await Promise.resolve();
    expect(exportLog).toHaveBeenCalledWith(m.session.exportLog());
    expect(m.q('home-export-done')!.textContent).toBe('Log copied');
    m.bridge.refresh?.();
    expect(document.querySelectorAll('[data-qa="home-export"]')).toHaveLength(1);
  });
  it('DBG-R9 a refused clipboard leaves the log in a text box', async () => {
    const m = setup({ exportLog: () => Promise.reject(new Error('denied')) });
    m.bridge.open('home');
    m.q('home-export')!.click();
    await Promise.resolve(); await Promise.resolve();
    expect(document.querySelector('textarea')!.value).toBe(m.session.exportLog());
  });
  it('I18N-R1 the pill follows the language; without the tools Home has none', () => {
    setLocale('de');
    const m = setup();
    m.bridge.open('home');
    expect(m.q('home-export')!.textContent).toBe('Log exportieren');
    const plain = setup({ tools: false });
    plain.bridge.open('home');
    expect(plain.q('home-export')).toBeNull();
  });
  it('DBG-R8 __summarize reads an exported log', () => {
    const win: { __summarize?: (json: string) => unknown } = {};
    installSummarize(loadBalance(), win);
    expect(win.__summarize!('{"entries":[],"nextRunId":1}')).toMatchObject({ runs: 0, deathReport: { deaths: 0 } });
  });
});

describe('MEC-003-R21 where a debug run starts', () => {
  it('MEC-003-R21 the query level starts an unranked run from Home only', () => {
    const m = setup({ planRun: runPlanner('?debug=1&level=12', 30) });
    m.bridge.open('home');
    m.bridge.startRun();
    expect(m.started()).toEqual(['Game', { level: 12, source: 'home', unranked: true }]);
  });
  it('MEC-003-R21 without a level Home starts normally; a run from Loadout is unranked', () => {
    const m = setup({ planRun: runPlanner('?debug=1', 30) });
    m.bridge.open('home');
    m.bridge.startRun(1);
    expect(m.started()).toEqual(['Game', { level: 1, source: 'home', unranked: false }]);
    const l = setup({ planRun: runPlanner('?debug=1&level=12', 30) });
    l.bridge.open('loadout');
    l.bridge.startRun(3);
    expect(l.started()).toEqual(['Game', { level: 3, source: 'home', unranked: true }]);
  });
});
