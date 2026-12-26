import type { CapacitorConfig } from '@capacitor/cli';

// APK wrapper (owner 2026-12-22). `npm run android:sync` builds the web game and copies it into android/.
const config: CapacitorConfig = {
  appId: 'com.nozvi.mangosnake',
  appName: 'Mango & Snake',
  webDir: 'dist',
  backgroundColor: '#EEE0E0', // SPLASH-R3 the colour of the studio picture until the page is painted
  // FULL-R2 full screen from the first frame; MainActivity hides the bars again when the app gets the focus back.
  plugins: { SystemBars: { hidden: true, style: 'DARK', initialViewportFitValueHint: 'cover' } },
};

export default config;
