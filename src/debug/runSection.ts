// MEC-003-R21 / DBG-R10 the run: where it starts, level jumps, the FPS line, and views that need a reload.
import { el } from '../game/dom/screens/screenParts';
import { button, choice, note, row, section } from './panelKit';
import type { DebugSettings } from './settings';
import type { RunTools } from './runTools';

export interface RunDeps {
  settings: DebugSettings;
  maxLevel: number;
  run: RunTools;
  search: string;
  /** Loads the page again with this query. */
  reload(search: string): void;
  close(): void;
}

const LEVEL_STEP = 5;
const SCALES = [null, '1', '1.5', '2'] as const;

function startLevel({ settings, maxLevel }: RunDeps): HTMLElement {
  const text = el('b', 'dbg-value', { 'data-qa': 'debug-start-level' });
  const paint = (): void => { text.textContent = settings.startLevel === null ? 'own' : `L${settings.startLevel}`; };
  const move = (by: number) => (): void => {
    const next = (settings.startLevel ?? 0) + by;
    settings.startLevel = next < 1 ? null : Math.min(maxLevel, next);
    paint();
  };
  paint();
  return row(button('start-down5', `-${LEVEL_STEP}`, move(-LEVEL_STEP)), button('start-down', '-1', move(-1)), text,
    button('start-up', '+1', move(1)), button('start-up5', `+${LEVEL_STEP}`, move(LEVEL_STEP)));
}

/** The query with one key changed; `debug=1` stays, also in the native app, which starts without a query. */
export function withQuery(search: string, key: string, value: string | null): string {
  const query = new URLSearchParams(search);
  query.set('debug', '1');
  if (value === null) query.delete(key);
  else query.set(key, value);
  return `?${query.toString()}`;
}

export function runSection(d: RunDeps): HTMLElement {
  const { run, settings } = d;
  const jump = (qa: string, label: string, key: boolean): HTMLElement => {
    const b = button(qa, label, () => { d.close(); run.skip(key); }); // the run goes on first: a jump counts only while it does
    b.disabled = !run.canSkip(key);
    return b;
  };
  const fps = choice('fps', 'FPS line', () => settings.fps, () => { settings.fps = !settings.fps; fps.paint(); });
  return section('Run', note('The next run from Home starts at'), startLevel(d),
    note('In a run, after the first swipe'), row(jump('next', '+1 level', false), jump('key', 'Next key level', true), fps.el));
}

export function viewSection(d: RunDeps): HTMLElement {
  const query = new URLSearchParams(d.search);
  const toggle = (qa: string, label: string, key: string, value: string): HTMLElement => {
    const on = query.get(key) === value;
    return choice(qa, label, () => on, () => d.reload(withQuery(d.search, key, on ? null : value))).el;
  };
  const res = SCALES.map(s => choice(`res-${s ?? 'auto'}`, s ?? 'Auto', () => query.get('res') === s,
    () => d.reload(withQuery(d.search, 'res', s))).el);
  return section('Views (the game reloads)', note('Sharpness'), row(...res), note('Tests'),
    row(toggle('motion', 'Motion off', 'motion', 'off'),
      toggle('pseudo', 'Pseudo text', 'lang', 'xx'), toggle('art', 'Art preview', 'artPreview', '1')));
}
