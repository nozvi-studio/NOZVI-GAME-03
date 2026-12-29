// tools/terrain/check-maps.mjs - HM-R1, R11, R12 proof of the authored maps with timed pieces (levels 16-30). Run: node tools/terrain/check-maps.mjs [biome]
// Reads docs/design/terrain/hard-maps.json and the live speeds and limits of config/balance.json; changes nothing.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const json = path => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const bal = json('config/balance.json'), shipped = json('config/terrain.json').blueprints;
const only = Number(process.argv[2]) || 0;
const todo = json('docs/design/terrain/hard-maps.json').biomes.filter(m => !only || m.biome === only);

// Pure timing model of the pieces
const mod = (a, m) => ((a % m) + m) % m;
const ringOf = n => { const o = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!x || !y || x === n - 1 || y === n - 1) o.push([x, y]); return o; };
const staticAt = (map, stage) => map.rows.flatMap((r, y) => r.split(' ').map((c, x) => ({ x, y, kind: c[0], stage: +c[1] })))
  .filter(c => 'RFIM'.includes(c.kind) && c.stage <= stage);
/** Pieces live at a stage, with their stage timing merged and their cells resolved. */
function piecesAt(map, stage) {
  return map.pieces.filter(p => p.stage <= stage).map(p => {
    let timing = { ...p.timing };
    for (const [s, t] of Object.entries(p.timingFromStage ?? {})) if (+s <= stage) timing = { ...timing, ...t };
    let cells = p.cells ?? p.route;
    if (p.family === 'shrink') cells = ringOf(map.size);
    if (p.lane) {
      cells = Array.from({ length: map.size }, (_, i) => p.lane.axis === 'row' ? [i, p.lane.index] : [p.lane.index, i]);
      if (p.lane.from === 'end') cells.reverse();
    }
    return { ...p, timing, cells };
  });
}
/** Steady-state phase of a piece at level time t: off | warn | live | fade; pos = mover cell index; left = ms to the next change. */
function stateOf(p, t, tick) {
  const g = p.timing, u = mod(t - (g.offsetMs ?? 0), g.periodMs);
  const runs = start => { const at = g.turn ? mod(start, g.turn.roundMs) : 0; return !g.turn || (at >= g.turn.fromMs && at < g.turn.toMs); }; // HM-R15
  if (!runs(t - u)) { // a monster warns just ahead of its first trip
    const left = g.periodMs - u; return p.route && runs(t + left) && left <= g.warnMs ? { phase: 'warn', left, done: 1 - left / g.warnMs } : { phase: 'off', left, done: 0 }; }
  const seq = list => { let a = 0; for (const [phase, ms] of list) { if (u < a + ms) return { phase, left: a + ms - u, done: (u - a) / ms }; a += ms; } return { phase: 'off', left: g.periodMs - u, done: 0 }; };
  switch (p.family) {
    case 'gate': return seq([['off', g.openMs], ['warn', g.warnMs], ['live', g.closedMs]]);
    case 'spike': return seq([['off', g.downMs], ['warn', g.warnMs], ['live', g.upMs]]);
    case 'hedge': return seq([['warn', g.warnMs], ['live', g.upMs], ['fade', g.fadeMs]]);
    case 'shrink': return seq([['warn', g.warnMs], ['live', g.closedMs], ['fade', g.fadeMs]]);
    case 'bomb': return seq([['warn', g.warnMs], ['count', g.countdownMs], ['live', tick]]);
    case 'coconut': {
      if (u < g.warnMs) return { phase: 'warn', left: g.warnMs - u, done: u / g.warnMs };
      const i = Math.floor((u - g.warnMs) / g.cellMs);
      return i < p.cells.length ? { phase: 'live', pos: i, frac: (u - g.warnMs) / g.cellMs - i } : { phase: 'off', left: g.periodMs - u };
    }
    default: { // cat, chicken: ping-pong for the whole level
      const n = p.cells.length - 1, step = Math.floor(u / g.cellMs) % (2 * n), frac = u / g.cellMs - Math.floor(u / g.cellMs);
      return { phase: 'live', pos: step <= n ? step : 2 * n - step, dir: step < n ? 1 : -1, frac };
    }
  }
}
/** Cells that kill a head standing on or entering them at level time t (static cells excluded). */
function lethalAt(map, pieces, t, tick) {
  const out = [];
  for (const p of pieces) {
    const s = stateOf(p, t, tick);
    if (s.pos !== undefined) out.push(p.cells[s.pos]);
    else if (p.family === 'bomb') {
      if (s.phase === 'count') out.push(p.cells[0]);
      if (s.phase === 'live') out.push(...armOf(p, map.size));
    } else if (s.phase === 'live') out.push(...p.cells);
  }
  return out;
}
function armOf(p, n) {
  const [[x, y]] = p.cells, o = [[x, y]];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let i = 1; i <= p.timing.arm; i++) o.push([x + dx * i, y + dy * i]);
  return o.filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n);
}

const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const gcd = (a, b) => b ? gcd(b, a % b) : a, lcm = (a, b) => a / gcd(a, b) * b;
const tickOf = level => Math.max(bal.speed.minMs, bal.speed.startMs - bal.speed.msPerLevel * (level - 1));
const WARN_MIN = Math.max(bal.fairness.minWarnMs, bal.fairness.minWarnTicks * bal.speed.startMs);
let failed = 0;
const line = (ok, text) => { if (ok === false) failed++; console.log(`  ${ok === null ? 'info' : ok ? 'ok  ' : 'FAIL'} ${text}`); };

function regions(n, wall) {
  const seen = new Uint8Array(n * n), sizes = [];
  for (let i = 0; i < n * n; i++) {
    if (seen[i] || wall[i]) continue;
    const q = [i]; seen[i] = 1;
    for (let h = 0; h < q.length; h++) for (const [dx, dy] of DIRS) {
      const x = q[h] % n + dx, y = (q[h] / n | 0) + dy, k = y * n + x;
      if (x >= 0 && y >= 0 && x < n && y < n && !seen[k] && !wall[k]) { seen[k] = 1; q.push(k); }
    }
    sizes.push(q.length);
  }
  return sizes.sort((a, b) => b - a);
}
/** BP-R11 first half: 1-wide dead ends (peeling). */
function deadEnds(n, wall) {
  const alive = Array.from({ length: n * n }, (_, i) => !wall[i]); let count = 0;
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < n * n; i++) if (alive[i]) {
      const x = i % n, y = i / n | 0;
      if (DIRS.filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < n && y + dy < n && alive[(y + dy) * n + x + dx]).length <= 1) { alive[i] = false; again = true; count++; }
    }
  }
  return count;
}
const roundOf = pieces => pieces.reduce((a, p) => lcm(lcm(a, p.timing.periodMs), p.timing.turn?.roundMs ?? 1), 1);
/** Per tick k of the whole repeating pattern: cells deadly at any ms of [k*tick, (k+1)*tick), sampled at the finest ms that matters. */
function dangerTable(map, pieces, stat, tick) {
  const n = map.size, period = roundOf(pieces), K = period / gcd(period, tick);
  const bad = new Uint8Array(K * n * n);
  for (let k = 0; k < K; k++) {
    for (let i = 0; i < stat.length; i++) if (stat[i]) bad[k * n * n + i] = 1;
    for (let ms = 0; ms < tick; ms += 10) for (const [x, y] of lethalAt(map, pieces, k * tick + ms, tick)) bad[k * n * n + y * n + x] = 1;
    for (const [x, y] of lethalAt(map, pieces, k * tick + tick - 1, tick)) bad[k * n * n + y * n + x] = 1;
  }
  return { bad, K, period };
}
/** Head-only fairness: which (cell, heading, time) can live forever, and how late a doomed one finds out. */
function solve(n, { bad, K }, lateSteps) {
  const S = n * n * 4, alive = new Uint8Array(K * S), nn = n * n;
  for (let k = 0; k < K; k++) for (let c = 0; c < nn; c++) if (!bad[k * nn + c]) alive.fill(1, k * S + c * 4, k * S + c * 4 + 4);
  const next = (c, d) => { const x = c % n + DIRS[d][0], y = (c / n | 0) + DIRS[d][1]; return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x; };
  const NX = Array.from({ length: S }, (_, i) => next(i >> 2, i & 3));
  let safeStart = 0; for (const v of alive) safeStart += v;
  for (let changed = true; changed;) {
    changed = false;
    for (let k = K - 1; k >= 0; k--) { const k2 = (k + 1) % K * S; for (let s = 0; s < S; s++) {
      if (!alive[k * S + s]) continue;
      const c = s >> 2, d = s & 3; let ok = false;
      for (let t = 3; t <= 5 && !ok; t++) { const e = (d + t) % 4, to = NX[c * 4 + e]; ok = to >= 0 && alive[k2 + to * 4 + e] === 1; }
      if (!ok) { alive[k * S + s] = 0; changed = true; }
    } }
  }
  // longest life of a doomed state, in steps
  let maxDoom = 0, doomed = 0; const life = new Uint8Array(K * S);
  for (let round = 0, moved = true; moved && round < 60; round++) {
    moved = false;
    for (let k = K - 1; k >= 0; k--) { const k2 = (k + 1) % K; for (let s = 0; s < S; s++) {
      if (alive[k * S + s] || bad[k * nn + (s >> 2)]) continue;
      const c = s >> 2, d = s & 3; let best = 0;
      for (let t = 3; t <= 5; t++) { const e = (d + t) % 4, to = NX[c * 4 + e]; if (to >= 0 && !bad[k2 * nn + to]) best = Math.max(best, 1 + life[k2 * S + to * 4 + e]); }
      if (best > life[k * S + s]) { life[k * S + s] = best; moved = true; if (best > maxDoom) maxDoom = best; }
    } }
  }
  for (let i = 0; i < K * S; i++) if (!alive[i] && !bad[(i / S | 0) * nn + ((i % S) >> 2)]) doomed++;
  const lateStates = []; // [step, cell, heading, life]
  for (let k = 0; k < K; k++) for (let s = 0; s < S; s++) if (!alive[k * S + s] && !bad[k * nn + (s >> 2)] && life[k * S + s] >= lateSteps) lateStates.push([k, s >> 2, s & 3, life[k * S + s]]);
  return { lateStates, alive, doomedShare: doomed / safeStart, maxDoomSteps: maxDoom + (doomed ? 1 : 0) };
}
/** A trap is hidden when the head could still live if only the pieces already warning or moving at that moment existed. */
function hiddenTrap(map, pieces, stat, tick, [k, cell, d0]) {
  const n = map.size, shown = pieces.filter(p => stateOf(p, k * tick, tick).phase !== 'off'), DEEP = 40, memo = new Map();
  const bad = i => { if (!memo.has(i)) { const w = Uint8Array.from(stat); for (let ms = 0; ms < tick; ms += 10) for (const [x, y] of lethalAt(map, shown, (k + i) * tick + ms, tick)) w[y * n + x] = 1; memo.set(i, w); } return memo.get(i); };
  const st = [[cell, d0, 0]], seen = new Set();
  while (st.length) { const [c, d, i] = st.pop(); if (i >= DEEP) return true;
    for (let t = 3; t <= 5; t++) { const e = (d + t) % 4, x = c % n + DIRS[e][0], y = (c / n | 0) + DIRS[e][1]; if (x < 0 || y < 0 || x >= n || y >= n || bad(i + 1)[y * n + x]) continue;
      const key = ((i + 1) * n * n + y * n + x) * 4 + e; if (seen.has(key)) continue; seen.add(key); st.push([y * n + x, e, i + 1]); } }
  return false;
}
function crossing(n, { bad, K }, cells, tick) {
  const nn = n * n, ok = Array.from({ length: K }, (_, k) => cells.every(([x, y], i) => !bad[(k + i) % K * nn + y * n + x]));
  const share = ok.filter(Boolean).length / K; let run = 0, worst = 0, good = 0, best = 0;
  // the departure ticks of one crossing are `tick` ms apart, so consecutive k are consecutive choices of the player
  for (let k = 0; k < 2 * K; k++) { if (ok[k % K]) { worst = Math.max(worst, run); run = 0; best = Math.max(best, ++good); } else { run++; good = 0; worst = Math.max(worst, run); } }
  return { share, waitMs: Math.min(worst, K) * tick, windowMs: Math.min(best, K) * tick, takesMs: cells.length * tick };
}

const REACT_MS = 250;
const rnd = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/**
 * One level played by a bot with a full body. careful = plans in time (sees the rhythm); careless = shortest way around what was solid REACT_MS ago (a player who only reacts).
 * Model limits: cats / chickens keep walking (they do not wait for the body); gates, spikes, hedges and the ring wait while the body is on them.
 */
function play(map, stage, level, tables, seed, careful) {
  const { pieces, stat, tab: { bad, K }, reserved } = tables, n = map.size, nn = n * n, rand = rnd(seed), tick = tickOf(level);
  const need = bal.level.needBase + Math.floor((level - 1) / bal.level.needStepLevels), o = (n - 17) / 2;
  const delay = Math.round(REACT_MS / tick);
  let snake = bal.snake.start.map(([x, y]) => (y + o) * n + x + o), dir = 0, eaten = 0, rotted = 0, mango = -1, left = 0, k = 0;
  const step = (c, d) => { const x = c % n + DIRS[d][0], y = (c / n | 0) + DIRS[d][1]; return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x; };
  const place = () => {
    const h = snake[0], pool = [];
    for (let c = 0; c < nn; c++) if (!reserved[c] && !snake.includes(c) && Math.abs(c % n - h % n) + Math.abs((c / n | 0) - (h / n | 0)) >= bal.mango.nearHeadDist) pool.push(c);
    mango = pool[Math.floor(rand() * pool.length)]; left = Math.max(bal.mango.rotMinMs, bal.mango.rotBaseMs - bal.mango.rotPerEatenMs * eaten);
  };
  place();
  for (let turns = 0; turns < 3000; turns++) {
    const free = new Map(snake.map((c, i) => [c, snake.length - i])); // cell -> steps until the body has left it
    const H = careful ? 70 : 1;
    // breadth-first over (cell, steps); careless ignores the future of the timed pieces
    const seen = new Set(), q = [{ c: snake[0], d: dir, i: 0, first: -1 }]; let goal = -1, deep = q[0], reach = null;
    for (let h = 0; h < q.length && h < 9000; h++) {
      const a = q[h]; if (a.i > deep.i) deep = a;
      if (a.c === mango && a.i > 0) { if (goal < 0) goal = a.first; if (!careful) break; reach = reach ?? { ...a, h: q.length }; break; }
      if (careful && a.i >= H) break;
      for (let t = 3; t <= 5; t++) {
        const d = (a.d + t) % 4, to = step(a.c, d), i = a.i + 1; if (to < 0 || (free.get(to) ?? 0) > i) continue;
        if (stat[to] || bad[mod(k + (careful ? i : -delay), K) * nn + to]) continue;
        const key = careful ? (i * nn + to) * 4 + d : to; if (seen.has(key)) continue; seen.add(key);
        q.push({ c: to, d, i, first: a.first < 0 ? d : a.first });
      }
    }
    let go = goal;
    if (careful) { // the move must leave a long life; otherwise take the longest-living move
      const lifeOf = d0 => { const to0 = step(snake[0], d0); if (to0 < 0 || (free.get(to0) ?? 0) > 1 || bad[(k + 1) % K * nn + to0]) return -1;
        let best = 0, nodes = 0; const mark = new Set(), st = [[to0, d0, 1]];
        while (st.length && best < 45 && nodes++ < 4000) { const [c, d, i] = st.pop(); if (i > best) best = i;
          for (const t of [3, 5, 4]) { const e = (d + t) % 4, to = step(c, e), j = i + 1; if (to < 0 || (free.get(to) ?? 0) > j || bad[(k + j) % K * nn + to]) continue;
            const key = (j * nn + to) * 4 + e; if (mark.has(key)) continue; mark.add(key); st.push([to, e, j]); } }
        return best; };
      const moves = [3, 4, 5].map(t => (dir + t) % 4), life = moves.map(lifeOf);
      const gi = moves.indexOf(goal); if (gi < 0 || life[gi] < 45) go = moves[life.indexOf(Math.max(...life))];
    }
    if (go < 0) go = [4, 3, 5].map(t => (dir + t) % 4).find(d => { const to = step(snake[0], d); return to >= 0 && !(free.get(to) > 1) && !stat[to] && !bad[mod(k + (careful ? 1 : -delay), K) * nn + to]; }) ?? dir;
    k = (k + 1) % K; dir = go; const to = step(snake[0], dir);
    if (to < 0) return { cause: 'edge', eaten, rotted };
    if (snake.slice(0, -1).includes(to)) return { cause: 'body', eaten, rotted };
    if (bad[k * nn + to]) return { cause: stat[to] ? 'static' : 'timed', eaten, rotted };
    snake.unshift(to); left -= tick;
    if (to === mango) { if (++eaten >= need) return { cause: 'clear', eaten, rotted }; place(); } else snake.pop();
    const hc = snake[0]; // an update-time hit during this step is already inside the danger table
    if (bad[k * nn + hc]) return { cause: 'timed', eaten, rotted };
    if (left <= 0) { rotted++; place(); }
  }
  return { cause: 'timeout', eaten, rotted };
}
function reservedCells(map, pieces, stat) { // what the present rules keep free of mangoes
  const r = Uint8Array.from(stat); // lanes and storm ring are reserved only while they are active, so they stay open here
  for (const p of pieces) if (!['coconut', 'shrink'].includes(p.family)) for (const [x, y] of p.family === 'bomb' ? armOf(p, map.size) : p.cells) r[y * map.size + x] = 1;
  return r;
}
const SEEDS = 40;
function bots(map, stage, level, pieces, stat, tab) {
  const tables = { pieces, stat, tab, reserved: reservedCells(map, pieces, stat) };
  const run = careful => { const c = {}; for (let s = 1; s <= SEEDS; s++) { const r = play(map, stage, level, tables, s * 7919 + level, careful); c[r.cause] = (c[r.cause] ?? 0) + 1; } return c; };
  return { careful: run(true), careless: run(false) };
}
/** HM-R1 a patrol may be slower than the balance, never faster (owner 2026-12-29, L23-25). */
function patrolSpeedOk(p) {
  const end = bal.npc.variants[p.family].cellMs, all = [p.timing, ...Object.values(p.timingFromStage ?? {})];
  return all.every(t => t.cellMs >= end && t.periodMs === 2 * (p.route.length - 1) * t.cellMs);
}
const summary = [];

console.log(`hard maps | warn minimum ${WARN_MIN} ms | maxRigs ${bal.fixedTerrain.maxRigs} | bots ${SEEDS} runs per level`);
for (const map of todo) {
  const n = map.size, bi = map.biome;
  console.log(`\nBIOME ${bi} ${map.name}`);
  line(n === bal.board.sizeByBiome[bi - 1] && map.rows.length === n && map.rows.every(r => r.split(' ').length === n), `grid is ${n} x ${n}`);
  const game = shipped.find(x => x.biome === bi); // a biome whose slice is built must match its design
  if (game?.pieces) {
    const fixed = map.rows.map(r => r.split(' ').map(c => 'RFIM'.includes(c[0]) ? c : '..').join(' '));
    const place = p => p.family === 'shrink' ? 'outer ring' : p.cells ?? p.route ?? p.lane;
    const later = (list, first) => Object.entries(list ?? {}).map(([s, t]) => [s, t.cellMs, t.periodMs, t.offsetMs ?? first]); // phase lengths follow from the period
    const spec = map.pieces.map(p => JSON.stringify([p.id, p.family, p.stage, place(p), p.route && p.timing.cellMs, p.timing.periodMs, p.timing.offsetMs, p.timing.turn, later(p.timingFromStage, p.timing.offsetMs)]));
    line(game.name === map.name && fixed.join() === game.rows.join()
      && spec.join() === game.pieces.map(p => JSON.stringify([p.id, p.family, p.stage, place(p), p.route && (p.cellMs ?? bal.npc.variants[p.family].cellMs), p.periodMs, p.offsetMs, p.turn, later(p.fromStage, p.offsetMs)])).join(), 'config/terrain.json holds this map');
  } else line(null, 'not in config/terrain.json yet');
  // rows and pieces must agree
  const letter = { gate: 'G', spike: 'S', bomb: 'B', cat: 'C', chicken: 'K' }, want = new Set(), have = new Set();
  map.rows.forEach((r, y) => r.split(' ').forEach((c, x) => { if (c !== '..' && !'RFIM'.includes(c[0])) have.add(`${c},${x},${y}`); }));
  for (const p of map.pieces) {
    if (p.lane) { const e = p.lane.from === 'end' ? n - 1 : 0; want.add(p.lane.axis === 'row' ? `${e ? '<' : '>'}${p.stage},${e},${p.lane.index}` : `${e ? '^' : 'v'}${p.stage},${p.lane.index},${e}`); }
    else if (p.family !== 'shrink') for (const [x, y] of p.cells ?? p.route) want.add(`${letter[p.family] ?? (p.id === 'hedge-A' ? 'H' : 'J')}${p.stage},${x},${y}`);
  }
  line(want.size === have.size && [...want].every(w => have.has(w)), `rows and pieces agree (${want.size} moving-piece cells)`);
  // telegraphs
  const warns = map.pieces.map(p => [p, p.timing.warnMs]), cur = { gate: bal.gate.warnMs, spike: bal.spike.warnMs, coconut: bal.coconut.warnMs, cat: bal.npc.warnMs, chicken: bal.npc.warnMs, bomb: bal.bomb.warnMs, shrink: bal.shrink.warnMs, hedge: bal.maze.warnMs };
  line(warns.every(([p, w]) => w >= WARN_MIN && w >= cur[p.family]), `every warning is at least the present config value (${[...new Set(warns.map(([p, w]) => `${p.family} ${w}`))].join(', ')})`);
  const same = { gate: ['openMs', 'warnMs', 'closedMs'], spike: ['downMs', 'warnMs', 'upMs'], coconut: ['warnMs', 'cellMs'], cat: ['warnMs'], chicken: ['warnMs'], bomb: ['warnMs', 'countdownMs', 'arm'], shrink: ['warnMs', 'closedMs'], hedge: [] };
  const conf = f => f === 'cat' || f === 'chicken' ? bal.npc : bal[f];
  line(map.pieces.every(p => same[p.family].every(k => p.timing[k] === conf(p.family)[k]) && (!p.route || patrolSpeedOk(p))), 'phase lengths equal config/balance.json; a patrol may be slower, never faster (periods and offsets are new; hedge up time is new)');
  const hedgeUp = t => t.periodMs / 2 - t.warnMs - t.fadeMs, fade = bal.hazard.crumbleMs; // HM-R1, HM-R5: the game works these out from the period
  line(map.pieces.filter(p => p.family === 'hedge' || p.family === 'shrink').every(p => [p.timing, ...Object.values(p.timingFromStage ?? {}).map(t => ({ ...p.timing, ...t }))]
    .every(t => t.fadeMs === fade && (p.family === 'shrink' || t.upMs === hedgeUp(t)))), 'hedges stand for half their period, warning and fade included; fades equal config/balance.json');
  for (let stage = 1; stage <= 5; stage++) {
    const level = (bi - 1) * bal.level.perBiome + stage, tick = tickOf(level), pieces = piecesAt(map, stage), cells = staticAt(map, stage);
    console.log(` L${level} (stage ${stage}) ${tick} ms per cell`);
    const stat = new Uint8Array(n * n); cells.forEach(c => { stat[c.y * n + c.x] = 1; });
    const at = ([x, y]) => y * n + x, inner = ([x, y]) => x > 0 && y > 0 && x < n - 1 && y < n - 1;
    const placed = [...cells.map(c => [c.x, c.y]), ...pieces.filter(p => p.family !== 'shrink' && !p.lane).flatMap(p => p.cells)];
    const twoFree = cells.every(c => c.x > 1 && c.y > 1 && c.x < n - 2 && c.y < n - 2);
    line(placed.every(inner), `outer ring free of placed cells${twoFree ? ' (2 rings free of rock and fence)' : ''}`);
    line(!placed.some(c => stat[at(c)] && cells.filter(s => s.x === c[0] && s.y === c[1]).length > 1), 'no cell used twice');
    line(pieces.filter(p => p.lane || p.route).every(p => p.cells.every(c => !stat[at(c)])), 'lanes and routes hold no rock or fence');
    const o = (n - 17) / 2, start = bal.snake.start.map(([x, y]) => [x + o, y + o]), lane = [...start, ...Array.from({ length: bal.fixedTerrain.startAhead }, (_, i) => [start[0][0] + i + 1, start[0][1]])];
    const touch = pieces.filter(p => (p.family === 'bomb' ? armOf(p, n) : p.cells).some(c => lane.some(l => at(l) === at(c)))).map(p => p.id);
    line(!lane.some(l => stat[at(l)]) && !touch.length, `start lane free (x ${Math.min(...lane.map(l => l[0]))}..${Math.max(...lane.map(l => l[0]))}, y ${lane[0][1]})${touch.length ? ' touched by ' + touch : ''}`);
    const timedWalls = pieces.filter(p => ['gate', 'spike', 'hedge', 'bomb', 'shrink'].includes(p.family)), extra = timedWalls.filter(p => p.family !== 'shrink').flatMap(p => p.cells).length;
    const max = Math.floor(n * n * bal.fixedTerrain.maxFractionByBiome[bi - 1]);
    line(cells.length + extra <= max, `solid share: ${cells.length} fixed + ${extra} timed closed = ${cells.length + extra} <= ${max}`);
    const hedges = pieces.filter(p => p.family === 'hedge').map(p => p.cells.length), movers = pieces.filter(p => p.lane || p.route);
    const period = roundOf(pieces);
    let coco = 0, up = 0; for (let t = 0; t < period; t += 50) {
      coco = Math.max(coco, pieces.filter(p => p.lane && stateOf(p, t, tick).phase !== 'off').length);
      up = Math.max(up, pieces.filter(p => p.family === 'hedge' && stateOf(p, t, tick).phase !== 'off').reduce((a, p) => a + p.cells.length, 0)); }
    const live = cells.length + extra - hedges.reduce((a, b) => a + b, 0) + up + movers.filter(p => p.route).length + coco;
    line(live <= bal.fixedTerrain.maxRigs, `live objects ${live} <= ${bal.fixedTerrain.maxRigs} (rock + fence ${cells.length}, timed ${live - cells.length})`);
    line(coco <= bal.coconut.maxActive, `coconut lanes busy at once ${coco} <= ${bal.coconut.maxActive}`);
    const turn = ([x, y]) => [n - 1 - x, n - 1 - y], set = list => new Set(list.map(at)), same = list => { const s = set(list); return list.every(c => s.has(at(turn(c)))); };
    line(same(cells.map(c => [c.x, c.y])) && ['gate', 'spike', 'hedge', 'bomb', 'cat', 'chicken', 'coconut'].every(f => same(pieces.filter(p => p.family === f).flatMap(p => p.cells))), '180-degree symmetric (fixed cells and every family)');
    line(regions(n, stat).length === 1 && deadEnds(n, stat) === 0, 'timed pieces open: one region, no 1-wide dead end');
    // strict: everything closed at once
    const all = Uint8Array.from(stat); timedWalls.forEach(p => p.cells.forEach(c => { all[at(c)] = 1; })); const strict = regions(n, all);
    // real: every moment of the repeating pattern
    let worst = 1, sealedMs = 0; for (let t = 0; t < period; t += 50) { const w = Uint8Array.from(stat); timedWalls.forEach(p => { const s = stateOf(p, t, tick).phase; if (s === 'live' || s === 'count') p.cells.forEach(c => { w[at(c)] = 1; }); }); const r = regions(n, w).length; if (r > 1) sealedMs += 50; worst = Math.max(worst, r); }
    if (strict.length === 1) line(true, 'all timed pieces closed at once: still one region');
    else line(null, `all timed pieces closed at once: ${strict.length} regions (${strict.join(' + ')} cells) - NEEDS the timing: ${map.needs ?? (bi === 4 ? 'one gate is always open' : bi === 6 ? 'one hedge pair is always down' : 'see NOTES')}`);
    line(worst === 1, `real timing: free cells are one region at every moment of the ${period} ms pattern (sealed ${sealedMs} ms)`);
    // head-only proof
    const tab = dangerTable(map, pieces, stat, tick), sol = solve(n, tab, Math.floor(WARN_MIN / tick)), late = sol.maxDoomSteps * tick;
    const sample = sol.lateStates.filter((_, i, l) => i % Math.ceil(l.length / 1500) === 0), hidden = sample.filter(st => hiddenTrap(map, pieces, stat, tick, st)).length;
    line(hidden === 0, `no hidden trap: ${(100 * sol.doomedShare).toFixed(2)}% of (cell, heading, moment) states are lost, the longest for ${late} ms; ${sample.length} of ${sol.lateStates.length} lost longer than ${WARN_MIN} ms tested, killer not yet shown in ${hidden}`);
    if (stage === 5) for (const c of map.crossings) { const r = crossing(n, tab, c.cells, tick);
      line(r.share > 0, `crossing "${c.name}": ${c.cells.length} cells = ${r.takesMs} ms; open at ${(100 * r.share).toFixed(0)}% of moments, longest window ${r.windowMs} ms, longest wait ${r.waitMs} ms`); }
    const inside = reservedCells(map, pieces, stat), total = inside.filter(v => !v).length, box = map.inside ? ([x, y]) => map.inside.some(c => c[0] === x && c[1] === y) : { 4: ([x, y]) => x > 2 && x < 12 && y > 4 && y < 10, 5: ([x, y]) => (x > 2 && x < 8 && y > 2 && y < 6) || (x > 6 && x < 12 && y > 8 && y < 12), 6: ([x, y]) => x > 3 && x < 13 && y > 3 && y < 13 }[bi];
    let inRoom = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inside[y * n + x] && box([x, y])) inRoom++;
    line(null, `mango cells: ${total}, ${(100 * inRoom / total).toFixed(0)}% inside ${map.insideName ?? 'the guarded room'}`);
    const b = bots(map, stage, level, pieces, stat, tab);
    const f = o => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(', ');
    line(null, `careful bot: ${f(b.careful)} | careless bot: ${f(b.careless)}`);
    summary.push(['L' + level, b.careful.clear ?? 0, b.careless.clear ?? 0]);
  }
}
console.log('\nLevels cleared out of ' + SEEDS + ' (careful bot / careless bot)');
for (const [l, a, b] of summary) console.log(`  ${l}  ${a} / ${b}`);
console.log(failed ? `\n${failed} CHECK(S) FAILED` : '\nALL CHECKS PASS');
process.exitCode = failed ? 1 : 0;
