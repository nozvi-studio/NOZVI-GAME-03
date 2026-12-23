// ANIM-SNAKE-R1..R7 pure Phaser-free state machine, eat-prop sync, heading transform, and fallback guard for the Rigby2D snake head.
import type { HeadTuning, SkinRigClips, SnakeRigShared } from '../../core';
import { SKIN_PROFILES, skinProfile, type SkinId } from './skins';
import { skinAssetPath } from './skinAssets';
import { headScale } from './headFit';

export const SNAKE_RIG_ANIMS = ['idle', 'eat', 'dead', 'poke', 'celebrate', 'denied'] as const;
export type SnakeRigAnim = (typeof SNAKE_RIG_ANIMS)[number];
/** SKA-R1 menu-only fidget clips in the same skeleton JSON: fidget_1 (Rare, Epic), fidget_2 (Epic), fidget_3 (any skin with three fidgets; SKA-W1-R9). */
export const FIDGET_CLIPS = ['fidget_1', 'fidget_2', 'fidget_3'] as const;
export type FidgetClip = (typeof FIDGET_CLIPS)[number];
/** SKA-R1 every clip the state machine can play: the 6 base clips plus the fidgets. */
export type SnakeRigClip = SnakeRigAnim | FidgetClip;
export const isFidgetClip = (name: string): name is FidgetClip => (FIDGET_CLIPS as readonly string[]).includes(name);
/** SKA-W1-R2 the shared rig tuning merged with one skin's clips (eatProp merged too). */
export type SnakeRigConfig = SnakeRigShared & SkinRigClips;
/** SKA-W1-R2 the default skin: unknown or static skins resolve to its rig clips. */
const DEFAULT_RIG_SKIN: SkinId = 'snake';

/** ANIM-CAT-R1 / SKA-R15 skins backed by an animated Rigby2D head rig: every skins.list profile with rig: true, in list order. */
export const RIGGED_SKINS: readonly string[] = SKIN_PROFILES.filter(p => p.rig).map(p => p.id);
export type RiggedSkinId = string;

export interface SkinRigEntry {
  readonly skin: RiggedSkinId;
  readonly key: string;
  readonly skeleton: string;
  readonly atlas: string;
}

/** SKA-R15 rig assets follow the delivery contract public/skins/<id>/<id>.json|.atlas (spec 8.1). */
export function rigEntryFor(id: string): SkinRigEntry {
  return { skin: id, key: `rig/${id}`, skeleton: skinAssetPath(id, 'rigJson'), atlas: skinAssetPath(id, 'rigAtlas') };
}

/** ANIM-CAT-R1 / SKA-R15 per-skin Rigby2D cache keys and asset URLs, derived from the list. */
export const SKIN_RIG_REGISTRY: Readonly<Record<string, SkinRigEntry>> =
  Object.fromEntries(RIGGED_SKINS.map(id => [id, rigEntryFor(id)]));

/** ANIM-SNAKE-R5 the eat props every rigged head shares: texture key and file. */
export const SNAKE_MANGO_KEY = 'item/mango';
export const SNAKE_MANGO_URL = 'items/mango.png';
export const SNAKE_BURST_KEY = 'item/eat_burst';
export const SNAKE_BURST_URL = 'items/eat_burst.png';

/** ANIM-CAT-R1 true when a skin has a registered Rigby2D rig. */
export function isRiggedSkin(skin: SkinId): boolean {
  return RIGGED_SKINS.includes(skin);
}

/** ANIM-CAT-R1 look up the Rigby2D asset entry for a skin, or null for static skins (only listed ids, never Object prototype keys). */
export function skinRigEntry(skin: SkinId): SkinRigEntry | null {
  return isRiggedSkin(skin) ? SKIN_RIG_REGISTRY[skin] ?? null : null;
}

/** ANIM-CAT-R2 resolve per-skin rig tuning: shared tuning plus the skin entry's clips and eat-prop overrides; unknown or static skins use the default skin's entry. */
// SKA-W1-R2 resolveSkinRigConfig reads the skins.list entry.
export function resolveSkinRigConfig(shared: SnakeRigShared, skin: SkinId): SnakeRigConfig {
  const spec = (isRiggedSkin(skin) ? skinProfile(skin) : skinProfile(DEFAULT_RIG_SKIN)).rigSpec!;
  return { ...shared, ...spec.clips, eatProp: { ...shared.eatProp, ...spec.eatProp } };
}

export interface SnakeRigState {
  readonly anim: SnakeRigClip;
  readonly timeMs: number;
  readonly loop: boolean;
}

export interface SnakeRigStepResult {
  readonly state: SnakeRigState;
  readonly switched: boolean;
  /** SKA-R7 idle loops completed during this step (0 for any other clip). */
  readonly idleLoops: number;
}

export interface EatMangoPose {
  readonly visible: boolean;
  readonly localY: number;
  readonly scale: number;
  readonly rotationRad: number;
  readonly alpha: number;
}

export interface EatBurstPose {
  readonly visible: boolean;
  readonly localY: number;
  readonly scale: number;
  readonly alpha: number;
}

export interface EatPropsPose {
  readonly mango: EatMangoPose;
  readonly burst: EatBurstPose;
}

export interface SnakeRigFallbackInput {
  readonly isWebGL: boolean;
  readonly reduced: boolean;
  readonly skin: SkinId;
  readonly rigLoaded: boolean;
}

const HIDDEN_MANGO: EatMangoPose = { visible: false, localY: 0, scale: 0, rotationRad: 0, alpha: 0 };
const HIDDEN_BURST: EatBurstPose = { visible: false, localY: 0, scale: 0, alpha: 0 };
const HIDDEN_PROPS: EatPropsPose = { mango: HIDDEN_MANGO, burst: HIDDEN_BURST };

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** ANIM-SNAKE-R1 duration of one animation clip in ms, read strictly from balance.ui.snakeRig. */
export function animDurationMs(anim: SnakeRigClip, cfg: SnakeRigConfig): number {
  switch (anim) {
    case 'idle': return cfg.idleMs;
    case 'eat': return cfg.eatMs;
    case 'dead': return cfg.deadMs;
    case 'poke': return cfg.pokeMs;
    case 'celebrate': return cfg.celebrateMs;
    case 'denied': return cfg.deniedMs;
    case 'fidget_1': return cfg.fidget1Ms ?? 0; // SKA-R7 absent = the fidget is unavailable
    case 'fidget_2': return cfg.fidget2Ms ?? 0;
    case 'fidget_3': return cfg.fidget3Ms ?? 0;
  }
}

/** ANIM-SNAKE-R2 initial / reset resting idle state. */
export function createSnakeRigState(): SnakeRigState {
  return { anim: 'idle', timeMs: 0, loop: true };
}

/** ANIM-SNAKE-R2..R4 start an animation at t = 0 (idle always loops; celebrate loops only if requested; dead and other one-shots never loop). */
export function playSnakeRig(anim: SnakeRigClip, opts?: { loop?: boolean }): SnakeRigState {
  const loop = anim === 'idle' || (anim === 'celebrate' && opts?.loop === true);
  return { anim, timeMs: 0, loop };
}

/** ANIM-SNAKE-R2..R4 advance the rig clock by dtMs: looping clips wrap, one-shots return to idle, dead holds its final frame. */
export function stepSnakeRig(state: SnakeRigState, dtMs: number, cfg: SnakeRigConfig): SnakeRigStepResult {
  const step = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
  const dur = animDurationMs(state.anim, cfg);

  if (state.loop) {
    if (dur <= 0) return { state: { ...state, timeMs: 0 }, switched: false, idleLoops: 0 };
    const total = state.timeMs + step;
    // SKA-R7 the fidget cadence counts full idle loops.
    const idleLoops = state.anim === 'idle' ? Math.floor(total / dur) : 0;
    return { state: { ...state, timeMs: total % dur }, switched: false, idleLoops };
  }

  if (state.anim === 'dead') {
    const nextTime = Math.min(dur, state.timeMs + step);
    return { state: { ...state, timeMs: nextTime }, switched: false, idleLoops: 0 };
  }

  const nextTime = state.timeMs + step;
  if (nextTime >= dur) {
    return { state: createSnakeRigState(), switched: true, idleLoops: 0 };
  }
  return { state: { ...state, timeMs: nextTime }, switched: false, idleLoops: 0 };
}

/** ANIM-SNAKE-R5 synchronized mango + eat_burst prop poses in rig local screen space (Y-down, origin at feet). */
export function evalEatProps(
  state: SnakeRigState,
  cfg: SnakeRigConfig,
  headPx: number,
  mangoTexWidth: number,
  burstTexWidth: number,
): EatPropsPose {
  if (state.anim !== 'eat') return HIDDEN_PROPS;
  const p = cfg.eatProp;
  const t = state.timeMs;
  const scale = headPx / cfg.designHeight;
  const mouthLocalY = -p.mouthOffsetY * scale;

  let mango: EatMangoPose = HIDDEN_MANGO;
  if (t < p.mangoEndMs) {
    const pull = smoothstep(p.mangoPullStartMs, p.mangoEndMs, t);
    const mScale = ((headPx * p.mangoWidthFrac) / Math.max(1, mangoTexWidth)) * (1 - p.mangoShrinkFrac * pull);
    mango = {
      visible: true,
      localY: mouthLocalY + (1 - pull) * p.mangoOffsetY * scale,
      scale: mScale,
      rotationRad: p.mangoRotStartRad + p.mangoRotSweepRad * pull,
      alpha: 1 - smoothstep(p.mangoFadeStartMs, p.mangoEndMs, t),
    };
  }

  let burst: EatBurstPose = HIDDEN_BURST;
  if (t >= p.burstStartMs && t <= p.burstEndMs) {
    const k = (t - p.burstStartMs) / (p.burstEndMs - p.burstStartMs);
    const bScale = ((headPx * p.burstWidthFrac) / Math.max(1, burstTexWidth))
      * (p.burstScaleMin + p.burstScaleGain * smoothstep(0, p.burstPeakFrac, k));
    burst = {
      visible: true,
      localY: mouthLocalY,
      scale: bScale,
      alpha: 1 - smoothstep(p.burstPeakFrac, 1, k),
    };
  }

  return { mango, burst };
}

/** ANIM-SNAKE-R6 board heading (dx, dy) to Phaser rotation in radians: up (0,-1) = 0, right (1,0) = +PI/2, down (0,1) = PI, left (-1,0) = -PI/2. */
export function headingRotationRad(dx: number, dy: number): number {
  if (dx === 0 && dy === 0) return 0;
  let rad = Math.atan2(dy, dx) + Math.PI / 2;
  if (rad > Math.PI) rad -= Math.PI * 2;
  if (rad <= -Math.PI) rad += Math.PI * 2;
  return Object.is(rad, -0) ? 0 : rad;
}

/**
 * ANIM-SNAKE-R6 transform a point along the rig's vertical centerline (localY in screen px from the feet origin;
 * 0 = feet origin, -headPx/2 = head centre) into board coordinates so rotation pivots around the head centre (headX, headY).
 */
export function rigWorldPoint(
  headX: number,
  headY: number,
  headPx: number,
  rotationRad: number,
  localY = 0,
): { x: number; y: number } {
  const offset = headPx * 0.5 + localY;
  return {
    x: headX - offset * Math.sin(rotationRad),
    y: headY + offset * Math.cos(rotationRad),
  };
}

/** ANIM-SNAKE-R7 / ANIM-CAT-R3 Rigby2D head is active only on WebGL, with Reduce Motion off, for a registered rigged skin, when loaded. */
export function shouldUseSkinRig(input: SnakeRigFallbackInput): boolean {
  return input.isWebGL && !input.reduced && isRiggedSkin(input.skin) && input.rigLoaded;
}

/** Backward-compatible alias for shouldUseSkinRig. */
export const shouldUseSnakeRig = shouldUseSkinRig;

export interface DomRectLike {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface MetaHeroPlacement {
  readonly x: number;
  readonly feetY: number;
  readonly scale: number;
  readonly visible: boolean;
}

const HIDDEN_PLACEMENT: MetaHeroPlacement = { x: 0, feetY: 0, scale: 0, visible: false };

/**
 * ANIM-SNAKE-R8 map a DOM hero slot's bounding rect (in viewport CSS px) into Phaser game coordinates
 * for an unzoomed overlay camera covering [0..gameW, 0..gameH], returning the rig feet origin and scale.
 */
export function metaHeroPlacement(
  slotRect: DomRectLike | null | undefined,
  canvasRect: DomRectLike | null | undefined,
  gameW: number,
  gameH: number,
  cfg: SnakeRigShared,
  bounds?: RigBounds | null,
  fit?: HeroFit,
): MetaHeroPlacement {
  if (!slotRect || !canvasRect) return HIDDEN_PLACEMENT;
  if (
    slotRect.width <= 0 || slotRect.height <= 0 ||
    canvasRect.width <= 0 || canvasRect.height <= 0 ||
    gameW <= 0 || gameH <= 0 || cfg.designHeight <= 0
  ) {
    return HIDDEN_PLACEMENT;
  }
  const scaleX = gameW / canvasRect.width;
  const scaleY = gameH / canvasRect.height;
  const slotW = slotRect.width * scaleX;
  const slotH = slotRect.height * scaleY;
  const x = (slotRect.left + slotRect.width * 0.5 - canvasRect.left) * scaleX;
  if (fit === 'box' && bounds) { // META3-R48 the rig's own bounds contain-fitted and centred in the slot
    const scale = fitScale(bounds, slotW, slotH, 0);
    const centreY = (slotRect.top + slotRect.height * 0.5 - canvasRect.top) * scaleY;
    const bx = bounds.x ?? -bounds.width / 2, by = bounds.y ?? 0;
    return { x: x - (bx + bounds.width / 2) * scale, feetY: centreY + (by + bounds.height / 2) * scale, scale, visible: true };
  }
  const feetY = (slotRect.top - canvasRect.top) * scaleY + slotH * cfg.metaFeetFrac;
  if (typeof fit === 'object' && bounds) { // HEAD-R1 the screen's own head size, the drawn chin at its feetFrac
    const scale = headScale(bounds.width, bounds.headHeight ?? bounds.height, Math.min(slotW, slotH), fit);
    return { x, feetY: (slotRect.top - canvasRect.top) * scaleY + slotH * fit.feetFrac + (bounds.y ?? 0) * scale, scale, visible: true };
  }
  const headPx = Math.min(slotW, slotH) * cfg.metaHeadFrac;
  return {
    x,
    feetY,
    scale: fitScale(bounds, slotW, headPx, cfg.designHeight),
    visible: true,
  };
}

/** How a hero slot sizes its rig: 'box' = contained and centred in the slot (the reveal), a HeadTuning = the head size of that screen (Home, Skins), absent = by the skeleton header. */
export type HeroFit = 'box' | HeadTuning;

/** Setup-pose box in skeleton units: `x` / `y` = lower-left corner from the feet origin, y up (absent: centred on x, standing on the origin). */
export interface RigBounds { readonly width: number; readonly height: number; readonly x?: number; readonly y?: number; /** HEAD-R1 the head alone, chin to crown. */ readonly headHeight?: number }

/** The vendored `drawSkeleton`: one `emit` per drawable attachment (skeleton space, y up; `light[3]` = its alpha). */
export type DrawWalk = (
  skeleton: unknown, pose: unknown, textures: () => unknown,
  emit: (tex: unknown, blend: string, positions: ArrayLike<number>, uvs: unknown, triangles: unknown, light: ArrayLike<number>) => void,
) => void;

const PLAIN_REGION = { tex: null, trim: [0, 0, 1, 1], map: (u: number, v: number, out: number[]): void => { out[0] = u; out[1] = v; } };

/** META3-R48 the box around every visible (alpha > 0) attachment of the current pose; null when nothing is drawn. */
export function boundsOfDraw(draw: DrawWalk, skeleton: unknown, pose: unknown): RigBounds | null {
  let left = Infinity, bottom = Infinity, right = -Infinity, top = -Infinity;
  draw(skeleton, pose, () => PLAIN_REGION, (_tex, _blend, pos, _uvs, _tris, light) => {
    if (!((light[3] ?? 0) > 0)) return;
    for (let i = 0; i + 1 < pos.length; i += 2) {
      left = Math.min(left, pos[i]!); right = Math.max(right, pos[i]!);
      bottom = Math.min(bottom, pos[i + 1]!); top = Math.max(top, pos[i + 1]!);
    }
  });
  return right > left && top > bottom ? { x: left, y: bottom, width: right - left, height: top - bottom } : null;
}

/** META3-R39 setup-pose bounds from a loaded Rigby2D skeleton (`skeleton.header`, the JSON `skeleton` block); null when unreadable. */
export function rigBoundsOf(skeleton: unknown): RigBounds | null {
  const h = (skeleton as { header?: { x?: unknown; y?: unknown; width?: unknown; height?: unknown } } | null | undefined)?.header;
  const width = h?.width, height = h?.height, x = h?.x, y = h?.y;
  if (typeof width !== 'number' || typeof height !== 'number' || !(width > 0) || !(height > 0)) return null;
  return { width, height, ...(typeof x === 'number' && typeof y === 'number' ? { x, y } : {}) };
}

/** META3-R48 where the rig is drawn for a hero slot, back in viewport CSS px; null when hidden or the bounds are unknown. */
export function metaDrawnRect(
  slotRect: DomRectLike | null | undefined,
  canvasRect: DomRectLike | null | undefined,
  gameW: number,
  gameH: number,
  cfg: SnakeRigShared,
  bounds: RigBounds | null | undefined,
  fit?: HeroFit,
): DomRectLike | null {
  const place = metaHeroPlacement(slotRect, canvasRect, gameW, gameH, cfg, bounds, fit);
  if (!place.visible || !canvasRect || !bounds) return null;
  const scaleX = gameW / canvasRect.width;
  const scaleY = gameH / canvasRect.height;
  const x = bounds.x ?? -bounds.width / 2, y = bounds.y ?? 0;
  return {
    left: canvasRect.left + (place.x + x * place.scale) / scaleX,
    top: canvasRect.top + (place.feetY - (y + bounds.height) * place.scale) / scaleY,
    width: (bounds.width * place.scale) / scaleX,
    height: (bounds.height * place.scale) / scaleY,
  };
}

/**
 * META3-R39 contain-fit rig scale for a hero slot: the rig's own bounds must fit the head box (headPx tall) and the slot width.
 * Bounds equal to the shared design size (snake: height = designHeight) give exactly headPx / designHeight.
 * Unknown bounds fall back to the shared design height.
 */
export function fitScale(bounds: RigBounds | null | undefined, slotW: number, headPx: number, designHeight: number): number {
  if (!bounds) return headPx / designHeight;
  const byHeight = headPx / Math.max(bounds.height, designHeight);
  const byWidth = slotW / bounds.width;
  return Math.min(byHeight, byWidth);
}

export interface MetaPedestalPlacement {
  readonly x: number;
  /** Top edge of the ellipse, game px. */
  readonly topY: number;
  readonly width: number;
  readonly height: number;
  readonly visible: boolean;
}

/** META3-R38 canvas pedestal behind the live hero: centred on the slot, top edge `metaPedestalOverlapFrac` of the slot height above the rig feet line. */
export function metaPedestalPlacement(
  slotRect: DomRectLike | null | undefined,
  canvasRect: DomRectLike | null | undefined,
  gameW: number,
  gameH: number,
  cfg: SnakeRigShared,
): MetaPedestalPlacement {
  const base = metaHeroPlacement(slotRect, canvasRect, gameW, gameH, cfg);
  if (!base.visible || !slotRect || !canvasRect) return { x: 0, topY: 0, width: 0, height: 0, visible: false };
  const scaleX = gameW / canvasRect.width;
  const scaleY = gameH / canvasRect.height;
  const slotW = slotRect.width * scaleX;
  const slotH = slotRect.height * scaleY;
  return {
    x: base.x,
    topY: base.feetY - slotH * cfg.metaPedestalOverlapFrac,
    width: slotW * cfg.metaPedestalWidthFrac,
    height: slotW * cfg.metaPedestalHeightFrac,
    visible: true,
  };
}
