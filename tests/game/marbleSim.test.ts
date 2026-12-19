import { describe, expect, it } from 'vitest';
import { Console } from 'node:console';
import { simulateShot, type PrizeSlot } from '../../src/game/marble/marbleSim';
import { LAUNCH_TABLE } from '../../src/game/marble/launchTable';
import { BOARD_CENTER_X, LAUNCH_RANGE, MARBLE_LAYOUT, RAILS, railOverlapsArt, type LayoutPoint } from '../../src/game/marble/marbleLayout';

const DEFAULT_SEEDS_PER_SLOT = 200;
// Full measurement: $env:MARBLE_SIM_SEEDS=1000; npx vitest run ...
const SEEDS_PER_SLOT = Number(process.env.MARBLE_SIM_SEEDS ?? DEFAULT_SEEDS_PER_SLOT);
if (!Number.isInteger(SEEDS_PER_SLOT) || SEEDS_PER_SLOT < 1) throw new RangeError('Invalid MARBLE_SIM_SEEDS');
const MEASUREMENT_TIMEOUT_MS = 120_000;

// Write statistics directly to the worker streams, independent of console interception.
const statsConsole = new Console(process.stdout, process.stderr);

// Independent ray crossing and point-to-edge distances also check whole obstacle disks.
function inside(point: LayoutPoint): boolean {
  const [x, y] = point;
  const polygon = MARBLE_LAYOUT.window.outline;
  let contained = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i], [bx, by] = polygon[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) contained = !contained;
  }
  return contained;
}
function edgeDistance(point: LayoutPoint): number {
  return Math.min(...MARBLE_LAYOUT.window.outline.map((a, i, polygon) => {
    const b = polygon[(i + 1) % polygon.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(point[0] - a[0] - t * dx, point[1] - a[1] - t * dy);
  }));
}

describe('MEC-010 headless passive marble spike', () => {
  it('MEC-010 contains the mirrored pegs and paired bumpers with marble-sized clearances', () => {
    const diameter = 2 * MARBLE_LAYOUT.marble.radius;
    const pegs = MARBLE_LAYOUT.pegs;
    expect(MARBLE_LAYOUT.marble.radius).toBe(14);
    expect(pegs.radius).toBe(12);
    expect(pegs.positions.length).toBeGreaterThanOrEqual(40); // MM-R51 denser field
    expect(pegs.positions.length).toBeLessThanOrEqual(45);
    for (const [i, point] of pegs.positions.entries()) {
      expect(inside(point)).toBe(true);
      expect(edgeDistance(point) - pegs.radius).toBeGreaterThanOrEqual(diameter);
      expect(pegs.positions).toContainEqual([2 * 498 - point[0], point[1]]);
      for (const other of pegs.positions.slice(i + 1)) {
        expect(Math.hypot(point[0] - other[0], point[1] - other[1]) - 2 * pegs.radius)
          .toBeGreaterThanOrEqual(1.5 * diameter);
      }
    }
    expect(MARBLE_LAYOUT.bumpers.map(bumper => bumper.kind)).toEqual(['mango', 'coconut']);
    expect(MARBLE_LAYOUT.bumpers.map(bumper => bumper.center)).toEqual([[296, 582], [700, 582]]);
    for (const bumper of MARBLE_LAYOUT.bumpers) {
      expect(bumper.radius).toBe(56);
      expect(inside(bumper.center)).toBe(true);
      expect(edgeDistance(bumper.center) - bumper.radius).toBeGreaterThanOrEqual(diameter);
      for (const point of pegs.positions) {
        expect(Math.hypot(point[0] - bumper.center[0], point[1] - bumper.center[1]) - bumper.radius - pegs.radius)
          .toBeGreaterThanOrEqual(1.2 * diameter);
      }
    }
    // Black mask pixel between the arch shoulder and the gate lip: preserve the concavity.
    expect(inside([725, 329])).toBe(false);
    expect(inside(MARBLE_LAYOUT.launch.mouth)).toBe(true);
    expect(edgeDistance(MARBLE_LAYOUT.launch.mouth)).toBeGreaterThanOrEqual(MARBLE_LAYOUT.marble.radius);
  });

  // MM-R51 distance from a point to the rail's arc centreline (arc clamped to its end points).
  const railDistance = (point: LayoutPoint, rail: (typeof RAILS)[number]): number => {
    let best = Infinity;
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const a = (rail.startDeg + (rail.endDeg - rail.startDeg) * i / steps) * Math.PI / 180;
      best = Math.min(best, Math.hypot(point[0] - rail.center[0] - rail.radius * Math.cos(a), point[1] - rail.center[1] - rail.radius * Math.sin(a)));
    }
    return best;
  };
  it('MM-R51 rails are mirrored and keep MM-R23 gaps to pegs, bumpers and the walls', () => {
    const diameter = 2 * MARBLE_LAYOUT.marble.radius;
    expect(RAILS).toHaveLength(2);
    const [left, right] = RAILS;
    expect(left.mirrored).toBe(false);
    expect(right.mirrored).toBe(true);
    expect(right.center[0]).toBeCloseTo(2 * BOARD_CENTER_X - left.center[0]);
    expect(right.center[1]).toBeCloseTo(left.center[1]);
    expect(right.art.x + right.art.w / 2).toBeCloseTo(2 * BOARD_CENTER_X - (left.art.x + left.art.w / 2));
    for (const rail of RAILS) {
      const half = rail.thickness / 2;
      for (const point of MARBLE_LAYOUT.pegs.positions) {
        expect(railDistance(point, rail) - half - MARBLE_LAYOUT.pegs.radius).toBeGreaterThanOrEqual(1.2 * diameter);
      }
      for (const bumper of MARBLE_LAYOUT.bumpers) {
        expect(railDistance(bumper.center, rail) - half - bumper.radius).toBeGreaterThanOrEqual(1.2 * diameter);
      }
      for (let i = 0; i <= 40; i++) {
        const a = (rail.startDeg + (rail.endDeg - rail.startDeg) * i / 40) * Math.PI / 180;
        const point: LayoutPoint = [rail.center[0] + rail.radius * Math.cos(a), rail.center[1] + rail.radius * Math.sin(a)];
        expect(inside(point)).toBe(true);
        expect(edgeDistance(point) - half).toBeGreaterThanOrEqual(1.2 * diameter);
      }
    }
    // The pegs themselves stay exactly mirrored about the board centre.
    for (const point of MARBLE_LAYOUT.pegs.positions) expect(MARBLE_LAYOUT.pegs.positions).toContainEqual([2 * BOARD_CENTER_X - point[0], point[1]]);
  });

  // MM-R51 the board baseline (25 pegs, no rails) had a median of 6 peg/bumper contacts and 534 of 2000 outer-pocket shots
  // (pockets 0 and 4) with fewer than 3 contacts; the denser board with rails must stay clearly above / below that.
  it('MM-R51 bounces are less predictable: more contacts, few direct swoops into the outer pockets', () => {
    const SWOOP_CONTACTS = 3, all: number[] = [];
    let swoops = 0, outer = 0, railHits = 0, zeroContactOuter = 0;
    for (const slot of [0, 1, 2, 3, 4] as const) {
      for (let seed = 0; seed < 200; seed++) {
        const r = simulateShot(slot, seed);
        const contacts = r.hits.filter(h => h.kind !== 'wall').length;
        all.push(contacts);
        railHits += r.hits.filter(h => h.kind === 'rail').length;
        if (slot === 0 || slot === 4) { outer++; if (contacts < SWOOP_CONTACTS) swoops++; if (contacts === 0) zeroContactOuter++; }
      }
    }
    all.sort((a, b) => a - b);
    const median = all[Math.floor(all.length / 2)];
    statsConsole.log(`MM-R51 median contacts=${median} direct swoops=${swoops}/${outer} rail hits=${railHits}`);
    expect(median).toBeGreaterThanOrEqual(10);
    expect(swoops / outer).toBeLessThan(0.03);
    expect(railHits).toBeGreaterThan(0);
    expect(zeroContactOuter).toBe(0); // no outer-pocket shot with zero peg / rail / bumper contacts
  }, MEASUREMENT_TIMEOUT_MS);

  // MM-R51 no marble tunnels through a rail: over every launch-table seed and plain seeds per slot, the marble centre never
  // changes side of a rail arc (inside its angular range) between consecutive frames.
  const RAIL_SEEDS_PLAIN = 200;
  let minDepth = Infinity;
  let insideBarFrames = 0;
  const railCrossings = (frames: readonly { x: number; y: number }[]): string[] => {
    const found: string[] = [];
    for (const [index, rail] of RAILS.entries()) {
      const lo = Math.min(rail.startDeg, rail.endDeg), hi = Math.max(rail.startDeg, rail.endDeg);
      const probe = (p: { x: number; y: number }) => {
        const deg = Math.atan2(p.y - rail.center[1], p.x - rail.center[0]) * 180 / Math.PI;
        return { inRange: deg >= lo && deg <= hi, d: Math.hypot(p.x - rail.center[0], p.y - rail.center[1]) - rail.radius };
      };
      let prev = probe(frames[0]);
      for (let f = 1; f < frames.length; f++) {
        const cur = probe(frames[f]);
        if (cur.inRange) minDepth = Math.min(minDepth, Math.abs(cur.d)); if (cur.inRange && Math.abs(cur.d) < rail.thickness / 2) insideBarFrames++; // advisory (MM-R51): logged, not a problem
        if (prev.inRange && cur.inRange && Math.sign(prev.d) !== Math.sign(cur.d)) found.push(`rail ${index} frame ${f} crossed (${prev.d.toFixed(1)} -> ${cur.d.toFixed(1)})`);
        prev = cur;
      }
    }
    return found;
  };
  it('MM-R51 the marble never passes through a rail (launch-table seeds and plain seeds)', () => {
    const problems: string[] = [];
    let shots = 0, overlaps = 0;
    for (let slot = 0; slot < 5; slot++) {
      for (const seed of LAUNCH_TABLE[slot]) {
        shots++;
        const shot = simulateShot(slot as PrizeSlot, seed);
        if (railOverlapsArt(shot.frames)) overlaps++;
        for (const p of railCrossings(shot.frames)) problems.push(`table slot ${slot} seed ${seed}: ${p}`);
      }
      for (let seed = 0; seed < RAIL_SEEDS_PLAIN; seed++) {
        shots++;
        const shot = simulateShot(slot as PrizeSlot, seed);
        if (railOverlapsArt(shot.frames)) overlaps++;
        for (const p of railCrossings(shot.frames)) problems.push(`plain slot ${slot} seed ${seed}: ${p}`);
      }
    }
    statsConsole.log(`MM-R51 rail crossings: ${problems.length} problems over ${shots} shots, drawn-rail overlaps ${overlaps}, min centre-to-centreline ${minDepth.toFixed(1)}, frames with centre inside the bar ${insideBarFrames}`);
    // Matter's soft contacts still let the centre sink into the physics bar (logged above, never past the centreline), so the
    // hard assertion is the side change; the swept guard in marbleSim.ts and the 1.5x bar keep that at zero.
    expect(problems.filter(p => p.includes('crossed'))).toEqual([]);
    expect(overlaps, 'accepted shots that bury the marble in the drawn rail').toBe(0);
  }, MEASUREMENT_TIMEOUT_MS * 3);

  it('MM-R51 rail hit ids are indices into RAILS', () => {
    for (let seed = 0; seed < 60; seed++) {
      for (const h of simulateShot(2, seed).hits.filter(x => x.kind === 'rail')) {
        expect(h.id).toBeGreaterThanOrEqual(0);
        expect(h.id).toBeLessThan(RAILS.length);
      }
    }
  });

  it('MM-R50 launches from the mouth left of the star within the down-left angle and speed ranges', () => {
    expect(MARBLE_LAYOUT.launch.mouth).toEqual([680, 322]);
    expect(LAUNCH_RANGE.angleMin).toBeGreaterThan(90);
    expect(LAUNCH_RANGE.angleMax).toBeLessThan(180);
    expect(MARBLE_LAYOUT.launch.speedMin).toBe(14);
    expect(MARBLE_LAYOUT.launch.speedMax).toBe(24);
    for (let seed = 0; seed < 30; seed++) {
      const { frames } = simulateShot(0, seed, { maxSteps: 2, maxTries: 1 });
      const dx = frames[1].x - frames[0].x;
      // Remove the first gravity increment to recover the initial launch angle.
      const dy = frames[1].y - frames[0].y - MARBLE_LAYOUT.simulation.gravity * (1000 / 60) ** 2 * 0.001;
      const angle = Math.atan2(dy, dx) * 180 / Math.PI;
      expect(angle).toBeGreaterThanOrEqual(LAUNCH_RANGE.angleMin);
      expect(angle).toBeLessThanOrEqual(LAUNCH_RANGE.angleMax);
    }
  });

  // MM-R50 no accepted shot touches a wall in its first EARLY_WALL_FRAMES frames: the mouth sits 14 px inside the
  // window outline left of the star, so the marble falls into the board with a clear start.
  const EARLY_WALL_FRAMES = 3;
  it('MM-R50 accepted shots do not touch a wall in the first frames after launch', () => {
    let grazes = 0;
    for (const slot of [0, 1, 2, 3, 4] as const) {
      for (let seed = 0; seed < 200; seed++) {
        const r = simulateShot(slot, seed);
        if (r.hits.some(h => h.kind === 'wall' && h.frame <= EARLY_WALL_FRAMES)) grazes++;
      }
    }
    statsConsole.log(`MM-R50 early wall grazes=${grazes}/1000`);
    expect(grazes).toBe(0);
  }, MEASUREMENT_TIMEOUT_MS);

  for (const slot of [0, 1, 2, 3, 4] as const) {
    it(`MEC-010 reaches slot ${slot} for ${SEEDS_PER_SLOT} seeds within the caps`, () => {
      const started = performance.now();
      const results = Array.from({ length: SEEDS_PER_SLOT }, (_, seed) => simulateShot(slot, seed));
      const tries = results.map(result => result.tries).sort((a, b) => a - b);
      const mean = tries.reduce((sum, value) => sum + value, 0) / tries.length;
      const p95 = tries[Math.ceil(tries.length * 0.95) - 1];
      const success = results.filter(r => r.ok).length;
      statsConsole.log(`MEC-010 slot=${slot} success=${success}/${SEEDS_PER_SLOT} (${(success / SEEDS_PER_SLOT * 100).toFixed(2)}%) mean=${mean.toFixed(3)} p95=${p95} max=${tries[tries.length - 1]} elapsed=${((performance.now() - started) / 1000).toFixed(3)}s`);
      expect(success).toBe(SEEDS_PER_SLOT);
      expect(p95).toBeLessThanOrEqual(200);
      for (const result of results) {
        expect(result.ok).toBe(true);
        expect(result.landedSlot).toBe(slot);
        expect(result.tries).toBeGreaterThanOrEqual(1);
        expect(result.tries).toBeLessThanOrEqual(200);
        expect(result.frames.length).toBeGreaterThan(1);
        expect(result.frames.length).toBeLessThanOrEqual(360);
        expect(result.frames[0]).toEqual({ x: MARBLE_LAYOUT.launch.mouth[0], y: MARBLE_LAYOUT.launch.mouth[1] });
        const last = result.frames[result.frames.length - 1];
        const pocket = MARBLE_LAYOUT.pockets[slot];
        expect(last.y).toBeGreaterThanOrEqual(pocket.y + MARBLE_LAYOUT.marble.radius);
        expect(last.y).toBeLessThanOrEqual(pocket.y + pocket.h - MARBLE_LAYOUT.marble.radius);
        expect(last.x).toBeGreaterThanOrEqual(pocket.x + MARBLE_LAYOUT.marble.radius);
        expect(last.x).toBeLessThanOrEqual(pocket.x + pocket.w - MARBLE_LAYOUT.marble.radius);
        expect(result.frames.every(p => Number.isFinite(p.x) && Number.isFinite(p.y))).toBe(true);
        for (const hit of result.hits) {
          expect(hit.frame).toBeGreaterThanOrEqual(1);
          expect(hit.frame).toBeLessThan(result.frames.length);
          expect(['peg', 'bumper', 'rail', 'wall']).toContain(hit.kind);
        }
      }
      expect(results.some(result => result.hits.length > 0)).toBe(true);
    }, MEASUREMENT_TIMEOUT_MS);
  }

  it('MEC-010 repeats identical frames and collision events independently of prior shots', () => {
    const first = simulateShot(0, 123456789);
    simulateShot(4, 987654321);
    expect(simulateShot(0, 123456789)).toEqual(first);
    expect(first.ok).toBe(true);
  });

  it('MEC-010 target only selects the accepted trial, never steers a trial', () => {
    const trials = ([0, 1, 2, 3, 4] as PrizeSlot[]).map(slot => simulateShot(slot, 42, { maxTries: 1 }));
    for (const result of trials) {
      expect(result.frames).toEqual(trials[0].frames);
      expect(result.hits).toEqual(trials[0].hits);
      expect(result.landedSlot).toBe(trials[0].landedSlot);
      expect(result.tries).toBe(1);
    }
    expect(trials.filter(result => result.ok)).toHaveLength(trials[0].landedSlot === null ? 0 : 1);
  });

  it('MEC-010 lower step budget returns a bounded unsuccessful replay', () => {
    const result = simulateShot(0, 42, { maxSteps: 2, maxTries: 1 });
    expect(result).toMatchObject({ ok: false, landedSlot: null, tries: 1 });
    expect(result.frames).toHaveLength(2);
    expect(MARBLE_LAYOUT.simulation.maxSteps).toBe(360);
  });

  it('MEC-010 rejects invalid inputs and options that would bypass the caps', () => {
    expect(() => simulateShot(5 as PrizeSlot, 0)).toThrow(RangeError);
    expect(() => simulateShot(0, NaN)).toThrow(RangeError);
    for (const maxTries of [0, -1, 1.5, 201, Infinity]) {
      expect(() => simulateShot(0, 0, { maxTries })).toThrow(RangeError);
    }
    for (const maxSteps of [0, -1, 1.5, 361, Infinity]) {
      expect(() => simulateShot(0, 0, { maxSteps })).toThrow(RangeError);
    }
  });

  it('MM-R21 peg hit ids are indices into MARBLE_LAYOUT.pegs.positions', () => {
    const shot = simulateShot(2, 11);
    const pegHits = shot.hits.filter(h => h.kind === 'peg');
    expect(pegHits.length).toBeGreaterThan(0);
    for (const h of pegHits) {
      expect(h.id).toBeGreaterThanOrEqual(0);
      expect(h.id).toBeLessThan(MARBLE_LAYOUT.pegs.positions.length);
    }
  });
});
