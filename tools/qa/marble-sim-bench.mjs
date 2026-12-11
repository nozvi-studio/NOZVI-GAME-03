// tools/qa/marble-sim-bench.mjs - MM-R47 simulateShot timing in headless Chrome under CPU throttling.
// Usage: start `npx vite --port 5182 --strictPort`, then `node tools/qa/marble-sim-bench.mjs --url http://localhost:5182/ --seeds 100`.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const arg = (name, dflt) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : dflt; };
const url = arg('url', 'http://localhost:5182/');
const seeds = Number(arg('seeds', '100'));
const rates = String(arg('rates', '1,4,6')).split(',').map(Number);
const useTable = process.argv.includes('--table'); // MM-R47: time simulateShot(slot, launchSeed(slot, seed))
const chrome = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean).find(p => existsSync(p));
if (!chrome) { console.error('bench: no Chrome found; set CHROME_PATH'); process.exit(1); }
const port = 9800 + Math.floor(Math.random() * 100);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'bench-'))}`,
  '--no-first-run', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function connect() {
  for (let i = 0; i < 50; i++) {
    try {
      const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
      if (page) return new WebSocket(page.webSocketDebuggerUrl);
    } catch { /* Chrome not up yet */ }
    await sleep(200);
  }
  throw new Error('bench: no DevTools page');
}
const ws = await connect();
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let id = 0; const waiting = new Map();
ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); } });
const send = (method, params = {}) => new Promise(r => { const n = ++id; waiting.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const evaluate = async expr => {
  const m = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (m.result?.exceptionDetails) throw new Error(JSON.stringify(m.result.exceptionDetails));
  return m.result.result.value;
};

await send('Page.enable');
await send('Page.navigate', { url });
await sleep(3000);
const stats = a => { const s = [...a].sort((x, y) => x - y); const q = p => s[Math.min(s.length - 1, Math.ceil(s.length * p) - 1)];
  return { n: s.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: s[s.length - 1] }; };
const out = [];
for (const rate of rates) {
  await send('Emulation.setCPUThrottlingRate', { rate });
  // Fresh module instance per rate (query string) so the first call is a cold call.
  const r = await evaluate(`(async () => {
    const m = await import('/src/game/marble/marbleSim.ts?bench=${rate}');
    const t = ${useTable} ? await import('/src/game/marble/launchTable.ts?bench=${rate}') : null;
    const pick = (slot, seed) => t ? t.launchSeed(slot, seed) : seed;
    const t0 = performance.now(); m.simulateShot(0, 0); const cold = performance.now() - t0;
    const perSlot = {};
    for (let slot = 0; slot < 5; slot++) {
      const ms = [];
      for (let seed = 1; seed <= ${seeds}; seed++) { const t0s = performance.now(); m.simulateShot(slot, pick(slot, seed)); ms.push(performance.now() - t0s); }
      perSlot[slot] = ms;
    }
    return { cold, perSlot };
  })()`);
  const all = Object.values(r.perSlot).flat();
  out.push({ rate, coldMs: Math.round(r.cold), warm: stats(all),
    perSlot: Object.fromEntries(Object.entries(r.perSlot).map(([k, v]) => [k, stats(v)])) });
}
console.log(JSON.stringify(out, null, 2));
ws.close(); proc.kill();
