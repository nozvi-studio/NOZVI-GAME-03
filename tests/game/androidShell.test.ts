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
  it('SPLASH-R3 a phone in dark mode does not turn the light start screen dark', () => {
    const styles = readFileSync('android/app/src/main/res/values/styles.xml', 'utf8');
    expect(styles.match(/<item name="android:forceDarkAllowed"[^>]*>false<\/item>/g)).toHaveLength(2);
    expect(styles).toContain('<item name="android:windowBackground">@color/splash_background</item>');
  });
  it('ENV-R3 the version comes from .env, not from build.gradle', () => {
    const gradle = readFileSync('android/app/build.gradle', 'utf8');
    expect(gradle).toContain("appEnv('VITE_APP_VERSION')");
    expect(gradle).toContain("appEnv('VITE_APP_VERSION_CODE')");
  });
});
