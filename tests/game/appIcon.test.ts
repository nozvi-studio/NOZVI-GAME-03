// @vitest-environment node
// ICON-R1..R3 the app icon made by tools/art/appIcon.py from assets/raw/icons/app/icon-master.png.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const RES = 'android/app/src/main/res';
const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
/** Width and height from the PNG header. */
const size = (file: string): number[] => {
  const b = readFileSync(file);
  expect(b.toString('latin1', 1, 4), file).toBe('PNG');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};

describe('ICON app icon', () => {
  it.each(Object.entries(DENSITIES))('ICON-R1 Android %s has every launcher picture at the right size', (name, k) => {
    expect(size(`${RES}/mipmap-${name}/ic_launcher.png`)).toEqual([48 * k, 48 * k]);
    expect(size(`${RES}/mipmap-${name}/ic_launcher_round.png`)).toEqual([48 * k, 48 * k]);
    expect(size(`${RES}/mipmap-${name}/ic_launcher_foreground.png`)).toEqual([108 * k, 108 * k]);
  });
  it('ICON-R1 the layer behind the picture is the icon teal, not the white default', () => {
    expect(readFileSync(`${RES}/values/ic_launcher_background.xml`, 'utf8')).toContain('"ic_launcher_background">#024D4C<');
  });
  it('ICON-R2 the store picture fits the Google Play rules', () => {
    expect(size('assets/raw/icons/app/play-store-512.png')).toEqual([512, 512]);
    expect(statSync('assets/raw/icons/app/play-store-512.png').size).toBeLessThanOrEqual(1024 * 1024);
  });
  it('ICON-R3 the web page links the same icon', () => {
    expect(readFileSync('index.html', 'utf8')).toContain('<link rel="icon" type="image/webp" href="/icon/icon-192.webp">');
    expect(existsSync('public/icon/icon-192.webp')).toBe(true);
  });
});
