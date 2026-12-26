// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import balance from '../../config/balance.json';

const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
// read from disk: a `?raw` import of a stylesheet is empty under Vitest
const files = walk('src').filter(f => /\.(ts|mjs|css)$/.test(f)).map(f => [f, readFileSync(f, 'utf8')] as const);

/** Every static, side-effect or dynamic import specifier of a file, resolved to a src/ path. */
function imports(path: string, code: string): string[] {
  const specs = [...code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"](\.[^'"]*)['"]/g)].map(m => m[1]!);
  return specs.map(spec => {
    const parts = path.split('/').slice(0, -1);
    for (const p of spec.split('/')) {
      if (p === '..') parts.pop();
      else if (p !== '.') parts.push(p);
    }
    return parts.join('/');
  });
}
const toDebug = (target: string) => target === 'src/debug' || target.startsWith('src/debug/');
const real = files.filter(([p]) => !toDebug(p) && !p.includes('/vendor/'));

/** Names of the stored run log: saves and logs written before and by the debug build must keep loading. */
const STORED: Readonly<Record<string, RegExp>> = {
  'src/meta/runLog.ts': /'debug_skip'|\bdebug\?: boolean|\b[vr]\.debug\b/g,
  'src/session/session.ts': /'debug_skip'|\bdebug: true\b/g,
};
const noComments = (code: string): string => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{}])\/\/.*$/gm, '$1');
/** Lines of real code that speak of the debug build. */
function leaks(path: string, code: string): string[] {
  const own = noComments(code).replace(STORED[path] ?? /(?!)/g, '');
  return own.split('\n').filter(l => /debug|dbg|__game|__audio|__summarize|artPreview|motion=off/i.test(l)).map(l => `${path}: ${l.trim()}`);
}

describe('DBG-R1 DBG-R2 debug isolation', () => {
  it('DBG-R1 the scanners see imports and names, not comments', () => {
    expect(imports('src/game/a.ts', "import x from '../debug';\nawait import('../debug/index');\nimport '../debug/a.css';").every(toDebug)).toBe(true);
    expect(toDebug(imports('src/game/a.ts', "import { bg } from './bg/x';")[0]!)).toBe(false);
    expect(leaks('src/game/a.ts', '// debug in prose\nconst locked = !i.debug; // debug\n')).toEqual(['src/game/a.ts: const locked = !i.debug;']);
    expect(leaks('src/session/session.ts', "record({ type: 'debug_skip' }); if (debug) x();")).toHaveLength(1);
  });
  it('DBG-R1 only main.ts imports src/debug from outside it', () => {
    expect(files.length).toBeGreaterThan(50);
    const offenders = files.filter(([p, code]) => !toDebug(p) && imports(p, code).some(toDebug)).map(([p]) => p);
    expect(offenders).toEqual(['src/game/main.ts']);
  });
  it('DBG-R2 main.ts imports the debug build once, behind the dev server or the test build and the switch', () => {
    const main = files.find(([p]) => p === 'src/game/main.ts')![1].replace(/\r\n/g, '\n');
    expect(imports('src/game/main.ts', main).filter(toDebug)).toEqual(['src/debug/index']);
    expect(main.match(/\.\.\/debug\b/g)).toHaveLength(1);
    expect(main).toMatch(/const debugModule = \(import\.meta\.env\.DEV \|\| TEST_BUILD\)\n\s*&& \([\s\S]*?get\('debug'\) === '1'[\s\S]*?\)\n\s*\? await import\('\.\.\/debug\/index'\) : null;/);
    expect(main).toContain("const TEST_BUILD = import.meta.env.VITE_DEBUG === '1';");
  });
  it('DBG-R3 DBG-R6 no real code outside main.ts names debug, its globals or its queries', () => {
    expect(real.filter(([p]) => p !== 'src/game/main.ts').flatMap(([p, code]) => leaks(p, code))).toEqual([]);
    expect(real.some(([p]) => p.endsWith('.css'))).toBe(true);
    const main = files.find(([p]) => p === 'src/game/main.ts')![1];
    expect(noComments(main)).not.toMatch(/__game|__audio|__summarize|artPreview|motion=off/);
  });
  it('DBG-R4 the balance catalogue holds no debug data', () => {
    expect(JSON.stringify(balance)).not.toMatch(/debug/i);
  });
});
