/** MEC-010 / MM-R23, R30: cabinet-space geometry shared by simulation and replay.
 * Measurements: docs/design/marble-machine/v1/cut2/{geometry,lane-path}.json.
 * The lane is outside the window; headless physics starts at its gate mouth.
 */
export type LayoutPoint = readonly [x: number, y: number];
export interface LayoutRect { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export interface LayoutArc {
  readonly center: LayoutPoint;
  readonly radius: number;
  /** Radians in canvas coordinates (positive y points down). */
  readonly startAngle: number;
  readonly endAngle: number;
  readonly thickness: number;
  readonly segments: number;
}
export interface BarSegment {
  readonly center: LayoutPoint;
  readonly length: number;
  readonly thickness: number;
  readonly angle: number;
}

export const CANVAS_SIZE = { width: 1019, height: 1544 } as const;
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
export const POCKET_RECTS: readonly LayoutRect[] = [
  {x: 158, y: 1112, w: 120, h: 122},
  {x: 311, y: 1112, w: 103, h: 122},
  {x: 448, y: 1112, w: 111, h: 122},
  {x: 591, y: 1112, w: 104, h: 122},
  {x: 725, y: 1112, w: 117, h: 122},
];
export const DIVIDER_XS: readonly number[] = [294, 431, 574, 709];
export const POCKET_TOP_Y = 1086;
export const GATE_MOUTH: LayoutPoint = [733, 349];
export const GATE_DIRECTION: LayoutPoint = [-0.64985, 0.76006];
export const MARBLE_RADIUS = 14;
export const LANE_CENTRELINE: readonly LayoutPoint[] = [
  [899.25, 1098.0], [899.2, 1075.12], [898.89, 1052.24], [898.66, 1029.36],
  [898.53, 1006.47], [898.53, 983.59], [898.37, 960.71], [898.12, 937.83],
  [897.92, 914.95], [897.74, 892.07], [897.6, 869.18], [897.49, 846.3],
  [897.42, 823.42], [897.37, 800.54], [897.33, 777.66], [897.27, 754.77],
  [897.17, 731.89], [897.05, 709.01], [896.91, 686.13], [896.8, 663.24],
  [896.73, 640.36], [896.74, 617.48], [896.77, 594.6], [896.73, 571.71],
  [896.49, 548.83], [895.54, 525.97], [892.8, 503.26], [888.2, 480.85],
  [882.37, 458.73], [874.92, 437.1], [866.24, 415.93], [856.23, 395.36],
  [844.35, 375.81], [831.18, 357.12], [816.0, 340.0], [803.69, 326.3],
  [789.83, 314.25], [772.49, 311.01], [757.47, 321.49], [744.97, 335.0],
  [733.0, 349.0],
];
export const BOARD_CENTER_X = WINDOW_BBOX.x + WINDOW_BBOX.w / 2;
// MEC-010: a top-heavy hex/diamond field, thinning below the paired bumpers.
// Mirror about x=498; peg edges retain >=50 px polygon clearance.
export const PEG_POSITIONS: readonly LayoutPoint[] = [
  [498, 335],
  [350, 400], [424, 400], [498, 400], [572, 400], [646, 400],
  [333, 465], [399, 465], [465, 465], [531, 465], [597, 465], [663, 465],
  [424, 540], [498, 540], [572, 540],
  [293, 610], [375, 610], [457, 610], [539, 610], [621, 610], [703, 610],
  [334, 682], [416, 682], [498, 682], [580, 682], [662, 682],
  [290, 860], [706, 860],
  [365, 950], [631, 950],
];
export const BUMPERS = [
  { kind: 'mango', center: [300, 520], radius: 44, restitution: 1.1 },
  { kind: 'coconut', center: [696, 520], radius: 44, restitution: 1.1 },
] as const;
// Upper convex shoulders: ~119 px long, ~45 px clear gap after thickness.
// Lower smile: 170 px chord. Keep the sides open for all five natural outcomes.
export const DEFLECTOR_ARCS: readonly LayoutArc[] = [
  { center: [498, 900], radius: 170, startAngle: -140 * Math.PI / 180,
    endAngle: -100 * Math.PI / 180, thickness: 14, segments: 12 },
  { center: [498, 900], radius: 170, startAngle: -80 * Math.PI / 180,
    endAngle: -40 * Math.PI / 180, thickness: 14, segments: 12 },
  { center: [498, 700], radius: 170, startAngle: Math.PI / 3,
    endAngle: 2 * Math.PI / 3, thickness: 14, segments: 16 },
];

// MEC-010: tessellate each circular arc into overlapping short static rectangles.
export function barSegments(arc: LayoutArc): BarSegment[] {
  return Array.from({ length: arc.segments }, (_, index) => {
    const angleA = arc.startAngle + (arc.endAngle - arc.startAngle) * index / arc.segments;
    const angleB = arc.startAngle + (arc.endAngle - arc.startAngle) * (index + 1) / arc.segments;
    const a = [arc.center[0] + arc.radius * Math.cos(angleA), arc.center[1] + arc.radius * Math.sin(angleA)];
    const b = [arc.center[0] + arc.radius * Math.cos(angleB), arc.center[1] + arc.radius * Math.sin(angleB)];
    return {
      center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      // Tangent overlap covers the tiny outside corner of adjacent rectangles.
      length: Math.hypot(b[0] - a[0], b[1] - a[1]) + arc.thickness * Math.tan(Math.abs(angleB - angleA) / 2),
      angle: Math.atan2(b[1] - a[1], b[0] - a[0]), thickness: arc.thickness,
    };
  });
}
export const BAR_SEGMENTS: readonly BarSegment[] = DEFLECTOR_ARCS.flatMap(barSegments);
// Matter velocity units: pixels per 1/60 s; rotate the measured gate vector by this jitter.
// The full cone remains downward-left (base angle ~130.53 degrees).
export const LAUNCH_JITTER = { speedMin: 8, speedMax: 24, angleMin: -30, angleMax: 30 } as const;

export const MARBLE_LAYOUT = {
  canvas: CANVAS_SIZE,
  window: { bbox: WINDOW_BBOX, outline: WINDOW_OUTLINE },
  pockets: POCKET_RECTS,
  dividerXs: DIVIDER_XS,
  pocketTopY: POCKET_TOP_Y,
  slots: { count: POCKET_RECTS.length, dividerWidth: 8 },
  walls: { thickness: 16, restitution: 0.65 },
  marble: { radius: MARBLE_RADIUS, restitution: 0.65, friction: 0, frictionAir: 0.001, frictionStatic: 0 },
  pegs: { positions: PEG_POSITIONS, radius: 7, wallMargin: 50, restitution: 0.8 },
  bumpers: BUMPERS,
  bars: { arcs: DEFLECTOR_ARCS, segments: BAR_SEGMENTS, restitution: 0.8 },
  lane: LANE_CENTRELINE,
  launch: { mouth: GATE_MOUTH, direction: GATE_DIRECTION, gateClearance: MARBLE_RADIUS * 2, ...LAUNCH_JITTER },
  simulation: { timestepMs: 1000 / 60, maxSteps: 360, maxTries: 200, gravity: 1.4, stallSpeed: 0.15, stallSteps: 60,
    broadphaseBandHeight: 64 },
} as const;
