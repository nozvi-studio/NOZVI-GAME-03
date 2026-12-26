import { defineConfig } from 'vitest/config';

/** Fixed values, so the tests neither need nor follow the .env of this machine (ENV-R4). */
const env = {
  VITE_APP_VERSION: '1.2.3', VITE_APP_VERSION_CODE: '7', VITE_SPLASH_MS: '1500', VITE_SUPPORT_EMAIL: 'help@example.com',
  VITE_PRIVACY_URL: 'https://example.com/privacy/', VITE_TERMS_URL: 'https://example.com/terms/',
};

export default defineConfig({
  test: { environment: 'node', env, include: ['tests/**/*.test.ts', 'tools/**/*.test.ts'] },
});
