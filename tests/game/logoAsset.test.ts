import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOADING_LOGO, bundles } from '../../src/game/assets/bundles';

const ROOT = join(__dirname, '..', '..');
const WEBP = join(ROOT, 'public/ui/logo/logo.webp');

function webpInfo(buf: Buffer): { w: number; h: number; alpha: boolean } {
  expect(buf.toString('ascii', 0, 4)).toBe('RIFF');
  expect(buf.toString('ascii', 8, 12)).toBe('WEBP');
  const kind = buf.toString('ascii', 12, 16);
  if (kind === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3), alpha: (buf[20] & 0x10) !== 0 };
  if (kind === 'VP8L') { const b = buf.readUInt32LE(21); return { w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff), alpha: ((b >> 28) & 1) === 1 }; }
  return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff, alpha: false };
}

function walk(dir: string, out: string[]): string[] {
  for (const n of readdirSync(dir)) {
    if (['node_modules', 'dist', '.git', '.gitnexus', '.superpowers'].includes(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

describe('LOGO-R1 derived logo webp', () => {
  it('LOGO-R1 exists, 720 px wide, 2:1 within 1 px, has alpha', () => {
    expect(existsSync(WEBP)).toBe(true);
    const { w, h, alpha } = webpInfo(readFileSync(WEBP));
    expect(w).toBe(720);
    expect(Math.abs(h * 2 - w)).toBeLessThanOrEqual(2);
    expect(alpha).toBe(true);
  });
});

describe('LOGO-R2 Boot loads the new logo', () => {
  it('LOGO-R2 the loading bundle brings ui/logo/logo.webp and nothing references loading/logo.png', () => {
    expect(bundles('snake').loading).toContainEqual(expect.objectContaining({ kind: 'image', key: LOADING_LOGO, url: 'ui/logo/logo.webp' }));
    expect(existsSync(join(ROOT, 'public/loading/logo.png'))).toBe(false);
    const needles = [['loading', 'logo.png'].join('/'), ['export', 'loading', 'logo'].join('-')];
    const hits = [...walk(join(ROOT, 'src'), []), ...walk(join(ROOT, 'tests'), []), ...walk(join(ROOT, 'tools'), []), join(ROOT, 'index.html')]
      .filter(f => !f.endsWith('logoAsset.test.ts') && /\.(ts|css|html|mjs|py)$/.test(f) && needles.some(n => readFileSync(f, 'utf8').includes(n)));
    expect(hits).toEqual([]);
  });
});

describe('LOGO-R3 Home logo slot', () => {
  it('LOGO-R3 the slot CSS is a fixed 2:1 box and the image fills it', () => {
    const css = readFileSync(join(ROOT, 'src/game/dom/styles/mystic.css'), 'utf8');
    expect(css).toMatch(/\.d4-home-logo-slot \{[^}]*aspect-ratio: 2 \/ 1;/);
    expect(css).toMatch(/\.d4-home-logo \{[^}]*object-fit: contain;/);
  });
});
