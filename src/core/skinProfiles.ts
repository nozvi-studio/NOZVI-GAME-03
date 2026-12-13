// SKA-R15..R16 skin profiles: the skin list is data (config/balance.json skins.list). Pure: no Phaser, no DOM.
export const SKIN_TIERS = ['common', 'rare', 'epic'] as const;
export type SkinTier = (typeof SKIN_TIERS)[number];
/** Spec section 8.4 simple markings (one fill per marked bead); allowed for every tier. */
export const SIMPLE_MARKINGS = ['none', 'tabby', 'spots', 'spineDots'] as const;
/** SKA-R22 Epic markings: names accepted from S1, drawn from S4. */
export const EPIC_MARKINGS = ['koiPatches', 'glowDots', 'goldScales'] as const;
export type SkinMarking = (typeof SIMPLE_MARKINGS)[number] | (typeof EPIC_MARKINGS)[number];
export const SKIN_FX_SLOTS = ['eat', 'trail', 'death', 'eatPop', 'unlock'] as const;
export type SkinFxSlot = (typeof SKIN_FX_SLOTS)[number];
export const SKIN_SFX_SLOTS = ['eat', 'death'] as const;
export type SkinSfxSlot = (typeof SKIN_SFX_SLOTS)[number];
export const TAIL_TIP_FIELDS = ['sizeCells', 'swayDeg', 'swayHz', 'flickDeg', 'flickMs', 'droopDeg', 'droopMs'] as const;
export type SkinTailTip = Record<(typeof TAIL_TIP_FIELDS)[number], number>;
export const SKIN_FIDGET_COUNTS = [0, 1, 2] as const;
export type SkinFidgets = (typeof SKIN_FIDGET_COUNTS)[number];

export interface SkinProfile {
  readonly id: string;
  readonly tier: SkinTier;
  readonly rig: boolean;
  readonly marking: SkinMarking;
  readonly fx: Readonly<Partial<Record<SkinFxSlot, string>>>;
  readonly tailTip?: Readonly<SkinTailTip>;
  readonly sfx: Readonly<Partial<Record<SkinSfxSlot, string>>>;
  readonly fidgets: SkinFidgets;
}

const PROFILE_KEYS = ['id', 'tier', 'rig', 'marking', 'fx', 'tailTip', 'sfx', 'fidgets'] as const;
/** SKA-R15 ids appear in asset paths (public/rigs/<id>/) and i18n keys (skin.<id>.name): lowercase letters and digits. */
const SKIN_ID_PATTERN = /^[a-z][a-z0-9]*$/;

function fail(path: string, msg: string): never { throw new Error(`balance: ${path} ${msg}`); }
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === 'string' && (list as readonly string[]).includes(v);
const isMarking = (v: unknown): v is SkinMarking => oneOf(SIMPLE_MARKINGS, v) || oneOf(EPIC_MARKINGS, v);
const isFidgets = (v: unknown): v is SkinFidgets => (SKIN_FIDGET_COUNTS as readonly unknown[]).includes(v);

/** SKA-R16 fidget clips per tier (spec section 5): Common 0, Rare 1, Epic 2. */
export const TIER_FIDGETS: Readonly<Record<SkinTier, SkinFidgets>> = { common: 0, rare: 1, epic: 2 };
/** SKA-R16 the two fx slots a Rare skin has; the other slots are Epic-only (spec section 5 ladder). */
const RARE_FX: readonly SkinFxSlot[] = ['eat', 'trail'];

/** SKA-R16 per-tier profile rules (spec section 5 ladder); returns every broken rule, empty when the profile is valid. */
export function skinTierProblems(p: SkinProfile): string[] {
  const out: string[] = [];
  const epicMarking = oneOf(EPIC_MARKINGS, p.marking);
  const hasSfx = Object.keys(p.sfx).length > 0;
  if (p.fidgets !== TIER_FIDGETS[p.tier]) out.push(`fidgets must be ${TIER_FIDGETS[p.tier]} for tier ${p.tier}`);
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

function parseTailTip(v: unknown, path: string): SkinTailTip {
  if (!isObj(v)) fail(path, 'must be an object');
  for (const k of Object.keys(v)) if (!oneOf(TAIL_TIP_FIELDS, k)) fail(`${path}.${k}`, 'unknown field');
  for (const k of TAIL_TIP_FIELDS) {
    const x = v[k];
    if (typeof x !== 'number' || !Number.isFinite(x) || x <= 0) fail(`${path}.${k}`, 'must be a positive number');
  }
  return v as SkinTailTip;
}

/** SKA-R15 / SKA-R16 validate config skins.list: shape, unique ids, no price field (price comes from the tier), tier rules. */
export function parseSkinList(v: unknown, path: string): SkinProfile[] {
  if (!Array.isArray(v) || v.length === 0) fail(path, 'must be a non-empty list of skin profiles');
  const seen = new Set<string>();
  return v.map((raw: unknown, i: number): SkinProfile => {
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
    if (typeof rig !== 'boolean') fail(`${at}.rig`, 'must be a boolean');
    if (!isMarking(marking)) fail(`${at}.marking`, `must be ${[...SIMPLE_MARKINGS, ...EPIC_MARKINGS].join(' | ')}`);
    if (!isFidgets(fidgets)) fail(`${at}.fidgets`, 'must be 0, 1 or 2');
    const profile: SkinProfile = {
      id, tier, rig, marking, fidgets,
      fx: stringSlots(raw.fx, SKIN_FX_SLOTS, `${at}.fx`),
      sfx: stringSlots(raw.sfx, SKIN_SFX_SLOTS, `${at}.sfx`),
      ...(raw.tailTip === undefined ? {} : { tailTip: parseTailTip(raw.tailTip, `${at}.tailTip`) }),
    };
    const broken = skinTierProblems(profile);
    if (broken.length > 0) fail(at, `(${id}, SKA-R16) ${broken.join('; ')}`);
    return profile;
  });
}
