// @vitest-environment node
// ASSET-R14 the app ships WebP; the lossless masters stay in assets/raw/png (same path, .png) and tools/art/shipPng.py makes the copies.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const MASTERS = 'assets/raw/png';
const walk = (dir: string): string[] => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
const masters = walk(MASTERS).filter(f => f.endsWith('.png'));

/** Width and height from the header of a lossy (VP8), lossless (VP8L) or extended (VP8X) WebP. */
function webpSize(d: Buffer): [number, number] {
  const kind = d.toString('ascii', 12, 16);
  if (kind === 'VP8X') return [1 + d.readUIntLE(24, 3), 1 + d.readUIntLE(27, 3)];
  if (kind === 'VP8 ') return [d.readUInt16LE(26) & 0x3fff, d.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') { const b = d.readUInt32LE(21); return [1 + (b & 0x3fff), 1 + ((b >>> 14) & 0x3fff)]; }
  throw new Error(`not a WebP: ${kind}`);
}

describe('ASSET-R14 shipped pictures', () => {
  it('ASSET-R14 no PNG ships in the app', () => {
    expect(walk('public').filter(f => f.endsWith('.png'))).toEqual([]);
  });
  it('ASSET-R14 every master has its WebP copy of the same size', () => {
    expect(masters.length).toBeGreaterThan(0);
    for (const m of masters) {
      const copy = m.replace(MASTERS, 'public').replace(/\.png$/, '.webp'), png = readFileSync(m);
      expect(existsSync(copy), copy).toBe(true);
      expect(webpSize(readFileSync(copy)), copy).toEqual([png.readUInt32BE(16), png.readUInt32BE(20)]);
    }
  });
});
