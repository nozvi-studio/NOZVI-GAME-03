// MM-R54 / DBG-R10 the marble machine's odds: a slider per pocket, what an egg holds, the next shot, and a trial of 1000 rolls.
import { rngFrom, seedRng } from '../core';
import { fmtPercent } from '../game/flow/marbleView';
import { el } from '../game/dom/screens/screenParts';
import type { MarbleMachineConfig } from '../meta';
import { DEBUG_ROLLS } from './config';
import { simulateOdds, type OddsReport } from './odds';
import { button, choice, note, row, section, type Choice } from './panelKit';
import type { SaveAccess, SaveEdit } from './save';
import type { EggWish, ShotDial, ShotForce } from './shots';

export interface OddsDeps extends SaveAccess {
  dial: ShotDial;
  newSeed(): number;
  edit(change: SaveEdit): void;
  /** The bubble shows that the odds are not the real ones. */
  onChange(): void;
}

const PERCENT = 100;
const EGGS: readonly [EggWish, string][] = [
  ['normal', 'By the odds'], ['common', 'Green'], ['rare', 'Purple'], ['epic', 'Gold'], ['unlock', 'Completes a skin'], ['wild', '"?" shards'],
  ['coins', 'Coins'],
];

/** Weights that give the egg pocket `share` percent and leave the others in their real proportion. */
export function eggWeights(cfg: MarbleMachineConfig, share: number): number[] {
  const rest = cfg.slots.reduce((n, s) => n + (s.kind === 'mystery' ? 0 : s.weight), 0);
  return cfg.slots.map(s => (s.kind === 'mystery' ? rest * share : s.weight * (PERCENT - share)) / PERCENT).map(Math.round);
}

const sameForce = (a: ShotForce | null, b: ShotForce): boolean => JSON.stringify(a) === JSON.stringify(b);

function reportRows(r: OddsReport): HTMLElement[] {
  const pockets = r.perSlot.map(p =>
    note(`Pocket ${p.slot + 1}: expected ${fmtPercent(p.expected)}, got ${fmtPercent(p.observed)}`, `odds-row-${p.slot}`));
  const { skin, shards, wild, coins } = r.prizes, { common, rare, epic } = r.colours;
  return [...pockets, note(`Eggs: ${skin} skins, ${shards} packs, ${wild} "?", ${coins} coins`
    + ` (green ${common}, purple ${rare}, gold ${epic}); pity ${r.pityFired}`, 'odds-eggs')];
}

export function oddsSection(d: OddsDeps): HTMLElement {
  const cfg = d.balance.marbleMachine, { dial } = d;
  const choices: Choice[] = [];
  const sliders: { input: HTMLInputElement; value: HTMLElement }[] = [];
  const state = note('', 'odds-state');
  const paint = (): void => {
    const now = dial.config(cfg);
    sliders.forEach(({ input, value }, i) => {
      const weight = now.slots[i]!.weight;
      input.value = String(weight);
      value.textContent = fmtPercent(PERCENT * weight / now.weightTotal);
    });
    for (const c of choices) c.paint();
    state.textContent = dial.changed ? 'CHANGED for every shot, until "Real odds" or a reload' : 'Real odds';
    d.onChange();
  };
  const pick = (qa: string, label: string, isOn: () => boolean, set: () => void): HTMLElement => {
    const c = choice(qa, label, isOn, () => { set(); paint(); });
    choices.push(c);
    return c.el;
  };
  const preset = (share: number): (() => void) => () => { dial.weights = eggWeights(cfg, share); };
  const slider = (i: number): HTMLElement => {
    const slot = cfg.slots[i]!, name = slot.kind === 'mystery' ? 'egg' : `${slot.amount} coins`;
    const line = el('label', 'dbg-slider');
    const text = el('span'), value = el('b');
    text.textContent = `${i + 1}. ${name}`;
    const input = el('input', undefined, {
      type: 'range', min: '0', max: String(cfg.weightTotal), step: '5', 'data-qa': `debug-weight-${i}`,
    });
    input.addEventListener('input', () => {
      const weights = dial.config(cfg).slots.map(s => s.weight);
      weights[i] = Number(input.value);
      dial.weights = weights;
      paint();
    });
    sliders.push({ input, value });
    line.append(text, input, value);
    return line;
  };
  const force = (qa: string, label: string, f: ShotForce): HTMLElement =>
    pick(`force-${qa}`, label, () => sameForce(dial.force, f), () => { dial.force = sameForce(dial.force, f) ? null : f; });

  const report = el('div', undefined, { 'data-qa': 'debug-report', role: 'status' });
  const roll = button('roll', `Try ${DEBUG_ROLLS} rolls (nothing is saved)`, () => {
    const session = d.session();
    if (!session) return;
    const rng = rngFrom(seedRng(d.newSeed()));
    report.replaceChildren(...reportRows(simulateOdds(session.economy.view(), dial.config(cfg), d.balance.economy, d.balance.skins,
      DEBUG_ROLLS, rng, dial.roll)));
  });
  const out = section('Marble machine odds', state,
    row(pick('odds-real', 'Real odds', () => !dial.changed, () => { dial.weights = null; dial.egg = 'normal'; }),
      button('odds-none', 'No eggs', () => { preset(0)(); paint(); }),
      button('odds-half', '50% eggs', () => { preset(50)(); paint(); }),
      button('odds-all', 'Only eggs', () => { preset(PERCENT)(); paint(); })),
    ...cfg.slots.map((_, i) => slider(i)),
    note('An egg holds'),
    row(...EGGS.map(([mode, label]) => pick(`egg-${mode}`, label, () => dial.egg === mode, () => { dial.egg = mode; }))),
    note('Next marble only'),
    row(...cfg.slots.map((s, i) => force(`slot-${i}`, s.kind === 'mystery' ? `${i + 1} egg` : `${i + 1}`, { kind: 'slot', slot: i })),
      ...EGGS.slice(1).map(([egg, label]) => force(`egg-${egg}`, label, { kind: 'egg', egg }))),
    row(roll, button('clear-pity', 'Clear pity', () => d.edit(data => ({ ...data, pity: 0 })))),
    report);
  paint();
  return out;
}
