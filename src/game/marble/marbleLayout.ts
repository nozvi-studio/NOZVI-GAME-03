/** MEC-010 / MM-R23, R30: cabinet-space geometry shared by simulation and replay.
 * Measurements: docs/design/marble-machine/measurements/{geometry,lane-path}.json.
 * The lane is outside the window; headless physics starts at its gate mouth.
 */
export type LayoutPoint = readonly [x: number, y: number];
export interface LayoutRect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export const CANVAS_SIZE = { width: 1019, height: 1544 } as const;
export const PUSH_CRADLE = { center: [506, 1393], size: [362, 198] } as const;
export const WINDOW_BBOX: LayoutRect = { x: 168, y: 238, w: 660, h: 848 };
// Offline Pillow + numpy: RGB/alpha >240; trace white boundary pixels, then closed-contour RDP 0.8 px.
// 74 contour vertices, including the gate notch and rounded lower corners; clockwise in y-up.
export const WINDOW_OUTLINE: readonly LayoutPoint[] = [
  [475, 239], [474, 240], [433, 245], [428, 247],
  [416, 249], [396, 256], [374, 265], [344, 280],
  [325, 292], [309, 304], [275, 333], [255, 354],
  [238, 375], [212, 413], [197, 441], [188, 462],
  [181, 483], [178, 500], [176, 505], [174, 523],
  [173, 524], [173, 531], [172, 532], [172, 539],
  [170, 547], [169, 573], [168, 574], [169, 575],
  [169, 1071], [168, 1072], [170, 1073], [171, 1076],
  [175, 1080], [184, 1085], [811, 1085], [819, 1081],
  [825, 1075], [825, 1073], [827, 1072], [827, 568],
  [826, 567], [826, 541], [824, 535], [821, 509],
  [819, 504], [819, 499], [814, 479], [809, 464],
  [789, 422], [780, 407], [771, 394], [746, 365],
  [740, 355], [740, 353], [744, 349], [754, 333],
  [753, 329], [750, 326], [743, 325], [730, 333],
  [725, 333], [724, 334], [712, 333], [706, 329],
  [698, 316], [690, 308], [662, 287], [643, 276],
  [641, 276], [622, 266], [579, 249], [558, 244],
  [530, 241], [522, 239],
];
// MM-R50 star layer: the gate star cut from frame.png (tools/marble-preview/cutStar.py), drawn above the lane marble so it passes behind the star.
export const STAR_LAYER: LayoutRect = { x: 688, y: 214, w: 130, h: 126 };
// Mask polygon in canvas px (painted star plus its dark outline), clockwise; the rim just left of the star stays outside it.
export const STAR_SHAPE: readonly LayoutPoint[] = [
  [756, 221], [769, 230], [778, 243], [794, 246], [808, 252], [810, 260], [807, 274], [798, 283],
  [795, 300], [794, 326], [788, 333], [778, 332], [764, 320], [754, 314], [742, 318], [720, 327],
  [705, 330], [699, 323], [703, 308], [713, 292], [717, 284], [710, 274], [700, 264], [699, 257],
  [706, 250], [720, 246], [736, 242], [746, 227],
];
export const POCKET_RECTS: readonly LayoutRect[] = [
  {x: 158, y: 1112, w: 120, h: 122},
  {x: 311, y: 1112, w: 103, h: 122},
  {x: 448, y: 1112, w: 111, h: 122},
  {x: 591, y: 1112, w: 104, h: 122},
  {x: 725, y: 1112, w: 117, h: 122},
];
export const DIVIDER_XS: readonly number[] = [294, 431, 574, 709];
export const POCKET_TOP_Y = 1086;
// MM-R50: just inside the window, on the left of the star, 14.4 px from the nearest outline edge.
export const GATE_MOUTH: LayoutPoint = [680, 322];
export const MARBLE_RADIUS = 14;
// MM-R21 gap between a settled marble and the pocket floor.
export const POCKET_REST_MARGIN = 6;
// MEC-010: measured lane through index 34; the re-authored tail (MM-R50) runs behind the star layer, leaves at the star's
// left edge and ends at the launch mouth (last segment about +142 degrees, down-left).
export const LANE_CENTRELINE: readonly LayoutPoint[] = [
  [899.25, 1098.0], [899.2, 1075.12], [898.89, 1052.24], [898.66, 1029.36],
  [898.53, 1006.47], [898.53, 983.59], [898.37, 960.71], [898.12, 937.83],
  [897.92, 914.95], [897.74, 892.07], [897.6, 869.18], [897.49, 846.3],
  [897.42, 823.42], [897.37, 800.54], [897.33, 777.66], [897.27, 754.77],
  [897.17, 731.89], [897.05, 709.01], [896.91, 686.13], [896.8, 663.24],
  [896.73, 640.36], [896.74, 617.48], [896.77, 594.6], [896.73, 571.71],
  [896.49, 548.83], [895.54, 525.97], [892.8, 503.26], [888.2, 480.85],
  [882.37, 458.73], [874.92, 437.1], [866.24, 415.93], [856.23, 395.36],
  [844.35, 375.81], [831.18, 357.12], [816.0, 340.0], [806, 316],
  [795, 296], [780, 285], [762, 280], [742, 282], [722, 290], [706, 302], GATE_MOUTH,
];
// MM-R50: lane points from this index on are the re-authored tail behind the star layer (never below the frame).
export const LANE_TAIL_FROM = 34;
export const BOARD_CENTER_X = WINDOW_BBOX.x + WINDOW_BBOX.w / 2;
// MM-R51 denser staggered peg field, exactly mirrored about x=498 (generated offline, gaps checked in marbleSim.test.ts).
export const PEG_POSITIONS: readonly LayoutPoint[] = [
  [306, 410],
  [402, 410],
  [498, 410],
  [594, 410],
  [690, 410],
  [258, 474],
  [354, 474],
  [450, 474],
  [546, 474],
  [642, 474],
  [738, 474],
  [402, 538],
  [498, 538],
  [594, 538],
  [450, 602],
  [546, 602],
  [210, 666],
  [402, 666],
  [498, 666],
  [594, 666],
  [786, 666],
  [258, 730],
  [354, 730],
  [450, 730],
  [546, 730],
  [642, 730],
  [738, 730],
  [498, 794],
  [450, 858],
  [546, 858],
  [210, 922],
  [306, 922],
  [402, 922],
  [498, 922],
  [594, 922],
  [690, 922],
  [786, 922],
  [258, 986],
  [354, 986],
  [450, 986],
  [546, 986],
  [642, 986],
  [738, 986],
];
// MM-R51 rail art (public/marble/rail.png, 360x120): an arc opening downward. Measured in art px: arc centre, radius, bar
// thickness, the angle of the drawn end caps (halfAngleDeg), the cap radius, and the angular reach of the drawn ends (extentDeg,
// caps included); RAIL_SCALE sizes it into the cabinet.
const RAIL_ART = { w: 360, h: 120, centerX: 180, centerY: 273, radius: 238, thickness: 48, halfAngleDeg: 36, capRadius: 32.75, extentDeg: 42.6 } as const;
// MM-R51 a shot is rejected when the marble centre gets closer than (marble radius - this) to the DRAWN rail (bar + caps): it would look
// buried in the art.
export const RAIL_VISUAL_OVERLAP_PX = 6;
export const RAIL_SCALE = 0.6;
// MM-R51 the physics bar is thicker than the drawn bar so a fast marble (25-36 px per step) cannot be resolved to the far side
// (tunnelling): 1.5x the drawn thickness. It grows INWARD (toward the arc centre), so the outer (top) face stays on the drawn bar.
export const RAIL_PHYSICS_THICKNESS_FACTOR = 1.5;
// MM-R51 the physics OUTER face sits this far OUTSIDE the drawn bar (~ the typical Matter penetration), so the marble looks like it
// touches and bounces at the drawn edge instead of sinking into it. The inner face and the caps follow (caps grow by the same margin).
export const RAIL_CONTACT_MARGIN_PX = 4;
// Apex (top of the centreline) of the LEFT rail; the right rail is its mirror image about BOARD_CENTER_X.
export const RAIL_APEX_LEFT: LayoutPoint = [308, 800];
export interface Rail {
  readonly center: LayoutPoint; readonly radius: number; readonly startDeg: number; readonly endDeg: number;
  readonly thickness: number; readonly art: LayoutRect; readonly mirrored: boolean;
  // The DRAWN bar (same centre as the art arc): centreline radius, half thickness, cap centres' half angle, cap radius.
  readonly drawn: { readonly radius: number; readonly halfThickness: number; readonly halfAngleDeg: number; readonly capRadius: number };
}
// MM-R51 radius / thickness / angles describe the PHYSICS bar (the sim and the sparks use them); `art` places the drawn image.
const makeRail = (apexX: number, mirrored: boolean): Rail => {
  const artRadius = RAIL_ART.radius * RAIL_SCALE, artThickness = RAIL_ART.thickness * RAIL_SCALE;
  const thickness = artThickness * RAIL_PHYSICS_THICKNESS_FACTOR + RAIL_CONTACT_MARGIN_PX;
  // outer face = drawn outer face + margin; the inner face stays where the 1.5x bar put it
  const radius = artRadius + artThickness / 2 + RAIL_CONTACT_MARGIN_PX - thickness / 2;
  // The round end caps (radius = half thickness) reach the drawn end: half angle = drawn reach minus the cap's own angular size.
  const halfAngleDeg = RAIL_ART.extentDeg - Math.asin(thickness / 2 / radius) * 180 / Math.PI;
  // The drawn centreline apex stays at RAIL_APEX_LEFT, so the art placement uses the art arc centre.
  const center: LayoutPoint = [apexX, RAIL_APEX_LEFT[1] + artRadius];
  return {
    center, radius, startDeg: -90 - halfAngleDeg, endDeg: -90 + halfAngleDeg, thickness,
    art: { x: center[0] - RAIL_ART.centerX * RAIL_SCALE, y: center[1] - RAIL_ART.centerY * RAIL_SCALE,
      w: RAIL_ART.w * RAIL_SCALE, h: RAIL_ART.h * RAIL_SCALE },
    mirrored,
    drawn: { radius: artRadius, halfThickness: artThickness / 2, halfAngleDeg: RAIL_ART.halfAngleDeg, capRadius: RAIL_ART.capRadius * RAIL_SCALE },
  };
};
// MM-R51 distance from a point to the DRAWN rail shape (arc band within the cap angles, plus a disc at each end); negative inside.
export function railDrawnDistance(rail: Rail, x: number, y: number): number {
  const d = rail.drawn, dx = x - rail.center[0], dy = y - rail.center[1];
  const deg = Math.atan2(dy, dx) * 180 / Math.PI;
  let best = Infinity;
  if (Math.abs(deg + 90) <= d.halfAngleDeg) best = Math.abs(Math.hypot(dx, dy) - d.radius) - d.halfThickness;
  for (const sign of [-1, 1]) {
    const a = (-90 + sign * d.halfAngleDeg) * Math.PI / 180;
    best = Math.min(best, Math.hypot(x - rail.center[0] - d.radius * Math.cos(a), y - rail.center[1] - d.radius * Math.sin(a)) - d.capRadius);
  }
  return best;
}
// MM-R51 true when some frame buries the marble more than RAIL_VISUAL_OVERLAP_PX in a drawn rail.
export function railOverlapsArt(frames: readonly { x: number; y: number }[]): boolean {
  return frames.some(p => RAILS.some(rail => railDrawnDistance(rail, p.x, p.y) < MARBLE_RADIUS - RAIL_VISUAL_OVERLAP_PX));
}
// MM-R51 two mirrored curved rails; angles are y-down canvas degrees (-90 is straight up), the arc is the upper cap of the circle.
export const RAILS: readonly Rail[] = [makeRail(RAIL_APEX_LEFT[0], false), makeRail(2 * BOARD_CENTER_X - RAIL_APEX_LEFT[0], true)];
// MM-R51 the arc is built from short straight static bars; one bar spans this many degrees.
export const RAIL_SEGMENT_DEG = 6;
export const BUMPERS = [
  { kind: 'mango', center: [296, 582], radius: 56, restitution: 1.1 },
  { kind: 'coconut', center: [700, 582], radius: 56, restitution: 1.1 },
] as const;
// Absolute canvas angles (atan2 of the y-down velocity): 180 degrees is due left, 90 is straight down; MM-R50 launches down-left.
// Matter velocity units are pixels per 1/60 s.
export const LAUNCH_RANGE = { speedMin: 14, speedMax: 24, angleMin: 130, angleMax: 165 } as const;

export const MARBLE_LAYOUT = {
  canvas: CANVAS_SIZE,
  window: { bbox: WINDOW_BBOX, outline: WINDOW_OUTLINE },
  pockets: POCKET_RECTS,
  dividerXs: DIVIDER_XS,
  pocketTopY: POCKET_TOP_Y,
  slots: { count: POCKET_RECTS.length, dividerWidth: 8 },
  walls: { thickness: 16, restitution: 0.65 },
  marble: { radius: MARBLE_RADIUS, restitution: 0.65, friction: 0, frictionAir: 0.001, frictionStatic: 0 },
  pegs: { positions: PEG_POSITIONS, radius: 12, wallMargin: MARBLE_RADIUS * 2, restitution: 0.8 },
  bumpers: BUMPERS,
  rails: { list: RAILS, segmentDeg: RAIL_SEGMENT_DEG, restitution: 0.8, hitDebounceFrames: 8 },
  lane: LANE_CENTRELINE,
  launch: { mouth: GATE_MOUTH, ...LAUNCH_RANGE },
  simulation: { timestepMs: 1000 / 60, maxSteps: 360, maxTries: 200, gravity: 1.4, stallSpeed: 0.15, stallSteps: 60,
    broadphaseBandHeight: 64 },
} as const;

// MM-R22 spring bay plunger (cabinet px); tuned visually on the shipped frame.
export const PLUNGER = {
  knob: { x: 877, y: 1112, w: 44, h: 42 },
  spring: { x: 886, y: 1150, w: 26, h: 62 },
  springCompressed: { x: 886, y: 1172, w: 26, h: 40 },
  pressDip: 22,
} as const;
// MM-R8 / MM-R30 coin-burst sprite, centred on the winning pocket's top edge; width = scale * pocket width.
export const COIN_BURST = { scale: 1.5 } as const;
// MM-R42 hit spark sprite size (cabinet px) and frame count.
export const SPARK = { size: 56, frames: 4 } as const;
