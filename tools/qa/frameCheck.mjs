// tools/qa/frameCheck.mjs - plays levels in headless Chrome with the survival bot and times the work of every frame, by what the board shows.
// A still picture does not show a freeze (L26, 2026-12-29), so this runs before a new map or obstacle goes to the owner.
// Run (dev server on): node tools/qa/frameCheck.mjs [--url http://127.0.0.1:5187] [--levels 1-30 | 10,15,26-30] [--slow 1] [--json out.json] [--code-art] [--ms 90000]
// --code-art blocks the picture atlas, so the board is drawn by code: run it right after a normal run to compare on a PC of the same mood.
// --slow 6 slows the CPU six times: good for ranking costs, not a phone number. Exit 1: a frame with more than LIMIT_MS of work, a page error, or a state never seen.
// One Chrome at a time, nothing heavy next to it: a busy PC makes every state slow.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LIMIT_MS = 100;
const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? def : process.argv[i + 1]; };
const url = arg('url', 'http://127.0.0.1:5187'), slow = Number(arg('slow', 1)), out = arg('json', '');
const levels = arg('levels', '1-30').split(',').flatMap(part => { const [a, b = a] = part.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find(p => existsSync(p));
if (!chrome) { console.error('frameCheck: no Chrome found; set CHROME_PATH'); process.exit(2); }

const terrain = JSON.parse(readFileSync('config/terrain.json', 'utf8')).blueprints;
/** Game time per level: long enough for every timed piece; the clock of a biome runs on, so later levels see the second half of a long cycle. */
const playMs = level => { if (arg('ms', '')) return Number(arg('ms')); const bi = Math.ceil(level / 5), first = (level - 1) % 5 === 0; return bi < 4 ? 4000 : bi < 6 ? 8500 : first ? 15500 : level === 30 ? 30000 : 9000; }; // L30: a whole round of the turns (HM-R15)
/** What a level must have shown, or its result proves nothing. */
const MUST = { gate: ['gate up'], spike: ['spike up'], coconut: ['coconut'], cat: ['patrol'], chicken: ['patrol'], hedge: ['hedge solid', 'hedge crumble'], shrink: ['storm closed', 'storm fade'], bomb: ['bomb count', 'blast'] };

const inPage = String.raw`(() => {
  const sc = () => __game.scene.getScene('Game'), snap = () => { try { return sc().snapshot(); } catch { return null; } };
  const states = s => { const f = s.families, o = new Set();
    for (const h of s.hazards) if (h.type === 'maze') o.add('hedge ' + h.state);
    if (f.gate.some(g => g.gate.some(c => c.vis === 'up'))) o.add('gate up');
    if (f.spike.some(g => g.cells.some(c => c.vis === 'up'))) o.add('spike up');
    if (f.coconut.some(c => c.cell)) o.add('coconut'); if (f.npc.some(c => c.cell)) o.add('patrol');
    if (f.shrink) o.add('storm ' + f.shrink.state);
    for (const b of f.bomb) o.add(b.state === 'active' ? 'blast' : 'bomb ' + b.state);
    if (s.fixedTerrain.cells.some(c => c.state === 'crumble')) o.add('walls crumble');
    if (s.fixedTerrain.cells.some(c => c.state === 'warn')) o.add('walls warn');
    if (s.snake.some(c => s.tiles.some(t => t.family === 'ice' && t.cells.some(i => i.x === c.x && i.y === c.y)))) o.add('snake on ice');
    return o.size ? [...o] : ['calm']; };
  // Memory: the heap after a forced garbage collection (read by node), the sprites the board keeps, and the pictures on the graphics card.
  const things = () => { const c = sc().view.container.list; return { boardSprites: c.filter(o => o.name?.startsWith('board-art')).reduce((n, o) => n + o.list.length, 0), textures: __game.textures.getTextureKeys().length }; };
  const cost = {}, wrap = (o, m, k) => { const g = o?.[m]; if (typeof g !== 'function') return; o[m] = function (...a) { const t = performance.now(); try { return g.apply(this, a); } finally { cost[k] = (cost[k] ?? 0) + performance.now() - t; } }; };
  let wrapped = null, work = 0;
  const wrapAll = () => { const s = sc(); if (wrapped === s.view.container) return; wrapped = s.view.container;
    const names = new Map(Object.entries(s.view.layers).map(([k, o]) => [o, k]));
    s.view.container.list.forEach((o, i) => wrap(o, 'renderWebGL', 'board ' + (names.get(o) ?? (o.name || o.type + i))));
    wrap(s.view.border, 'renderWebGL', 'board frame'); wrap(s.view.clip, 'renderWebGL', 'board mask');
    for (const x of __game.scene.getScenes(true)) if (x !== s) for (const o of x.children.list) wrap(o, 'renderWebGL', 'scene ' + x.sys.settings.key);
    for (const m of ['drawGround', 'drawDangers', 'drawSnakeAndHead']) wrap(s.painter, m, 'js ' + m);
    if (!__game.__timed) { __game.__timed = true; const l = __game.loop, step = l.callback; // the work of the game in a frame, without waiting for the PC
      l.callback = (...a) => { const t = performance.now(); try { return step(...a); } finally { work = performance.now() - t; } }; } };
  window.__frames = ms => new Promise(done => { wrapAll(); for (const k in cost) delete cost[k];
    const t0 = snap().timeMs, by = {}, wall = performance.now(), all = [], works = []; let last = wall, top = null, before = { ...cost }, mem = performance.memory.usedJSHeapSize;
    const tick = () => { const now = performance.now(), d = now - last, s = snap(); last = now; all.push(d); works.push(work);
      const now2 = performance.memory.usedJSHeapSize; // the slowest frame: what it spent its time on, and whether garbage was collected in it
      if (!top || work > top.ms) top = { ms: Math.round(work), freedMB: Math.round((mem - now2) / 104857.6) / 10, parts: Object.entries(cost).map(([k, v]) => [k, Math.round(v - (before[k] ?? 0))]).filter(e => e[1] > 4).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => e.join(' ')).join(', ') };
      before = { ...cost }; mem = now2;
      if (s) for (const k of states(s)) { const b = by[k] ??= { n: 0, max: 0 }; b.n++; b.max = Math.max(b.max, Math.round(work)); }
      if (!s || s.status !== 'playing' || s.timeMs - t0 >= ms || now - wall > ms * 4 + 8000) {
        const n = all.length, q = (l, p) => Math.round([...l].sort((a, b) => a - b)[Math.min(n - 1, Math.floor(p * n))] * 10) / 10;
        return done({ level: s?.level, status: s?.status, cause: s?.outcome?.cause, gameMs: s ? s.timeMs - t0 : 0, frames: n, p50: q(all, .5), p95: q(all, .95), work50: q(works, .5), work95: q(works, .95), max: Math.round(q(works, 1)), by, top, ...things(),
          cost: Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, Math.round(v / n * 100) / 100]).filter(e => e[1] >= .05).sort((a, b) => b[1] - a[1])) }); }
      requestAnimationFrame(tick); };
    requestAnimationFrame(tick); });
  return 'ready';
})()`;

const port = 9300 + Math.floor(Math.random() * 500), profile = mkdtempSync(join(tmpdir(), 'frames-'));
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--mute-audio', '--enable-precise-memory-info', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
/** Always leaves nothing behind: no Chrome, no profile (about 60 MB). */
async function cleanUp() {
  const gone = proc.exitCode !== null ? null : new Promise(r => proc.once('exit', r)); proc.kill(); await Promise.race([gone, sleep(3000)]); await sleep(500);
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { console.error(`frameCheck: delete ${profile} by hand`); }
}
process.once('SIGINT', async () => { await cleanUp(); process.exit(130); });
try {
  let page;
  for (let i = 0; i < 80 && !page; i++) { try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { /* not up yet */ } await sleep(100); }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; const pending = new Map(), errors = [];
  ws.onmessage = e => { const m = JSON.parse(e.data);
    if (m.id) { pending.get(m.id)?.(m.result ?? {}); pending.delete(m.id); } else if (m.method === 'Inspector.targetCrashed') lost('the page crashed'); else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
  // A page that hangs or crashes answers nothing: every call has a deadline, so the run ends as a failure.
  let lost = null; const dead = new Promise((_, no) => { lost = why => no(new Error(why)); }); dead.catch(() => {});
  ws.onclose = () => lost('the browser closed the connection');
  const send = (method, params = {}, ms = 30000) => { let timer; const n = ++id;
    const answer = new Promise(r => { pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error(`no answer for ${ms} ms (${method}): the page hangs`)), ms); });
    return Promise.race([answer, dead, late]).finally(() => clearTimeout(timer)); };
  const js = async (expression, ms) => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, ms); return r.exceptionDetails ? undefined : r.result?.value; };
  const until = async (expr, ms) => { for (let t = 0; t < ms; t += 100) { if (await js(`(()=>{try{return !!(${expr})}catch{return false}})()`)) return true; await sleep(100); } return false; };
  const press = async (key, code) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code }); };
  await send('Runtime.enable'); await send('Page.enable'); await send('Inspector.enable');
  if (process.argv.includes('--code-art')) { await send('Network.enable'); await send('Network.setBlockedURLs', { urls: ['*board/board.webp*'] }); }
  await send('Emulation.setDeviceMetricsOverride', { width: 360, height: 780, deviceScaleFactor: 2, mobile: true });
  const bot = readFileSync('tools/qa/deviceBot.js', 'utf8');
  const start = async level => { await send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await send('Page.navigate', { url: `${url}/?debug=1&skipSplash=1&level=${level}` }); await sleep(500);
    if (!await until("__game.scene.isActive('Home')", 25000)) throw new Error(`L${level}: Home did not open`);
    await sleep(900); await press('Enter', 13);
    if (!await until("__game.scene.isActive('Game')&&__game.scene.getScene('Game').snapshot()", 15000)) throw new Error(`L${level}: the run did not start`);
    await sleep(2600); await js(inPage); await js(bot); await press('ArrowRight', 39);
    await until("__game.scene.getScene('Game').snapshot().timeMs>0", 4000); await send('Emulation.setCPUThrottlingRate', { rate: slow }); };
  const results = []; let running = false;
  for (const [i, level] of levels.entries()) {
    let r = null, up = null, max = 0, tries = 0; const seen = {};
    const frames = async (ms, first = '') => { // every try counts: a freeze often kills the bot, and the next try would hide it
      const f = await js(`(${first}__frames(${ms}))`, ms * 4 + 40000); max = Math.max(max, f?.max ?? 0); if (f && f.max === max) top = f.top;
      for (const [k, v] of Object.entries(f?.by ?? {})) seen[k] = { n: (seen[k]?.n ?? 0) + v.n, max: Math.max(seen[k]?.max ?? 0, v.max) };
      return f; };
    let top = null;
    if (levels[i - 1] !== level - 1) running = false; // a new run, not a level-up
    for (; tries < 4; tries++) {
      up = null;
      if (!running) await start(level);
      else up = await frames(1500, `__game.registry.get('session').skipTo(${level}),`); // in one go, so the first frame of the new level is timed too
      r = up && up.status !== 'playing' ? up : await frames(playMs(level)); running = r?.status === 'playing';
      if (running) break;
    }
    await send('HeapProfiler.collectGarbage'); if (r) r.heapMB = await js('Math.round(performance.memory.usedJSHeapSize / 104857.6) / 10');
    const bi = Math.ceil(level / 5), need = (terrain[bi - 1].pieces ?? []).filter(p => p.stage <= (level - 1) % 5 + 1).flatMap(p => MUST[p.family]);
    const missing = [...new Set(need)].filter(k => !seen[k]), ok = max <= LIMIT_MS * slow && running && errors.length === 0; if (!ok) bad++;
    results.push({ ...r, level, ok, max, top, tries: tries + 1, levelUpMax: up?.max, missing, by: seen, errors: errors.splice(0) });
    const worst = Object.entries(seen).sort((a, b) => b[1].max - a[1].max).slice(0, 3).map(([k, v]) => `${k} ${v.max}`).join(', ');
    console.log(`L${level}`.padEnd(4), ok ? 'ok  ' : 'BAD ', `work per frame: p50 ${r?.work50} p95 ${r?.work95} max ${max} ms${up ? ` (level-up ${up.max})` : ''} | frame p50 ${r?.p50} | heap ${r?.heapMB} MB, ${r?.boardSprites} sprites, ${r?.textures} textures | worst: ${worst}${max > 60 ? ` [${JSON.stringify(top)}]` : ''}${tries ? ` | ${tries} earlier tries, counted` : ''}${missing.length ? ` | not seen here: ${missing.join(', ')}` : ''}${running ? '' : ` | bot died: ${r?.cause}`}`);
  }
  for (const k of [...new Set(terrain.flatMap(b => (b.pieces ?? []).flatMap(p => (results.some(r => Math.ceil(r.level / 5) === b.biome && (r.level - 1) % 5 + 1 >= p.stage) ? MUST[p.family] : []))))])
    if (!results.some(r => r.by[k])) { bad++; console.log(`BAD  never seen on any level: ${k}`); }
  if (out) writeFileSync(out, JSON.stringify(results, null, 1));
  ws.close();
} catch (e) { bad++; console.error('frameCheck:', e.message); } finally {
  await cleanUp();
}
process.exitCode = bad ? 1 : 0;
