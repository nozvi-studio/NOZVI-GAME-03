import { MARBLE_LAYOUT, railOverlapsArt, type LayoutPoint } from './marbleLayout';
export { MARBLE_LAYOUT } from './marbleLayout';

// CustomMain exports only Matter's CommonJS physics modules, without Phaser/DOM boot.
// @ts-expect-error Phaser ships no declaration for this internal JS entry point.
import MatterModule from 'phaser/src/physics/matter-js/CustomMain.js';

// Phaser's legacy Engine declaration omits gravity and types world as a factory.
// Keep the compatibility surface local to this spike; body/composite types are reused.
type PhysicsEngine = {
  world: MatterJS.CompositeType;
  gravity: { y: number };
  detector: { bodies: MatterJS.BodyType[] };
};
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
// Bumper ids are indices into MARBLE_LAYOUT.bumpers, shared with replay renderers.
export type Hit = { frame: number; kind: 'peg' | 'bumper' | 'rail' | 'wall'; id: number };
export interface ShotResult {
  ok: boolean;
  frames: Point[];
  hits: Hit[];
  landedSlot: number | null;
  railClean?: boolean;
  tries: number;
}
export interface ShotOptions { maxTries?: number; maxSteps?: number }

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function buildWorld() {
  const layout = MARBLE_LAYOUT;
  const bodies: MatterJS.BodyType[] = [];
  const obstacles = new Map<MatterJS.BodyType, Omit<Hit, 'frame'>>();
  let id = 0;
  const add = (body: MatterJS.BodyType, kind: Hit['kind'], obstacleId = id++) => {
    bodies.push(body);
    obstacles.set(body, { kind, id: obstacleId });
  };
  const wall = (a: LayoutPoint, b: LayoutPoint, outward = false) => {
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const length = Math.hypot(dx, dy);
    // The contour runs down the left edge: its right-hand normal points outwards.
    const ox = outward ? -dy / length * layout.walls.thickness / 2 : 0;
    const oy = outward ? dx / length * layout.walls.thickness / 2 : 0;
    add(Matter.Bodies.rectangle((a[0] + b[0]) / 2 + ox, (a[1] + b[1]) / 2 + oy,
      length, layout.walls.thickness,
      { isStatic: true, angle: Math.atan2(dy, dx), restitution: layout.walls.restitution }), 'wall');
  };
  const outline = layout.window.outline;
  const bottomY = Math.max(...outline.map(p => p[1]));
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i], b = outline[(i + 1) % outline.length];
    // The mask closes under the window. Physics leaves this edge open to the pockets.
    if (a[1] === bottomY && b[1] === a[1]) continue;
    wall(a, b, true);
  }
  const first = layout.pockets[0], last = layout.pockets[layout.pockets.length - 1];
  const bottom = first.y + first.h;
  const left = first.x, right = last.x + last.w;
  const lower = outline.filter(p => p[1] === bottomY);
  wall(lower[0], [left, first.y], true);
  wall([right, last.y], lower[lower.length - 1], true);
  wall([left, first.y], [left, bottom], true);
  wall([right, bottom], [right, last.y], true);
  wall([left, bottom], [right, bottom], true);
  for (const x of layout.dividerXs) {
    add(Matter.Bodies.rectangle(x, (layout.pocketTopY + bottom) / 2,
      layout.slots.dividerWidth, bottom - layout.pocketTopY,
      { isStatic: true, restitution: layout.walls.restitution }), 'wall');
  }
  for (const [index, bumper] of layout.bumpers.entries()) {
    add(Matter.Bodies.circle(bumper.center[0], bumper.center[1], bumper.radius,
      { isStatic: true, restitution: bumper.restitution }), 'bumper', index);
  }
  for (const [index, [x, y]] of layout.pegs.positions.entries()) {
    add(Matter.Bodies.circle(x, y, layout.pegs.radius,
      { isStatic: true, restitution: layout.pegs.restitution }), 'peg', index);
  }
  // MM-R51 each rail arc is a chain of short static bars with a round cap at both ends; the hit id is the rail index.
  for (const [index, rail] of layout.rails.list.entries()) {
    const steps = Math.max(1, Math.ceil((rail.endDeg - rail.startDeg) / layout.rails.segmentDeg));
    const at = (i: number): LayoutPoint => {
      const a = (rail.startDeg + (rail.endDeg - rail.startDeg) * i / steps) * Math.PI / 180;
      return [rail.center[0] + rail.radius * Math.cos(a), rail.center[1] + rail.radius * Math.sin(a)];
    };
    for (let i = 0; i < steps; i++) {
      const a = at(i), b = at(i + 1);
      add(Matter.Bodies.rectangle((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.5, rail.thickness,
        { isStatic: true, angle: Math.atan2(b[1] - a[1], b[0] - a[0]), restitution: layout.rails.restitution }), 'rail', index);
    }
    for (const end of [at(0), at(steps)]) {
      add(Matter.Bodies.circle(end[0], end[1], rail.thickness / 2, { isStatic: true, restitution: layout.rails.restitution }), 'rail', index);
    }
  }
  // MEC-010: index static AABBs once; each step only scans intersecting horizontal bands.
  const bands = new Map<number, MatterJS.BodyType[]>();
  const order = new Map(bodies.map((body, index) => [body, index]));
  for (const body of bodies) {
    const first = Math.floor(body.bounds.min.y / layout.simulation.broadphaseBandHeight);
    const last = Math.floor(body.bounds.max.y / layout.simulation.broadphaseBandHeight);
    for (let band = first; band <= last; band++) {
      const entries = bands.get(band) ?? [];
      entries.push(body);
      bands.set(band, entries);
    }
  }
  return { bodies, obstacles, bands, order };
}

// MEC-010: immutable static geometry can be reused across synchronous shots.
// Trials clear engine pairs and static contact counters before returning.
let staticWorld: ReturnType<typeof buildWorld> | undefined;

// MM-R51 swept guard (defence in depth behind the 1.5x physics bar): a step that moves the marble centre to the other side of a
// rail arc (inside the arc's angular range) is undone and the velocity component into the rail is reflected, so a soft contact
// can never let the marble pass through a rail.
const railProbe = (rail: (typeof MARBLE_LAYOUT.rails.list)[number], p: Point) => {
  const dx = p.x - rail.center[0], dy = p.y - rail.center[1];
  const deg = Math.atan2(dy, dx) * 180 / Math.PI, r = Math.hypot(dx, dy) || 1;
  return { inRange: deg >= rail.startDeg && deg <= rail.endDeg, d: r - rail.radius, nx: dx / r, ny: dy / r };
};
// Returns the ids (list indexes) of the rails the guard fired on, so the caller can record a rail hit (MM-R51).
function holdRails(marble: MatterJS.BodyType, prev: Point): number[] {
  const fired: number[] = [];
  for (const [index, rail] of MARBLE_LAYOUT.rails.list.entries()) {
    const before = railProbe(rail, prev), now = railProbe(rail, marble.position);
    if (!before.inRange || !now.inRange || Math.sign(before.d) === Math.sign(now.d)) continue;
    fired.push(index);
    const side = Math.sign(before.d) || 1;
    Matter.Body.setPosition(marble, { x: prev.x, y: prev.y });
    const vn = (marble.velocity.x * before.nx + marble.velocity.y * before.ny) * side;
    const k = vn < 0 ? (1 + MARBLE_LAYOUT.rails.restitution) * vn * side : 0;
    Matter.Body.setVelocity(marble, { x: marble.velocity.x - k * before.nx, y: marble.velocity.y - k * before.ny });
  }
  return fired;
}

function runTrial(engine: PhysicsEngine, world: ReturnType<typeof buildWorld>, random: () => number, maxSteps: number): Omit<ShotResult, 'ok' | 'tries'> {
  const layout = MARBLE_LAYOUT;
  const marble = Matter.Bodies.circle(...layout.launch.mouth, layout.marble.radius, layout.marble);
  Matter.Composite.add(engine.world, marble);
  const speed = layout.launch.speedMin + random() * (layout.launch.speedMax - layout.launch.speedMin);
  const angle = (layout.launch.angleMin + random() * (layout.launch.angleMax - layout.launch.angleMin)) * Math.PI / 180;
  Matter.Body.setVelocity(marble, { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed });
  const frames: Point[] = [{ x: marble.position.x, y: marble.position.y }];
  const hits: Hit[] = [];
  const lastRailFrame = new Map<number, number>();
  let frame = 0, stalled = 0, landedSlot: number | null = null;
  const onCollision = (event: CollisionEvent) => {
    for (const pair of event.pairs) {
      const other = pair.bodyA === marble ? pair.bodyB : pair.bodyB === marble ? pair.bodyA : null;
      const obstacle = other && world.obstacles.get(other);
      if (!obstacle) continue;
      // MM-R51 a rail is many bars: report one hit per rail until the marble has been clear of it for the debounce window.
      if (obstacle.kind === 'rail') {
        const last = lastRailFrame.get(obstacle.id);
        lastRailFrame.set(obstacle.id, frame);
        if (last !== undefined && frame - last <= layout.rails.hitDebounceFrames) continue;
      }
      hits.push({ frame, ...obstacle });
    }
  };
  // MEC-010: one dynamic body, static cabinet. Cull exact integrated AABBs before
  // Matter's detector; static-static pairs and static integration have no effect.
  // Keep Matter's narrow phase, contact solver and collision ordering unchanged.
  const candidates: MatterJS.BodyType[] = [];
  const beforeSolve = () => {
    candidates.length = 0;
    const a = marble.bounds;
    const firstBand = Math.floor(a.min.y / layout.simulation.broadphaseBandHeight);
    const lastBand = Math.floor(a.max.y / layout.simulation.broadphaseBandHeight);
    for (let band = firstBand; band <= lastBand; band++) {
      for (const body of world.bands.get(band) ?? []) {
        const b = body.bounds;
        if (a.min.x <= b.max.x && a.max.x >= b.min.x && a.min.y <= b.max.y && a.max.y >= b.min.y
          && !candidates.includes(body)) candidates.push(body);
      }
    }
    // Preserve the original static order even when the marble spans multiple bands.
    candidates.sort((a, b) => world.order.get(a)! - world.order.get(b)!);
    candidates.push(marble);
    engine.detector.bodies = candidates;
  };
  Matter.Events.on(engine, 'beforeSolve', beforeSolve);
  Matter.Events.on(engine, 'collisionStart', onCollision);
  // Only gravity and collisions act after the one initial velocity assignment.
  for (frame = 1; frame < maxSteps; frame++) {
    Matter.Engine.update(engine, layout.simulation.timestepMs);
    for (const id of holdRails(marble, frames[frames.length - 1])) {
      // MM-R51 the guard counts as a rail hit (same debounce as a Matter contact)
      const last = lastRailFrame.get(id);
      lastRailFrame.set(id, frame);
      if (last === undefined || frame - last > layout.rails.hitDebounceFrames) hits.push({ frame, kind: 'rail', id });
    }
    // Static bodies are outside the integration composite, so reset their contact counters here.
    for (const body of candidates) if (body.isStatic) body.totalContacts = 0;
    const { x, y } = marble.position;
    frames.push({ x, y });
    if (y >= layout.pocketTopY) {
      const radius = layout.marble.radius;
      landedSlot = layout.pockets.findIndex(pocket => y >= pocket.y + radius
        && y <= pocket.y + pocket.h - radius && x >= pocket.x + radius && x <= pocket.x + pocket.w - radius);
      if (landedSlot !== -1) break;
      landedSlot = null;
    }
    stalled = marble.speed < layout.simulation.stallSpeed ? stalled + 1 : 0;
    if (stalled >= layout.simulation.stallSteps) break;
  }
  Matter.Events.off(engine, 'beforeSolve', beforeSolve);
  Matter.Events.off(engine, 'collisionStart', onCollision);
  Matter.Composite.remove(engine.world, marble);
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
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.gravity.y = MARBLE_LAYOUT.simulation.gravity;
  const world = staticWorld ??= buildWorld();
  let result: ShotResult;
  for (let tries = 1; ; tries++) {
    const trial = runTrial(engine, world, random, maxSteps);
    // MM-R51 a trial that buries the marble in the drawn rail art is a miss.
    const railClean = !railOverlapsArt(trial.frames);
    result = { ...trial, tries, railClean, ok: trial.landedSlot === targetSlot && railClean };
    if (result.ok || tries === maxTries) {
      Matter.Composite.clear(engine.world, false);
      return result;
    }
  }
}
