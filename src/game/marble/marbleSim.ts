// CustomMain exports only Matter's CommonJS physics modules, without Phaser/DOM boot.
// @ts-expect-error Phaser ships no declaration for this internal JS entry point.
import MatterModule from 'phaser/src/physics/matter-js/CustomMain.js';

// Phaser's legacy Engine declaration omits gravity and types world as a factory.
// Keep the compatibility surface local to this spike; body/composite types are reused.
type PhysicsEngine = { world: MatterJS.CompositeType; gravity: { y: number } };
type CollisionEvent = { pairs: { bodyA: MatterJS.BodyType; bodyB: MatterJS.BodyType }[] };
const Matter = MatterModule as Pick<typeof import('matter'), 'Bodies' | 'Body' | 'Composite'> & {
  Engine: {
    create(options: { enableSleeping: boolean }): PhysicsEngine;
    update(engine: PhysicsEngine, delta: number): void;
    clear(engine: PhysicsEngine): void;
  };
  Events: {
    on(engine: PhysicsEngine, name: string, callback: (event: CollisionEvent) => void): void;
    off(engine: PhysicsEngine, name: string, callback: (event: CollisionEvent) => void): void;
  };
};

export type PrizeSlot = 0 | 1 | 2 | 3 | 4;
type Point = { x: number; y: number };
type Hit = { frame: number; kind: 'peg' | 'bumper' | 'wall'; id: number };
export interface ShotResult {
  ok: boolean;
  frames: Point[];
  hits: Hit[];
  landedSlot: number | null;
  tries: number;
}
export interface ShotOptions { maxTries?: number; maxSteps?: number }

/** Throwaway MEC-010 feasibility layout, in the 1024 x 1536 cabinet coordinates. */
export const MARBLE_LAYOUT = {
  canvas: { width: 1024, height: 1536 },
  // Pillow: opaque white (>240 RGB/alpha) scanline extrema of cut/window-mask.png.
  // Follow the arch and straight sides; omit the mask's rounded bottom closure.
  window: {
    left: [
      [191, 1020], [191, 600], [191, 570], [193, 540], [197, 510],
      [205, 480], [216, 450], [230, 420], [242, 400], [256, 380],
      [272, 360], [291, 340], [313, 320], [339, 300], [373, 280],
      [420, 260], [467, 250],
    ],
    right: [
      [554, 250], [601, 260], [648, 280], [681, 300], [707, 320],
      [730, 340], [748, 360], [764, 380], [778, 400], [790, 420],
      [804, 450], [815, 480], [823, 510], [828, 540], [829, 570],
      [830, 600], [830, 1020],
    ],
  },
  walls: { thickness: 16, restitution: 0.65 },
  slots: { left: 180, right: 845, top: 1050, bottom: 1200, count: 5, dividerWidth: 8, landingY: 1170 },
  marble: { radius: 20, restitution: 0.65, friction: 0, frictionAir: 0.001, frictionStatic: 0 },
  pegs: { radius: 7, rows: 7, columns: 7, centerX: 510.5, startY: 470, rowSpacing: 78, spacingX: 80, wallMargin: 60, restitution: 0.8 },
  bumpers: { centers: [[420, 620], [610, 620]], radius: 48, restitution: 1.1, pegClearance: 12 },
  launch: { x: 770, y: 402, mouthTop: 380, mouthBottom: 450, speedMin: 7, speedMax: 18, angleMin: 115, angleMax: 170 },
  simulation: { timestepMs: 1000 / 60, maxSteps: 360, maxTries: 200, gravity: 1.4, stallSpeed: 0.15, stallSteps: 60 },
} as const;

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function buildWorld(engine: PhysicsEngine) {
  const layout = MARBLE_LAYOUT;
  const bodies: MatterJS.BodyType[] = [];
  const obstacles = new Map<MatterJS.BodyType, Omit<Hit, 'frame'>>();
  let id = 0;
  const add = (body: MatterJS.BodyType, kind: Hit['kind']) => {
    bodies.push(body);
    obstacles.set(body, { kind, id: id++ });
  };
  const wall = (a: readonly number[], b: readonly number[]) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    add(Matter.Bodies.rectangle((a[0] + b[0]) / 2, (a[1] + b[1]) / 2,
      Math.hypot(dx, dy) + layout.walls.thickness, layout.walls.thickness,
      { isStatic: true, angle: Math.atan2(dy, dx), restitution: layout.walls.restitution }), 'wall');
  };
  const outline: readonly (readonly number[])[] = [...layout.window.left, ...layout.window.right];
  // Offset walls outward so the sampled white edge remains the inner surface.
  for (let i = 1; i < outline.length; i++) {
    const a = outline[i - 1], b = outline[i];
    // The lane mouth opens through the right arch: avoid spawning into a solid wall.
    if (a[0] > layout.pegs.centerX && a[1] >= layout.launch.mouthTop && b[1] <= layout.launch.mouthBottom) continue;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ox = (b[1] - a[1]) / length * layout.walls.thickness / 2;
    const oy = -(b[0] - a[0]) / length * layout.walls.thickness / 2;
    wall([a[0] + ox, a[1] + oy], [b[0] + ox, b[1] + oy]);
  }
  const slots = layout.slots;
  wall(layout.window.left[0], [slots.left, slots.top]);
  wall(layout.window.right[layout.window.right.length - 1], [slots.right, slots.top]);
  wall([slots.left, slots.top], [slots.left, slots.bottom]);
  wall([slots.right, slots.top], [slots.right, slots.bottom]);
  wall([slots.left, slots.bottom], [slots.right, slots.bottom]);
  const slotWidth = (slots.right - slots.left) / slots.count;
  for (let i = 1; i < slots.count; i++) {
    add(Matter.Bodies.rectangle(slots.left + slotWidth * i, (slots.top + slots.bottom) / 2,
      slots.dividerWidth, slots.bottom - slots.top,
      { isStatic: true, restitution: layout.walls.restitution }), 'wall');
  }
  for (const [x, y] of layout.bumpers.centers) {
    add(Matter.Bodies.circle(x, y, layout.bumpers.radius,
      { isStatic: true, restitution: layout.bumpers.restitution }), 'bumper');
  }
  const pegs = layout.pegs;
  for (let row = 0; row < pegs.rows; row++) {
    const columns = pegs.columns - row % 2;
    for (let column = 0; column < columns; column++) {
      const x = pegs.centerX + (column - (columns - 1) / 2) * pegs.spacingX;
      const y = pegs.startY + row * pegs.rowSpacing;
      if (layout.bumpers.centers.some(([bx, by]) => Math.hypot(x - bx, y - by)
        < layout.bumpers.radius + pegs.radius + layout.bumpers.pegClearance)) continue;
      // Keep each peg's centre at least wallMargin inside the sampled arch.
      const boundary = layout.window.left.find((point) => point[1] <= y);
      if (boundary && x < boundary[0] + pegs.wallMargin) continue;
      const rightBoundary = [...layout.window.right].reverse().find(point => point[1] <= y);
      if (rightBoundary && x > rightBoundary[0] - pegs.wallMargin) continue;
      add(Matter.Bodies.circle(x, y, pegs.radius,
        { isStatic: true, restitution: pegs.restitution }), 'peg');
    }
  }
  for (const body of bodies) Matter.Composite.add(engine.world, body);
  return obstacles;
}

function runTrial(random: () => number, maxSteps: number): Omit<ShotResult, 'ok' | 'tries'> {
  const layout = MARBLE_LAYOUT;
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.gravity.y = layout.simulation.gravity;
  const obstacles = buildWorld(engine);
  const marble = Matter.Bodies.circle(layout.launch.x, layout.launch.y, layout.marble.radius, layout.marble);
  Matter.Composite.add(engine.world, marble);
  const speed = layout.launch.speedMin + random() * (layout.launch.speedMax - layout.launch.speedMin);
  const angle = (layout.launch.angleMin + random() * (layout.launch.angleMax - layout.launch.angleMin)) * Math.PI / 180;
  Matter.Body.setVelocity(marble, { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed });
  const frames: Point[] = [{ x: marble.position.x, y: marble.position.y }];
  const hits: Hit[] = [];
  let frame = 0, stalled = 0, landedSlot: number | null = null;
  const onCollision = (event: CollisionEvent) => {
    for (const pair of event.pairs) {
      const other = pair.bodyA === marble ? pair.bodyB : pair.bodyB === marble ? pair.bodyA : null;
      const obstacle = other && obstacles.get(other);
      if (obstacle) hits.push({ frame, ...obstacle });
    }
  };
  Matter.Events.on(engine, 'collisionStart', onCollision);
  // Only gravity and collisions act after the one initial velocity assignment.
  for (frame = 1; frame < maxSteps; frame++) {
    Matter.Engine.update(engine, layout.simulation.timestepMs);
    const { x, y } = marble.position;
    frames.push({ x, y });
    const slots = layout.slots;
    if (y >= slots.landingY && y <= slots.bottom - layout.marble.radius) {
      const width = (slots.right - slots.left) / slots.count;
      const slot = Math.floor((x - slots.left) / width);
      const clearance = layout.marble.radius + slots.dividerWidth / 2;
      if (slot >= 0 && slot < slots.count && x > slots.left + slot * width + clearance
        && x < slots.left + (slot + 1) * width - clearance) {
        landedSlot = slot;
        break;
      }
    }
    stalled = marble.speed < layout.simulation.stallSpeed ? stalled + 1 : 0;
    if (stalled >= layout.simulation.stallSteps) break;
  }
  Matter.Events.off(engine, 'collisionStart', onCollision);
  Matter.Composite.clear(engine.world, false);
  Matter.Engine.clear(engine);
  return { frames, hits, landedSlot };
}

// MEC-010: outcome-first rejection sampling; the target never enters the physics trial.
export function simulateShot(targetSlot: PrizeSlot, seed: number, opts: ShotOptions = {}): ShotResult {
  if (!Number.isInteger(targetSlot) || targetSlot < 0 || targetSlot >= MARBLE_LAYOUT.slots.count
    || !Number.isFinite(seed)) throw new RangeError('Invalid slot or seed');
  const maxTries = opts.maxTries ?? MARBLE_LAYOUT.simulation.maxTries;
  const maxSteps = opts.maxSteps ?? MARBLE_LAYOUT.simulation.maxSteps;
  if (!Number.isInteger(maxTries) || maxTries < 1 || maxTries > MARBLE_LAYOUT.simulation.maxTries
    || !Number.isInteger(maxSteps) || maxSteps < 1 || maxSteps > MARBLE_LAYOUT.simulation.maxSteps) {
    throw new RangeError('Shot budgets must be positive integers within the simulation caps');
  }
  const random = mulberry32(seed);
  let result: ShotResult;
  for (let tries = 1; ; tries++) {
    const trial = runTrial(random, maxSteps);
    result = { ...trial, tries, ok: trial.landedSlot === targetSlot };
    if (result.ok || tries === maxTries) return result;
  }
}
