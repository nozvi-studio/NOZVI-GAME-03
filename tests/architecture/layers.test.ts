// @vitest-environment node
// CA-03 / CA-05 imports only point down: game -> session -> meta and core (which do not know each other), and never in a circle. Engine and browser API in the pure layers: tests/boundary.test.ts.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { describe, expect, it } from 'vitest';

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
const slash = (p: string): string => normalize(p).replace(/\\/g, '/');
const noComments = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
const FROM = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"](\.[^'"]+)['"]/g;

function resolve(from: string, spec: string): string | null {
  const base = slash(join(dirname(from), spec));
  return [base, `${base}.ts`, `${base}/index.ts`].find(p => existsSync(p) && statSync(p).isFile()) ?? null;
}
export interface Edge { from: string; to: string; typeOnly: boolean }
const missing: string[] = []; // relative imports that lead nowhere would silently escape the rules
function edgesOf(file: string, code: string): Edge[] {
  return [...code.matchAll(FROM)].flatMap(m => {
    const to = resolve(file, m[1]!);
    const start = Math.max(code.lastIndexOf(';', m.index), code.lastIndexOf('\n\n', m.index)) + 1;
    if (!to && !m[1]!.includes('?')) missing.push(`${file} -> ${m[1]}`);
    return to ? [{ from: file, to, typeOnly: /^\s*(import|export)\s+type\b/.test(code.slice(start, m.index)) }] : [];
  });
}
const files = walk('src').filter(f => f.endsWith('.ts') && !f.includes('/vendor/'));
const edges = files.flatMap(f => edgesOf(f, noComments(readFileSync(f, 'utf8'))));

/** What each layer may import, besides itself. */
const ALLOWED: Record<string, readonly string[]> = {
  core: [], meta: [], session: ['core', 'meta'], types: [],
  debug: ['core', 'meta', 'session', 'game'], game: ['core', 'meta', 'session', 'debug'],
};
const layer = (f: string): string => f.split('/')[1]!;
/** src/boot.ts starts the app: it stands above the layers. */
const layered = edges.filter(e => e.from !== 'src/boot.ts' && !e.to.startsWith('config/')); // any layer may read config (CA-04); tests and tools are out of bounds

/** Scenes put everything together, so nothing under src/game may import them, apart from the app start. */
const SCENE_IMPORTERS = ['src/game/main.ts'];

/** Groups of files that import each other at run time (type-only imports do not count). */
function cycles(list: readonly Edge[]): string[][] {
  const next = new Map<string, string[]>();
  for (const e of list) if (!e.typeOnly) next.set(e.from, [...next.get(e.from) ?? [], e.to]);
  const index = new Map<string, number>(), low = new Map<string, number>(), stack: string[] = [], out: string[][] = [];
  const visit = (v: string): void => {
    index.set(v, index.size); low.set(v, index.get(v)!); stack.push(v);
    for (const w of next.get(v) ?? []) {
      if (!index.has(w)) { visit(w); low.set(v, Math.min(low.get(v)!, low.get(w)!)); }
      else if (stack.includes(w)) low.set(v, Math.min(low.get(v)!, index.get(w)!));
    }
    if (low.get(v) !== index.get(v)) return;
    const group = stack.splice(stack.indexOf(v));
    if (group.length > 1) out.push(group.sort());
  };
  for (const v of next.keys()) if (!index.has(v)) visit(v);
  return out.sort((a, b) => a[0]!.localeCompare(b[0]!));
}

describe('CA-03 layers', () => {
  it('CA-03 the scan sees the project', () => {
    expect(edges.length).toBeGreaterThan(500);
    expect(missing).toEqual([]);
    expect(edgesOf('src/core/sim.ts', "import { a } from './rng';\nimport type { B } from './types';")).toEqual([
      { from: 'src/core/sim.ts', to: 'src/core/rng.ts', typeOnly: false }, { from: 'src/core/sim.ts', to: 'src/core/types.ts', typeOnly: true }]);
  });
  it('CA-03 a layer imports only the layers below it', () => {
    expect(layered.filter(e => layer(e.to) !== layer(e.from) && !ALLOWED[layer(e.from)]?.includes(layer(e.to))).map(e => `${e.from} -> ${e.to}`)).toEqual([]);
  });
  it('CA-03 only the app start imports a scene', () => {
    const found = edges.filter(e => e.to.startsWith('src/game/scenes/') && !e.from.startsWith('src/game/scenes/') && !SCENE_IMPORTERS.includes(e.from));
    expect(found.map(e => `${e.from} -> ${e.to}`).sort()).toEqual([]);
  });
  it('CA-05 no import cycles', () => {
    expect(cycles(edges)).toEqual([]);
  });
});
