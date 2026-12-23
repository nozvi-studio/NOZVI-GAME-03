import type { CapacitorConfig } from '@capacitor/cli';

// APK wrapper (owner 2026-12-22). `npm run android:sync` builds the web game and copies it into android/.
const config: CapacitorConfig = {
  appId: 'com.nozvi.mangosnake',
  appName: 'Mango & Snake',
  webDir: 'dist',
};

export default config;
