// Where the time goes in each dock tab switch, on the phone: main thread, compositor/raster and GPU thread. Setup in README.md.
// Usage: node tabTrace.mjs OUT.json [ROUNDS]   (env BASE=https://localhost/ for the app)
import fs from 'node:fs';
const [, , out, rounds = '2'] = process.argv, base = process.env.BASE ?? `http://localhost:${process.env.PORT ?? 5191}/`, sleep = ms => new Promise(r => setTimeout(r, ms));
const tab = (await (await fetch('http://127.0.0.1:9333/json/list')).json()).find(t => t.type === 'page' && t.url.startsWith(process.env.BASE ?? 'http://localhost:519'));
if (!tab) { console.error('no game tab'); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let id = 0, done; const pend = new Map(), evs = [];
ws.onmessage = e => { const d = JSON.parse(e.data); if (d.id) pend.get(d.id)?.(d); else if (d.method === 'Tracing.dataCollected') for (const x of d.params.value) evs.push(x); else if (d.method === 'Tracing.tracingComplete') done(); };
const send = (m, p = {}) => new Promise((r, j) => { pend.set(++id, d => d.error ? j(new Error(m + d.error.message)) : r(d.result)); ws.send(JSON.stringify({ id, method: m, params: p })); });
const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.value;
const until = async (x, s) => { const a = Date.now(); while (Date.now() - a < s * 1000) { if (await ev(x).catch(() => 0)) return true; await sleep(80); } return false; };
const tapAt = async (x, y) => { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(40); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
await send('Page.enable'); await send('Page.navigate', { url: base + '?debug=1' }); await until(`document.body?.dataset.bootState==='intro'`, 20); await sleep(1500); await tapAt(150, 300);
if (!await until(`document.getElementById('ui-root')?.classList.contains('d4-live-bg')`, 40)) { console.error('Home did not open'); process.exit(1); } await sleep(4000);
await send('Tracing.start', { transferMode: 'ReportEvents', categories: '-*,toplevel,devtools.timeline,blink.user_timing,cc,gpu,viz,disabled-by-default-devtools.timeline' });
for (let i = 1; i <= +rounds; i++) for (const t of ['skin', 'skill', 'settings', 'shop', 'centre']) { const p = await ev(`(()=>{const b=document.querySelector('[data-qa=nav-${t}]').getBoundingClientRect();return[b.x+b.width/2,b.y+b.height/2]})()`); await ev(`performance.mark('T:${t}:${i}')`); await tapAt(...p); await sleep(1500); }
const fin = new Promise(r => { done = r; }); await send('Tracing.end'); await fin; await send('Page.navigate', { url: base + 'fonts/OFL.txt' }); ws.close(); fs.writeFileSync(out, JSON.stringify(evs));
const names = new Map(evs.filter(e => e.name === 'thread_name').map(e => [`${e.pid}:${e.tid}`, e.args.name])), marks = evs.filter(e => e.name?.startsWith('T:')).sort((a, b) => a.ts - b.ts);
const X = evs.filter(e => e.ph === 'X' && e.dur).sort((a, b) => a.ts - b.ts || b.dur - a.dur);
for (const m of marks) { const a = m.ts, z = a + 1.2e6, by = new Map(); for (const e of X) { if (e.ts < a || e.ts >= z) continue; const k = names.get(`${e.pid}:${e.tid}`) ?? `${e.pid}:${e.tid}`; (by.get(k) ?? by.set(k, []).get(k)).push(e); }
  console.log(`\n## ${m.name}`); for (const [k, L] of by) { const self = new Map(), st = []; let busy = 0; for (const e of L) { while (st.length && st.at(-1).ts + st.at(-1).dur <= e.ts) st.pop(); if (!st.length) busy += e.dur; else self.set(st.at(-1).name, self.get(st.at(-1).name) - e.dur); self.set(e.name, (self.get(e.name) ?? 0) + e.dur); st.push(e); }
    if (busy < 40000) continue; const long = L.filter(e => e.dur > 30000).slice(0, 5).map(e => `${e.name}@${((e.ts - a) / 1000).toFixed(0)}+${(e.dur / 1000).toFixed(0)}`);
    console.log(`${k}: busy ${(busy / 1000).toFixed(0)} ms | self: ${[...self].sort((p, q) => q[1] - p[1]).slice(0, 7).map(([n, d]) => `${n} ${(d / 1000).toFixed(0)}`).join(', ')}${long.length ? ` | long: ${long.join(' ')}` : ''}`); } }
