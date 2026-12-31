// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { INTRO_ART } from '../../../../src/game/assets/introArt';
import { drawIntro, drawMarsh, type IntroPictures } from '../../../../src/game/dom/onboarding/introDraw';
import { INTRO_S } from '../../../../src/game/dom/onboarding/introTime';

const PICTURES = Object.fromEntries(Object.keys(INTRO_ART).map(k => [k, { name: k }])) as unknown as IntroPictures;
const TRANSFORMS = ['translate', 'rotate', 'scale'];
const FORBIDDEN = ['setTransform', 'resetTransform', 'transform'];

/** Records every call and property write; knows the save stack, so leaks show. */
function record(t: number | null) {
  const log: string[] = [], used = new Set<string>(), stack: Record<string, unknown>[] = [], bad: string[] = [];
  let state: Record<string, unknown> = { globalAlpha: 1 };
  const show = (v: unknown): string => typeof v === 'object' && v ? JSON.stringify(v) : String(v);
  const call = (name: string) => (...args: unknown[]): unknown => {
    log.push(`${name}(${args.map(show).join(',')})`);
    if (name === 'save') stack.push({ ...state });
    if (name === 'restore') { const s = stack.pop(); if (s) state = s; else bad.push('restore without save'); }
    if (TRANSFORMS.includes(name) && !stack.length) bad.push(`${name} outside save`);
    if (FORBIDDEN.includes(name)) bad.push(name);
    if (name === 'drawImage') { const p = args[0] as { name?: string } | undefined; if (p?.name) used.add(p.name); else bad.push('missing picture'); }
    if (args.some(a => typeof a === 'number' && !Number.isFinite(a))) bad.push(`${name}: not a number`);
    return name.startsWith('create') ? { addColorStop: call('addColorStop') } : undefined;
  };
  const g = new Proxy({}, {
    get: (_, p: string) => p in state ? state[p] : call(p),
    set: (_, p: string, v: unknown) => { log.push(`${p}=${show(v)}`); state[p] = v; return true; },
  }) as CanvasRenderingContext2D;
  if (t === null) drawMarsh(g, PICTURES);
  else drawIntro(g, PICTURES, t);
  return { log, used, bad, depth: stack.length, state };
}

const TIMES = Array.from({ length: INTRO_S * 60 + 1 }, (_, i) => i / 60);

describe('ONB-R6 the marsh behind the egg', () => {
  it('ONB-R6 is the background of the last picture without anybody on it', () => {
    const marsh = record(null), last = record(INTRO_S);
    expect([...marsh.used]).toEqual(['bg']);
    expect([marsh.bad, marsh.depth]).toEqual([[], 0]);
    const world = marsh.log.filter(l => l !== 'save()' && l !== 'restore()');
    expect(last.log.join('\n')).toContain(world.join('\n'));
  });
});

describe('ONB-R5 intro drawing', () => {
  it('ONB-R5 leaves the canvas state as it found it and never sets the transform', () => {
    for (const t of TIMES) {
      const r = record(t);
      expect(r.bad, `t = ${t}`).toEqual([]);
      expect(r.depth).toBe(0);
      expect(r.state).toEqual({ globalAlpha: 1 });
    }
  });
  it('ONB-R5 uses every picture of the intro', () => {
    const used = new Set(TIMES.flatMap(t => [...record(t).used]));
    expect([...used].sort()).toEqual(Object.keys(INTRO_ART).sort());
  });
  it('ONB-R5 gives the same picture for the same time, whatever was drawn before', () => {
    for (const t of [0, 1.5, 3.6, 5.36, 6.9, 7.3, INTRO_S]) {
      const first = record(t).log;
      record(4.1);
      expect(record(t).log).toEqual(first);
    }
  });
  it('ONB-R5 clamps the time to the intro', () => {
    expect(record(99).log).toEqual(record(INTRO_S).log);
    expect(record(-2).log).toEqual(record(0).log);
  });
  it('ONB-R5 shows the sign "!" only when the egg sees the mango', () => {
    const sign = (t: number): boolean => record(t).log.some(l => l.startsWith('fillText(!,'));
    expect([sign(1), sign(1.9), sign(2.4)]).toEqual([false, true, false]);
  });
});
