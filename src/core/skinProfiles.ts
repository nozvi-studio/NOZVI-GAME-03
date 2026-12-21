// SKA-R15..R16 skin profiles: the skin list is data (config/balance.json skins.list). Pure: no Phaser, no DOM.
export const SKIN_TIERS = ['common', 'rare', 'epic'] as const;
export type SkinTier = (typeof SKIN_TIERS)[number];
/** Spec section 8.4 simple markings (one fill per marked bead); allowed for every tier. */
export const SIMPLE_MARKINGS = ['none', 'tabby', 'spots', 'spineDots', 'patches'] as const;
/** SKA-R22 Epic markings: names accepted from S1, drawn from S4. */
export const EPIC_MARKINGS = ['koiPatches', 'glowDots', 'goldScales'] as const;
export type SkinMarking = (typeof SIMPLE_MARKINGS)[number] | (typeof EPIC_MARKINGS)[number];
export const SKIN_FX_SLOTS = ['eat', 'trail', 'death', 'eatPop', 'unlock'] as const;
export type SkinFxSlot = (typeof SKIN_FX_SLOTS)[number];
export const SKIN_SFX_SLOTS = ['eat', 'death'] as const;
export type SkinSfxSlot = (typeof SKIN_SFX_SLOTS)[number];
export const TAIL_TIP_FIELDS = ['sizeCells', 'swayDeg', 'swayHz', 'flickDeg', 'flickMs', 'droopDeg', 'droopMs'] as const;
export type SkinTailTip = Record<(typeof TAIL_TIP_FIELDS)[number], number>;
export const SKIN_FIDGET_COUNTS = [0, 1, 2, 3] as const;
export type SkinFidgets = (typeof SKIN_FIDGET_COUNTS)[number];

/** ANIM-SNAKE-R1 eat-prop sync tuning (shared defaults in ui.snakeRig.eatProp; a skin entry may override fields). */
export interface RigEatPropBalance {
  mouthOffsetY: number; mangoOffsetY: number;
  mangoPullStartMs: number; mangoFadeStartMs: number; mangoEndMs: number;
  mangoWidthFrac: number; mangoShrinkFrac: number; mangoRotStartRad: number; mangoRotSweepRad: number;
  burstStartMs: number; burstEndMs: number;
  burstWidthFrac: number; burstScaleMin: number; burstScaleGain: number; burstPeakFrac: number;
}
type NumKind = 'int0' | 'int+' | 'num' | 'num0' | 'num+' | 'prob';
export const RIG_EAT_PROP_KINDS: Readonly<Record<keyof RigEatPropBalance, NumKind>> = {
  mouthOffsetY: 'num0', mangoOffsetY: 'num0',
  mangoPullStartMs: 'int0', mangoFadeStartMs: 'int0', mangoEndMs: 'int+',
  mangoWidthFrac: 'prob', mangoShrinkFrac: 'prob', mangoRotStartRad: 'num', mangoRotSweepRad: 'num',
  burstStartMs: 'int0', burstEndMs: 'int+',
  burstWidthFrac: 'prob', burstScaleMin: 'num+', burstScaleGain: 'num0', burstPeakFrac: 'prob',
};

/** SKA-W1-R1 the six base clip lengths every rigged skin sets, plus optional menu fidget lengths (SKA-R7). */
export const RIG_CLIP_FIELDS = ['idleMs', 'eatMs', 'deadMs', 'pokeMs', 'celebrateMs', 'deniedMs'] as const;
export const FIDGET_TIME_FIELDS = ['fidget1Ms', 'fidget2Ms', 'fidget3Ms'] as const;
export type SkinRigClips = Record<(typeof RIG_CLIP_FIELDS)[number], number> & Partial<Record<(typeof FIDGET_TIME_FIELDS)[number], number>>;
export interface SkinRigSpec { readonly clips: Readonly<SkinRigClips>; readonly eatProp?: Readonly<Partial<RigEatPropBalance>> }

export interface SkinHeadPalette {
  outline: string; faceTop: string; faceBottom: string; ears: string; muzzle: string;
  pupil: string; nose: string; blush: string; highlight: string; tongue: string;
  crown: string; shade: string; innerEar: string;
  leaf: string | null; leafVein: string | null;
  stroke: number; innerStroke: number; featureStroke: number;
}
export type SkinHead = { readonly kind: 'svg'; readonly palette: Readonly<SkinHeadPalette> } | { readonly kind: 'stills' };
export interface SkinBodyArt {
  body: string; bodyB: string; head: string; belly: string; tip: string; pattern: string; stripe: string;
  outline: string; outlineStorm: string; wagFreq: number; wagAmpFrac: number; tipBelly: boolean;
}
const PALETTE_COLOR_KEYS = ['outline', 'faceTop', 'faceBottom', 'ears', 'muzzle', 'pupil', 'nose', 'blush', 'highlight', 'tongue', 'crown', 'shade', 'innerEar'] as const;
const PALETTE_OPT_COLOR_KEYS = ['leaf', 'leafVein'] as const;
const PALETTE_STROKE_KEYS = ['stroke', 'innerStroke', 'featureStroke'] as const;
const BODY_COLOR_KEYS = ['body', 'bodyB', 'head', 'belly', 'tip', 'pattern', 'stripe', 'outline', 'outlineStorm'] as const;
const BODY_NUM_KEYS = ['wagFreq', 'wagAmpFrac'] as const;
const HALO_PATTERN = /^var\(--d4-[a-z-]+\)$/;
const COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export const FX_SHAPES = ['star4', 'leaf', 'crumb', 'bubble', 'drop', 'ring', 'glowDot', 'coin', 'spark', 'bat', 'petal'] as const;
export type FxShape = (typeof FX_SHAPES)[number];
/** SKA-W1-R10 one fx slot: a shape and an optional colour (null = today's token colours). */
export interface SkinFxSpec { readonly shape: FxShape; readonly colour: number | null }

export interface SkinProfile {
  readonly id: string;
  readonly tier: SkinTier;
  readonly rig: boolean;
  readonly marking: SkinMarking;
  readonly fx: Readonly<Partial<Record<SkinFxSlot, SkinFxSpec>>>;
  readonly tailTip?: Readonly<SkinTailTip>;
  readonly sfx: Readonly<Partial<Record<SkinSfxSlot, string>>>;
  readonly fidgets: SkinFidgets;
}

/** SKA-W1-R1 one skins.list entry: the profile plus its rig clips, head art, body art and halo. */
export interface SkinEntry extends SkinProfile { readonly rigSpec: SkinRigSpec | null; readonly head: SkinHead; readonly body: Readonly<SkinBodyArt>; readonly halo: string }

/** SKA-W1-R2 parseBalance output keeps the parsed form (rig: boolean + rigSpec), so parsing it again must give the same entries: rigSpec, when present, is the rig input. */
const PROFILE_KEYS = ['id', 'tier', 'rig', 'marking', 'fx', 'tailTip', 'sfx', 'fidgets', 'head', 'body', 'halo', 'rigSpec'] as const;
/** SKA-R15 ids appear in asset paths (public/skins/<id>/) and i18n keys (skin.<id>.name): lowercase letters and digits. */
const SKIN_ID_PATTERN = /^[a-z][a-z0-9]*$/;

function fail(path: string, msg: string): never { throw new Error(`balance: ${path} ${msg}`); }
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);
const isMarking = (v: unknown): v is SkinMarking => oneOf(SIMPLE_MARKINGS, v) || oneOf(EPIC_MARKINGS, v);
const isFidgets = (v: unknown): v is SkinFidgets => (SKIN_FIDGET_COUNTS as readonly unknown[]).includes(v);

/** SKA-W1-R8 minimum fidget clips per tier: Common exactly 0, Rare at least 1, Epic at least 2; every tier at most MAX_FIDGETS. */
export const TIER_MIN_FIDGETS: Readonly<Record<SkinTier, SkinFidgets>> = { common: 0, rare: 1, epic: 2 };
export const MAX_FIDGETS: SkinFidgets = 3;
/** SKA-R16 the two fx slots a Rare skin has; the other slots are Epic-only (spec section 5 ladder). */
const RARE_FX: readonly SkinFxSlot[] = ['eat', 'trail'];

/** SKA-R16 per-tier profile rules (spec section 5 ladder); returns every broken rule, empty when the profile is valid. */
export function skinTierProblems(p: SkinProfile): string[] {
  const out: string[] = [];
  const epicMarking = oneOf(EPIC_MARKINGS, p.marking);
  const hasSfx = Object.keys(p.sfx).length > 0;
  // SKA-W1-R8 Common is exactly 0; Rare and Epic have a minimum (the parser caps at MAX_FIDGETS).
  if (p.tier === 'common') { if (p.fidgets !== 0) out.push('fidgets must be 0 for tier common'); }
  else if (p.fidgets < TIER_MIN_FIDGETS[p.tier]) out.push(`fidgets must be at least ${TIER_MIN_FIDGETS[p.tier]} for tier ${p.tier}`);
  if (p.tier === 'common') {
    if (Object.keys(p.fx).length > 0) out.push('common skins have no fx');
    if (p.tailTip !== undefined) out.push('common skins have no tailTip');
    if (epicMarking) out.push('common skins have no Epic marking');
    if (hasSfx) out.push('common skins have no own sfx');
  } else if (p.tier === 'rare') {
    for (const s of RARE_FX) if (p.fx[s] === undefined) out.push(`rare skins need fx.${s}`);
    for (const s of SKIN_FX_SLOTS) if (!RARE_FX.includes(s) && p.fx[s] !== undefined) out.push(`rare skins have no fx.${s}`);
    if (p.tailTip !== undefined) out.push('rare skins have no tailTip');
    if (epicMarking) out.push('rare skins have no Epic marking');
    if (hasSfx) out.push('rare skins have no own sfx');
  } else {
    for (const s of SKIN_FX_SLOTS) if (p.fx[s] === undefined) out.push(`epic skins need fx.${s}`);
    if (p.tailTip === undefined) out.push('epic skins need tailTip');
    if (!epicMarking) out.push('epic skins need an Epic marking');
    for (const s of SKIN_SFX_SLOTS) if (p.sfx[s] === undefined) out.push(`epic skins need sfx.${s}`);
  }
  return out;
}

function stringSlots<K extends string>(v: unknown, slots: readonly K[], path: string): Partial<Record<K, string>> {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const [k, x] of Object.entries(v)) {
    if (!oneOf(slots, k)) fail(`${path}.${k}`, `unknown field (allowed: ${slots.join(' | ')})`);
    if (typeof x !== 'string' || x.length === 0) fail(`${path}.${k}`, 'must be a non-empty string');
  }
  return v as Partial<Record<K, string>>;
}

// SKA-W1-R10 an fx slot is "<shape>" or "<shape>:#RRGGBB".
function fxSlots<K extends string>(v: unknown, slots: readonly K[], path: string): Partial<Record<K, SkinFxSpec>> {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const [k] of Object.entries(v)) if (!oneOf(slots, k)) fail(`${path}.${k}`, `unknown field (allowed: ${slots.join(' | ')})`);
  const out: Partial<Record<K, SkinFxSpec>> = {};
  for (const k of slots) {
    const x = v[k];
    if (x === undefined) continue;
    if (isObj(x)) { if (!oneOf(FX_SHAPES, x.shape) || (x.colour !== null && !(typeof x.colour === 'number' && Number.isInteger(x.colour) && x.colour >= 0 && x.colour <= 0xFFFFFF))) fail(`${path}.${k}`, 'must be a parsed fx spec'); out[k] = { shape: x.shape, colour: x.colour }; continue; } // SKA-W1-R2 an already parsed slot passes through (re-parse of the parsed balance)
    if (typeof x !== 'string' || x.length === 0) fail(`${path}.${k}`, 'must be a non-empty string');
    const [shape = '', colour, ...extra] = x.split(':');
    if (!oneOf(FX_SHAPES, shape)) fail(`${path}.${k}`, `unknown shape "${shape}" (allowed: ${FX_SHAPES.join(' | ')})`);
    if (extra.length > 0 || (colour !== undefined && !COLOR_PATTERN.test(colour))) fail(`${path}.${k}`, 'colour must be #RRGGBB');
    out[k] = { shape, colour: colour === undefined ? null : parseInt(colour.slice(1), 16) };
  }
  return out;
}

function parseTailTip(v: unknown, path: string): SkinTailTip {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const k of Object.keys(v)) if (!oneOf(TAIL_TIP_FIELDS, k)) fail(`${path}.${k}`, 'unknown field');
  for (const k of TAIL_TIP_FIELDS) {
    const x = v[k];
    if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) fail(`${path}.${k}`, 'must be a positive number');
  }
  return v as SkinTailTip;
}


const colorAt = (v: unknown, path: string): string => { if (typeof v !== 'string' || !COLOR_PATTERN.test(v)) fail(path, 'must be a #RRGGBB colour'); return v; };
const posNumAt = (v: unknown, path: string): number => { if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) fail(path, 'must be a positive number'); return v; };
const posIntAt = (v: unknown, path: string): number => { if (typeof v !== 'number' || !Number.isInteger(v) || v <= 0) fail(path, 'must be a positive integer'); return v; };
function noExtra(v: Record<string, unknown>, allowed: readonly string[], path: string): void {
  for (const k of Object.keys(v)) if (!allowed.includes(k)) fail(`${path}.${k}`, 'unknown field');
}
function numAt(kind: NumKind, v: unknown, path: string): number {
  const ok = typeof v === 'number' && Number.isFinite(v);
  if (!ok) fail(path, 'must be a number');
  const n = v as number;
  if (kind === 'int0' && !(Number.isInteger(n) && n >= 0)) fail(path, 'must be a non-negative integer');
  if (kind === 'int+' && !(Number.isInteger(n) && n > 0)) fail(path, 'must be a positive integer');
  if (kind === 'num0' && n < 0) fail(path, 'must be >= 0');
  if (kind === 'num+' && n <= 0) fail(path, 'must be > 0');
  if (kind === 'prob' && (n < 0 || n > 1)) fail(path, 'must be in [0, 1]');
  return n;
}

function parseRigSpec(v: unknown, fidgets: SkinFidgets | undefined, path: string): SkinRigSpec | null {
  if (v === null) return null;
  if (!isObj(v)) fail(path, 'must be an object or null');
  noExtra(v, ['clips', 'eatProp'], path);
  if (!isObj(v.clips)) fail(`${path}.clips`, 'must be an object');
  noExtra(v.clips, [...RIG_CLIP_FIELDS, ...FIDGET_TIME_FIELDS], `${path}.clips`);
  const clips: Record<string, number> = {};
  for (const k of RIG_CLIP_FIELDS) clips[k] = posIntAt(v.clips[k], `${path}.clips.${k}`);
  for (const k of FIDGET_TIME_FIELDS) {
    if (v.clips[k] === undefined) continue;
    clips[k] = posIntAt(v.clips[k], `${path}.clips.${k}`);
  }
  // SKA-W1-R2 fidget times for exactly k = 1..fidgets (R8 minimums need the clips to exist).
  if (fidgets !== undefined) {
    FIDGET_TIME_FIELDS.forEach((k, i) => {
      if (i < fidgets && clips[k] === undefined) fail(`${path}.clips.${k}`, `is required (fidgets is ${fidgets})`);
      if (i >= fidgets && clips[k] !== undefined) fail(`${path}.clips.${k}`, `a fidget time needs a fidget slot (fidgets is ${fidgets})`);
    });
  }
  let eatProp: Partial<RigEatPropBalance> | undefined;
  if (v.eatProp !== undefined) {
    if (!isObj(v.eatProp)) fail(`${path}.eatProp`, 'must be an object');
    eatProp = {};
    for (const [k, x] of Object.entries(v.eatProp)) {
      if (!Object.hasOwn(RIG_EAT_PROP_KINDS, k)) fail(`${path}.eatProp.${k}`, 'unknown field');
      eatProp[k as keyof RigEatPropBalance] = numAt(RIG_EAT_PROP_KINDS[k as keyof RigEatPropBalance], x, `${path}.eatProp.${k}`);
    }
  }
  return { clips: clips as unknown as SkinRigClips, ...(eatProp ? { eatProp } : {}) };
}

function parseHead(v: unknown, path: string): SkinHead {
  if (!isObj(v)) fail(path, 'must be an object');
  if (v.kind === 'stills') { noExtra(v, ['kind'], path); return { kind: 'stills' }; }
  if (v.kind !== 'svg') fail(`${path}.kind`, 'must be svg | stills');
  noExtra(v, ['kind', 'palette'], path);
  const pp = `${path}.palette`;
  const p = v.palette;
  if (!isObj(p)) fail(pp, 'must be an object');
  noExtra(p, [...PALETTE_COLOR_KEYS, ...PALETTE_OPT_COLOR_KEYS, ...PALETTE_STROKE_KEYS], pp);
  const out: Record<string, string | number | null> = {};
  for (const k of PALETTE_COLOR_KEYS) out[k] = colorAt(p[k], `${pp}.${k}`);
  for (const k of PALETTE_OPT_COLOR_KEYS) out[k] = p[k] === null ? null : colorAt(p[k], `${pp}.${k}`);
  for (const k of PALETTE_STROKE_KEYS) out[k] = posNumAt(p[k], `${pp}.${k}`);
  return { kind: 'svg', palette: out as unknown as SkinHeadPalette };
}

function parseBody(v: unknown, path: string): SkinBodyArt {
  if (!isObj(v)) fail(path, 'must be an object');
  noExtra(v, [...BODY_COLOR_KEYS, ...BODY_NUM_KEYS, 'tipBelly'], path);
  const out: Record<string, string | number | boolean> = {};
  for (const k of BODY_COLOR_KEYS) out[k] = colorAt(v[k], `${path}.${k}`);
  for (const k of BODY_NUM_KEYS) out[k] = posNumAt(v[k], `${path}.${k}`);
  if (typeof v.tipBelly !== 'boolean') fail(`${path}.tipBelly`, 'must be a boolean');
  out.tipBelly = v.tipBelly;
  return out as unknown as SkinBodyArt;
}

/** SKA-R15 / SKA-R16 validate config skins.list: shape, unique ids, no price field (price comes from the tier), tier rules. */
// SKA-W1-R1 / SKA-W1-R2 each entry also carries its rig clips (rig: object | null), head art, body art and halo.
export function parseSkinList(v: unknown, path: string): SkinEntry[] {
  if (!Array.isArray(v) || v.length === 0) fail(path, 'must be a non-empty list of skin profiles');
  const seen = new Set<string>();
  return v.map((raw: unknown, i: number): SkinEntry => {
    const at = `${path}[${i}]`;
    if (!isObj(raw)) fail(at, 'must be an object');
    for (const k of Object.keys(raw)) {
      if (!oneOf(PROFILE_KEYS, k)) fail(`${at}.${k}`, k === 'price' ? 'not allowed: price comes from the tier (skins.prices)' : 'unknown field');
    }
    const { id, tier, rig, marking, fidgets } = raw;
    if (typeof id !== 'string' || !SKIN_ID_PATTERN.test(id)) fail(`${at}.id`, 'must be a lowercase id (a-z, 0-9, starting with a letter)');
    if (seen.has(id)) fail(`${at}.id`, `duplicate skin id "${id}"`);
    seen.add(id);
    if (!oneOf(SKIN_TIERS, tier)) fail(`${at}.tier`, `must be ${SKIN_TIERS.join(' | ')}`);
    if (!isMarking(marking)) fail(`${at}.marking`, `must be ${[...SIMPLE_MARKINGS, ...EPIC_MARKINGS].join(' | ')}`);
    if (!isFidgets(fidgets)) fail(`${at}.fidgets`, 'must be 0, 1, 2 or 3');
    // SKA-W1-R2 raw JSON has `rig` (clips or null); only the parsed form carries `rigSpec` (with `rig` as a boolean). Both given in raw form is ambiguous.
    if (Object.hasOwn(raw, 'rigSpec') && typeof rig !== 'boolean' && rig !== undefined) fail(`${at}.rigSpec`, 'not allowed together with rig: give the clips in rig only');
    const rigSpec = Object.hasOwn(raw, 'rigSpec') ? parseRigSpec(raw.rigSpec, fidgets, `${at}.rigSpec`) : parseRigSpec(rig, fidgets, `${at}.rig`);
    const head = parseHead(raw.head, `${at}.head`);
    const body = parseBody(raw.body, `${at}.body`);
    if (typeof raw.halo !== 'string' || !HALO_PATTERN.test(raw.halo)) fail(`${at}.halo`, 'must be a var(--d4-...) token');
    const profile: SkinProfile = {
      id, tier, rig: rigSpec !== null, marking, fidgets,
      fx: fxSlots(raw.fx, SKIN_FX_SLOTS, `${at}.fx`),
      sfx: stringSlots(raw.sfx, SKIN_SFX_SLOTS, `${at}.sfx`),
      ...(raw.tailTip === undefined ? {} : { tailTip: parseTailTip(raw.tailTip, `${at}.tailTip`) }),
    };
    const broken = skinTierProblems(profile);
    if (broken.length > 0) fail(at, `(${id}, SKA-R16) ${broken.join('; ')}`);
    return { ...profile, rigSpec, head, body, halo: raw.halo };
  });
}
