// tools/qa/device.mjs - drive the game tab in Chrome on an Android phone over adb-forwarded DevTools (no dependency).
// Setup: `npx vite build --mode debug --sourcemap` (a production build has no `?debug=1`), `npx vite preview --host --port 5181 --strictPort`, `adb reverse tcp:5181 tcp:5181`,
// `adb forward tcp:9333 localabstract:chrome_devtools_remote`, open http://localhost:5181/?debug=1 in Chrome on the phone.
// Steps: go:URL reload wait:MS tap:X,Y click:TEXT eval:JS evalfile:FILE fps:MS shot:FILE inject (frame recorder before reload)
//        profile:MS|FILE profstart profstop:FILE tracestart tracestop:FILE. In-run bot: evalfile:tools/qa/deviceBot.js.
// Only ever attaches to the tab whose URL contains GAME (other tabs are private).
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const GAME = process.env.GAME_HOST ?? 'localhost:518';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const list = await (await fetch('http://127.0.0.1:9333/json/list')).json();
const tab = list.find((t) => t.type === 'page' && t.url.includes(GAME));
if (!tab) { console.error('device: no game tab open'); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((r) => { ws.onopen = r; });
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id; pending.set(i, (d) => (d.error ? rej(new Error(`${method}: ${d.error.message}`)) : res(d.result)));
  ws.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails.exception?.description ?? r.exceptionDetails));
  return r.result?.value;
};
// Frame-time sampler: rAF deltas over `ms`; reports p50/p95/p99/max and frames over 33 ms.
const FPS = (ms) => `new Promise((res) => { const d = []; let last = performance.now(); const end = last + ${ms};
  const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else {
    d.sort((a, b) => a - b); const q = (p) => +d[Math.min(d.length - 1, Math.floor(p * d.length))].toFixed(1);
    res({ frames: d.length, fps: +(d.length / (${ms} / 1000)).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: +d[d.length - 1].toFixed(1), over33: d.filter((x) => x > 33.4).length }); } };
  requestAnimationFrame(f); })`;

try {
  for (const step of process.argv.slice(2)) {
    const cut = step.indexOf(':'), k = cut < 0 ? step : step.slice(0, cut), v = cut < 0 ? '' : step.slice(cut + 1);
    const nums = () => v.split(',').map(Number);
    if (k === 'go') await send('Page.navigate', { url: v });
    else if (k === 'inject') await send('Page.enable'), await send('Page.addScriptToEvaluateOnNewDocument', { source: `window.__rec = { long: [], tasks: [], n: 0 };
      (() => { let last = performance.now(); const f = (t) => { const d = t - last; last = t; __rec.n++; if (d > 33.4) __rec.long.push([Math.round(t), Math.round(d)]); requestAnimationFrame(f); }; requestAnimationFrame(f);
      __rec.scenes = []; let prev = ''; setInterval(() => { const g = window.__game; const k = g ? g.scene.getScenes(true).map((s) => s.sys.settings.key).join('+') : 'nogame'; if (k !== prev) { prev = k; __rec.scenes.push([Math.round(performance.now()), k]); } }, 50);
      try { new PerformanceObserver((l) => { for (const e of l.getEntries()) __rec.tasks.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch {} })();` });
    else if (k === 'reload')await send('Page.reload', { ignoreCache: true });
    else if (k === 'wait') await sleep(Number(v));
    else if (k === 'tap') { const [x, y] = nums(); await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(60); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else if (k === 'swipe') { const [x1, y1, x2, y2] = nums(); const t = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      await t('touchStart', x1, y1); for (let i = 1; i <= 6; i++) { await t('touchMove', x1 + (x2 - x1) * i / 6, y1 + (y2 - y1) * i / 6); await sleep(16); } await t('touchEnd'); }
    else if (k === 'fps')console.log(`fps ${v}ms`, JSON.stringify(await evaluate(FPS(Number(v)))));
    else if (k === 'evalfile') console.log(JSON.stringify(await evaluate((await import('node:fs')).readFileSync(v, 'utf8'))));
    else if (k === 'click') console.log(JSON.stringify(await evaluate(`(() => { const el = [...document.querySelectorAll('button,[role=button]')].find((e) => e.textContent.trim().toUpperCase().includes(${JSON.stringify(v.toUpperCase())}) && e.offsetParent); if (!el) return 'no ' + ${JSON.stringify(v)}; el.click(); return 'clicked ' + el.textContent.trim(); })()`)));
    else if (k === 'fonts') { // fonts:SELECTOR - fonts the renderer really used for that element's text
      await send('DOM.enable'); await send('CSS.enable'); const { root } = await send('DOM.getDocument', { depth: 1 });
      const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: v });
      if (!nodeId) console.log(v, 'not found'); else console.log(v, JSON.stringify((await send('CSS.getPlatformFontsForNode', { nodeId })).fonts)); }
    else if (k === 'cdp') { const bar = v.indexOf('|'); console.log(JSON.stringify(await send(bar < 0 ? v : v.slice(0, bar), bar < 0 ? {} : JSON.parse(v.slice(bar + 1))))); }
    else if (k === 'tracestart') { globalThis.__ev = []; ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.method === 'Tracing.dataCollected') __ev.push(...d.params.value); if (d.method === 'Tracing.tracingComplete') globalThis.__done?.(); });
      await send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,v8.execute,blink,cc,gpu', transferMode: 'ReportEvents' }); }
    else if (k === 'tracestop') { const done = new Promise((r) => { globalThis.__done = r; }); await send('Tracing.end'); await done; writeFileSync(v, JSON.stringify(__ev));
      // Long main-thread events (> 50 ms) with their top child events
      const main = __ev.filter((e) => e.ph === 'X' && e.dur > 50000).sort((a, b) => a.ts - b.ts);
      for (const e of main.slice(0, 40)) console.log(`${(e.dur / 1000).toFixed(0).padStart(5)} ms  tid ${e.tid}  ${e.name}  ${JSON.stringify(e.args?.data ?? {}).slice(0, 90)}`); }
    else if (k === 'profstart') { await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 500 }); await send('Profiler.start'); }
    else if (k === 'profstop') { const { profile } = await send('Profiler.stop'); writeFileSync(v, JSON.stringify(profile)); console.log('profile', v); }
    else if (k === 'profile') {
      const [ms, out] = [Number(v.split('|')[0]), v.split('|')[1]];
      await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 500 }); await send('Profiler.start');
      await sleep(ms); const { profile } = await send('Profiler.stop'); writeFileSync(out, JSON.stringify(profile));
      const byId = new Map(profile.nodes.map((n) => [n.id, n])), self = new Map(); let total = 0;
      const dt = profile.timeDeltas; profile.samples.forEach((id, i) => { const n = byId.get(id), f = n.callFrame;
        const name = `${f.functionName || '(anon)'} ${(f.url.split('/').pop() || '')}:${f.lineNumber + 1}:${f.columnNumber + 1}`; self.set(name, (self.get(name) ?? 0) + (dt[i] ?? 0)); total += dt[i] ?? 0; });
      console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([n, t]) => `${(100 * t / total).toFixed(1).padStart(5)}%  ${n}`).join('\n'));
    }
    else if (k === 'eval')console.log(JSON.stringify(await evaluate(v)));
    else if (k === 'shot') { const r = await send('Page.captureScreenshot', { format: 'png' }); mkdirSync(dirname(v), { recursive: true }); writeFileSync(v, Buffer.from(r.data, 'base64')); console.log('shot', v); }
    else throw new Error(`device: unknown step ${step}`);
  }
} catch (e) { console.error(String(e)); process.exitCode = 1; }
ws.close();


