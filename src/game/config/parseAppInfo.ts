// ENV-R1 / ENV-R2 the basic app settings from .env, checked in one place. Pure: vite.config.ts uses it too, so a bad value stops the build.
export interface AppInfo {
  version: string;
  versionCode: number;
  privacyUrl: string;
  termsUrl: string;
  supportEmail: string;
  /** How long the studio picture stays, ms. */
  splashMs: number;
}

const DEFAULT_SPLASH_MS = '1500';
const MAX_SPLASH_MS = 10_000;

const isWhole = (min: number, max: number) => (v: string): boolean => /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max;
const isHttps = (v: string): boolean => /^https:\/\/[^\s/]+\.[^\s]+$/.test(v);

/** Throws one error that names every missing or wrong variable, never its value. */
export function parseAppInfo(env: Readonly<Record<string, unknown>>): AppInfo {
  const wrong: string[] = [];
  const read = (name: string, rule: string, ok: (v: string) => boolean, fallback = ''): string => {
    const raw = env[name];
    const value = typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : fallback;
    if (!ok(value)) wrong.push(`${name} (${rule})`);
    return value;
  };
  const info: AppInfo = {
    version: read('VITE_APP_VERSION', 'like 1.2.3', v => /^\d+\.\d+\.\d+$/.test(v)),
    versionCode: Number(read('VITE_APP_VERSION_CODE', 'a whole number from 1', isWhole(1, 2_100_000_000))),
    splashMs: Number(read('VITE_SPLASH_MS', `0 to ${MAX_SPLASH_MS} ms`, isWhole(0, MAX_SPLASH_MS), DEFAULT_SPLASH_MS)),
    privacyUrl: read('VITE_PRIVACY_URL', 'an https link', isHttps),
    termsUrl: read('VITE_TERMS_URL', 'an https link', isHttps),
    supportEmail: read('VITE_SUPPORT_EMAIL', 'an e-mail address', v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)),
  };
  if (wrong.length > 0) throw new Error(`.env: missing or wrong: ${wrong.join(', ')}. Compare it with .env.example.`);
  return info;
}
