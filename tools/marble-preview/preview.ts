import { MARBLE_LAYOUT as layout } from '../../src/game/marble/marbleLayout';
import { simulateShot, type PrizeSlot, type ShotResult } from '../../src/game/marble/marbleSim';
import lane from '../../docs/design/marble-machine/v1/cut2/lane-path.json';
import { BUMPER_FLASH_MS, LANE_RUN_MS, frameAtTime, laneRunPosition, recentBumperHits } from './model';

// MEC-010: this standalone Vite entry is never imported by the production game.
const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
canvas.width = layout.canvas.width;
canvas.height = layout.canvas.height;
const ctx = canvas.getContext('2d')!;
const seedInput = document.querySelector<HTMLInputElement>('#seed')!;
const speedInput = document.querySelector<HTMLSelectElement>('#speed')!;
const laneInput = document.querySelector<HTMLInputElement>('#lane')!;
const status = document.querySelector<HTMLOutputElement>('#status')!;
const hitOutput = document.querySelector<HTMLOutputElement>('#hits')!;
const buttons = [...document.querySelectorAll<HTMLButtonElement>('button')];
buttons.forEach(button => { button.disabled = true; });

const urls = {
  frame: new URL('../../docs/design/marble-machine/v1/cut2/frame-top2.png', import.meta.url),
  marble: new URL('../../docs/design/marble-machine/v1/cut/sprites-agy/marble.png', import.meta.url),
  peg: new URL('../../docs/design/marble-machine/v1/cut/sprites-agy/peg.png', import.meta.url),
  mangoIdle: new URL('../../docs/design/marble-machine/v1/cut/sprites-agy/bumper-mango-idle.png', import.meta.url),
  mangoHit: new URL('../../docs/design/marble-machine/v1/cut/sprites-agy/bumper-mango-hit.png', import.meta.url),
  coconutIdle: new URL('../../docs/design/marble-machine/v1/cut/sprites-agy/bumper-coconut-idle.png', import.meta.url),
  coconutHit: new URL('../../docs/design/marble-machine/v1/cut/sprites-agy/bumper-coconut-hit.png', import.meta.url),
  spark1: new URL('../../docs/design/marble-machine/v1/cut/sprites-agy/spark-1.png', import.meta.url),
  spark2: new URL('../../docs/design/marble-machine/v1/cut/sprites-agy/spark-2.png', import.meta.url),
  spark3: new URL('../../docs/design/marble-machine/v1/cut/sprites-agy/spark-3.png', import.meta.url),
  spark4: new URL('../../docs/design/marble-machine/v1/cut/sprites-agy/spark-4.png', import.meta.url),
};
type Art = Record<keyof typeof urls, HTMLImageElement>;
let art: Art;
const path = lane.centerline.map(([x, y]) => [x, y] as const);
const windowPath = new Path2D();
layout.window.outline.forEach(([x, y], i) => { if (i) windowPath.lineTo(x, y); else windowPath.moveTo(x, y); });
windowPath.closePath();

let shot: ShotResult | null = null;
let elapsed = 0;
let withLane = true;
let previousTime: number | null = null;
let loggedHits = 0;

function sprite(image: HTMLImageElement, x: number, y: number, diameter: number) {
  ctx.drawImage(image, x - diameter / 2, y - diameter / 2, diameter, diameter);
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.clip(windowPath);
  const backdrop = ctx.createLinearGradient(0, layout.window.bbox.y, 0, layout.pocketTopY);
  backdrop.addColorStop(0, '#35225e'); backdrop.addColorStop(1, '#18133d');
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (const [x, y] of layout.pegs.positions) sprite(art.peg, x, y, layout.pegs.radius * 2);
  const replayMs = elapsed - (withLane ? LANE_RUN_MS : 0);
  const activeHits = shot ? recentBumperHits(shot.hits, replayMs, layout.simulation.timestepMs) : [];
  layout.bumpers.forEach((bumper, index) => {
    const hit = activeHits.some(event => event.id === index);
    const image = bumper.kind === 'mango' ? (hit ? art.mangoHit : art.mangoIdle) : (hit ? art.coconutHit : art.coconutIdle);
    sprite(image, bumper.center[0], bumper.center[1], bumper.radius * 2);
  });
  // Draw the very same rectangles as physics, rather than a second approximation.
  ctx.fillStyle = '#ddd3fb';
  for (const segment of layout.bars.segments) {
    ctx.save();
    ctx.translate(...segment.center); ctx.rotate(segment.angle);
    ctx.fillRect(-segment.length / 2, -segment.thickness / 2, segment.length, segment.thickness);
    ctx.restore();
  }
  ctx.restore();
  let marble: { x: number; y: number } | null = null;
  if (shot) {
    if (replayMs < 0) marble = laneRunPosition(path, elapsed);
    else marble = frameAtTime(shot.frames, replayMs, layout.simulation.timestepMs)?.position ?? null;
  }
  if (marble) sprite(art.marble, marble.x, marble.y, layout.marble.radius * 2);
  const sparks = [art.spark1, art.spark2, art.spark3, art.spark4];
  for (const event of activeHits) {
    const bumper = layout.bumpers[event.id];
    const age = replayMs - event.frame * layout.simulation.timestepMs;
    const spark = sparks[Math.min(sparks.length - 1, Math.floor(age / BUMPER_FLASH_MS * sparks.length))];
    const contact = shot!.frames[event.frame];
    sprite(spark, contact.x, contact.y, bumper.radius);
  }
  // Frame last: the arch/star naturally occludes the inferred end of the lane.
  ctx.drawImage(art.frame, 0, 0, canvas.width, canvas.height);
  if (shot) {
    const playedHits = shot.hits.filter(event => event.kind === 'bumper' && event.frame * layout.simulation.timestepMs <= replayMs);
    const counts = layout.bumpers.map((_, id) => playedHits.filter(event => event.id === id).length);
    hitOutput.textContent = `Bumper hits · mango ${counts[0]} · coconut ${counts[1]}`;
    if (playedHits.length !== loggedHits) {
      loggedHits = playedHits.length;
      console.info('MEC-010 bumper hits', { mango: counts[0], coconut: counts[1], total: loggedHits });
    }
  }
}

function launch(target: PrizeSlot) {
  if (!seedInput.reportValidity()) return;
  const seed = Number(seedInput.value);
  if (!Number.isInteger(seed)) return;
  status.textContent = 'Simulating…';
  shot = simulateShot(target, seed);
  elapsed = 0; previousTime = null; loggedHits = 0; withLane = laneInput.checked;
  status.textContent = `tries ${shot.tries}, landed slot ${shot.landedSlot === null ? 'none' : shot.landedSlot + 1}${shot.ok ? '' : ' · target not reached'}`;
  buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.slot === String(target))));
  console.info('MEC-010 shot', { seed, targetSlot: target + 1, tries: shot.tries,
    landedSlot: shot.landedSlot === null ? null : shot.landedSlot + 1,
    bumperHits: shot.hits.filter(hit => hit.kind === 'bumper').length });
  draw();
}

document.querySelectorAll<HTMLButtonElement>('[data-slot]').forEach(button => {
  button.addEventListener('click', () => launch(Number(button.dataset.slot) as PrizeSlot));
});
document.querySelector('#random')!.addEventListener('click', () => {
  const values = crypto.getRandomValues(new Uint32Array(2));
  seedInput.value = String(values[0]);
  launch((values[1] % layout.slots.count) as PrizeSlot);
});

function tick(now: number) {
  if (previousTime !== null) elapsed += (now - previousTime) * Number(speedInput.value);
  previousTime = now;
  draw();
  requestAnimationFrame(tick);
}

async function start() {
  const entries = await Promise.all(Object.entries(urls).map(async ([name, url]) => {
    const image = new Image(); image.src = url.href;
    await image.decode();
    return [name, image] as const;
  }));
  art = Object.fromEntries(entries) as Art;
  buttons.forEach(button => { button.disabled = false; });
  launch(2);
  requestAnimationFrame(tick);
}
void start().catch(error => { status.textContent = `Preview failed: ${String(error)}`; console.error(error); });
