// MEC-003-R21 the URL query of the debug build.
export function isDebug(search: string): boolean {
  return new URLSearchParams(search).get('debug') === '1';
}

// MEC-003-R21 `?debug=1&level=N` starts the next run at level N (1..maxLevel); null when debug is off or N is invalid.
export function debugStartLevel(search: string, maxLevel: number): number | null {
  if (!isDebug(search)) return null;
  const raw = new URLSearchParams(search).get('level');
  if (raw === null || !/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return n >= 1 && n <= maxLevel ? n : null;
}

// ART-001 `?debug=1&artPreview=1` opens the capy preview page instead of Home.
export function isArtPreview(search: string): boolean {
  return isDebug(search) && new URLSearchParams(search).get('artPreview') === '1';
}

// MOT-2-R13 `?debug=1&motion=off` makes every MOT-2 motion jump to its rest state (deterministic QA frames).
export function isMotionOff(search: string): boolean {
  return isDebug(search) && new URLSearchParams(search).get('motion') === 'off';
}

// I18N-R6 `?debug=1&lang=xx` shows the pseudo locale.
export function isPseudoLocale(search: string): boolean {
  return isDebug(search) && new URLSearchParams(search).get('lang') === 'xx';
}

/** Highest render scale `res` accepts: a typo must not ask the phone for a huge canvas. */
const RES_MAX = 3;
// D3-R7b `?debug=1&res=N` (1..3) replaces the cap of the render scale, to compare sharpness and speed on a phone.
export function renderScaleCap(search: string): number | null {
  if (!isDebug(search)) return null;
  const n = Number.parseFloat(new URLSearchParams(search).get('res') ?? '');
  return n >= 1 && n <= RES_MAX ? n : null;
}
