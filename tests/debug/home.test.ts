// @vitest-environment happy-dom
// DBG-R9 the debug build on Home: the log export, the start level, and runs from Loadout.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logSection } from '../../src/debug/logSection';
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

function setup(opts: { planRun?: RunPlanner } = {}) {
  const root = document.createElement('div');
  document.body.appendChild(root);
  const balance = loadBalance();
  const session = createSession({ balance, store: memoryStore(), newSeed: () => 1, today: () => 20_000, now: () => 0 });
  const hooks = { sleep: vi.fn(), wake: vi.fn(), inputEnabled: vi.fn(), keyboardCapture: vi.fn(), canvasVisible: vi.fn() } as unknown as LoopHooks;
  const host = createUiHost(root, hooks);
  const startScene = vi.fn();
  const port: PhaserPort = { prepareRun: d => d(), startScene };
  const clock = new FakeClock();
  const bridge = createUiBridge({ host, session, balance, synth: { unlock: vi.fn(), setOn: vi.fn(), play: vi.fn(), buzz: vi.fn() }, t, port,
    screens: { home: homeScreen, loadout: () => {}, characters: () => {} }, planRun: opts.planRun, clock });
  cleanups.push(() => host.dispose());
  const q = (qa: string) => root.querySelector<HTMLElement>(`[data-qa="${qa}"]`);
  const started = (): unknown => { clock.advance(1000); return startScene.mock.calls.at(-1); };
  return { bridge, session, q, started };
}

describe('MEC-003-R21 log export', () => {
  const log = (read: () => string | undefined, exportLog?: (json: string) => Promise<void>) => {
    const node = document.body.appendChild(logSection(read, exportLog));
    return { node, button: node.querySelector<HTMLElement>('[data-qa="debug-export"]')! };
  };
  const settle = async (): Promise<void> => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); };
  it('MEC-003-R21 hands the run log over and says so', async () => {
    const exportLog = vi.fn(async (_json: string) => {});
    const { node, button } = log(() => '{"entries":[]}', exportLog);
    expect(button.textContent).toBe('Export log');
    button.click();
    await settle();
    expect(exportLog).toHaveBeenCalledWith('{"entries":[]}');
    expect(node.querySelector('[data-qa="debug-export-done"]')!.textContent).toBe('Log copied');
  });
  it('DBG-R9 a refused clipboard leaves the log in a text box', async () => {
    const { node, button } = log(() => 'the log', () => Promise.reject(new Error('denied')));
    button.click();
    await settle();
    expect(node.querySelector('textarea')!.value).toBe('the log');
  });
  it('I18N-R1 the button follows the language; Home has none of its own', () => {
    setLocale('de');
    expect(log(() => undefined).button.textContent).toBe('Log exportieren');
    const m = setup();
    m.bridge.open('home');
    expect(document.querySelector('[data-qa="ui-home"] [data-qa*="export"]')).toBeNull();
  });
  it('DBG-R8 __summarize reads an exported log', () => {
    const win: { __summarize?: (json: string) => unknown } = {};
    installSummarize(loadBalance(), win);
    expect(win.__summarize!('{"entries":[],"nextRunId":1}')).toMatchObject({ runs: 0, deathReport: { deaths: 0 } });
  });
});

describe('MEC-003-R21 where a debug run starts', () => {
  it('MEC-003-R21 the start level starts an unranked run from Home only', () => {
    const m = setup({ planRun: runPlanner({ startLevel: 12 }) });
    m.bridge.open('home');
    m.bridge.startRun();
    expect(m.started()).toEqual(['Game', { level: 12, source: 'home', unranked: true }]);
  });
  it('MEC-003-R21 without a level Home starts normally; a run from Loadout is unranked', () => {
    const m = setup({ planRun: runPlanner({ startLevel: null }) });
    m.bridge.open('home');
    m.bridge.startRun(1);
    expect(m.started()).toEqual(['Game', { level: 1, source: 'home', unranked: false }]);
    const l = setup({ planRun: runPlanner({ startLevel: 12 }) });
    l.bridge.open('loadout');
    l.bridge.startRun(3);
    expect(l.started()).toEqual(['Game', { level: 3, source: 'home', unranked: true }]);
  });
});
