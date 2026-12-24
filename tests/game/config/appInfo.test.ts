import { describe, expect, it } from 'vitest';
import { parseAppInfo } from '../../../src/game/config/parseAppInfo';

const env = {
  VITE_APP_VERSION: '1.2.3', VITE_APP_VERSION_CODE: '7', VITE_SPLASH_MS: '1500', VITE_SUPPORT_EMAIL: 'help@example.com',
  VITE_PRIVACY_URL: 'https://example.com/privacy/', VITE_TERMS_URL: 'https://example.com/terms/',
};

describe('ENV-R1 app info from .env', () => {
  it('ENV-R1 reads every value', () => {
    expect(parseAppInfo(env)).toEqual({
      version: '1.2.3', versionCode: 7, splashMs: 1500, supportEmail: 'help@example.com',
      privacyUrl: 'https://example.com/privacy/', termsUrl: 'https://example.com/terms/',
    });
  });
  it('ENV-R1 the picture stays 1.5 s when no time is set', () => {
    expect(parseAppInfo({ ...env, VITE_SPLASH_MS: undefined }).splashMs).toBe(1500);
  });
  it('ENV-R2 names every missing or wrong value at once and points to the example', () => {
    const bad = { ...env, VITE_APP_VERSION: '', VITE_APP_VERSION_CODE: '0', VITE_SPLASH_MS: 'soon', VITE_TERMS_URL: 'http://example.com' };
    expect(() => parseAppInfo(bad)).toThrow(/VITE_APP_VERSION\b.*VITE_APP_VERSION_CODE.*VITE_SPLASH_MS.*VITE_TERMS_URL.*\.env\.example/s);
  });
  it('ENV-R2 never repeats a value in the message', () => {
    expect(() => parseAppInfo({ ...env, VITE_SUPPORT_EMAIL: 'not-an-address' })).toThrow(/^(?!.*not-an-address)/s);
  });
});
