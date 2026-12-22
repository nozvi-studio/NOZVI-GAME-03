import { describe, expect, it } from 'vitest';

const sources = import.meta.glob('../../src/**/*.{ts,mjs}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const files = Object.entries(sources).map(([path, code]) => [path.slice(path.indexOf('src/')), code] as const);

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

describe('DBG-R1 DBG-R2 debug isolation', () => {
  it('DBG-R1 the scanner sees static and dynamic imports', () => {
    expect(imports('src/game/a.ts', "import x from '../debug';\nawait import('../debug/index');\nimport '../debug/a.css';").every(toDebug)).toBe(true);
    expect(toDebug(imports('src/game/a.ts', "import { isDebug } from './flow/debugFlag';")[0]!)).toBe(false);
  });
  it('DBG-R1 only main.ts imports src/debug from outside it', () => {
    expect(files.length).toBeGreaterThan(50);
    const offenders = files.filter(([p, code]) => !toDebug(p) && imports(p, code).some(toDebug)).map(([p]) => p);
    expect(offenders).toEqual(['src/game/main.ts']);
  });
  it('DBG-R2 main.ts references debug once, behind import.meta.env.DEV', () => {
    const main = files.find(([p]) => p === 'src/game/main.ts')![1];
    expect(imports('src/game/main.ts', main).filter(toDebug)).toEqual(['src/debug/index']);
    expect(main.match(/\.\.\/debug\b/g)).toHaveLength(1);
    expect(main).toMatch(/if \(import\.meta\.env\.DEV && isDebug\(window\.location\.search\)\) \{\s*void import\('\.\.\/debug\/index'\)/);
  });
});
