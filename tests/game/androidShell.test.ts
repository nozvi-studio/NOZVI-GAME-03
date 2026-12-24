import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import capacitorConfig from '../../capacitor.config';

const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
const activity = readFileSync('android/app/src/main/java/com/nozvi/mangosnake/MainActivity.java', 'utf8');

describe('FULL-R1..R2 Android shell', () => {
  it('FULL-R1 the app is a game locked to portrait', () => {
    expect(manifest).toContain('android:screenOrientation="portrait"');
    expect(manifest).toContain('android:appCategory="game"');
  });
  it('FULL-R2 the system bars start hidden', () => {
    expect(capacitorConfig.plugins?.SystemBars).toMatchObject({ hidden: true, initialViewportFitValueHint: 'cover' });
  });
  it('FULL-R2 the bars hide again when the app gets the focus back', () => {
    expect(activity).toContain('onWindowFocusChanged');
    expect(activity).toContain('BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE');
  });
});
