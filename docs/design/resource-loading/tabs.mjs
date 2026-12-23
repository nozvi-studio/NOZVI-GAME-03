// How smooth the dock tabs are: taps Skins, Skills, Settings, Home (and Shop) for some rounds; prints the frames after every tap. Setup in README.md.
// Usage: node tabs.mjs ROUNDS OUT.json   (env BASE=https://localhost/ for the app, PORT otherwise; CPU=4 slows a desktop; SHOP=1 adds the Shop tab; CSS=... adds a style sheet and JS=... runs a script once Home is open, to switch one suspect off)
// 'first' is the first visit of a tab, 'again' the median of the later ones; 'lost' is the frame time beyond 33 ms, summed over 1.3 s; 'idle fps' is the last 0.5 s before the next tap.
import fs from 'node:fs';
const [, , rounds = '3', out] = process.argv, base = process.env.BASE ?? `http://localhost:${process.env.PORT ?? 5191}/`, sleep = ms => new Promise(r => setTimeout(r, ms));
const list = await (await fetch('http://127.0.0.1:9333/json/list')).json(), tab = list.find(t => t.type === 'page' && t.url.startsWith(process.env.BASE ?? 'http://localhost:519'));
if (!tab) { console.error('no game tab'); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let id = 0; const pend = new Map(), exc = [];
ws.onmessage = e => { const d = JSON.parse(e.data); if (d.id) pend.get(d.id)?.(d); else if (d.method === 'Runtime.exceptionThrown') exc.push(d.params.exceptionDetails.exception?.description?.slice(0, 160)); };
const send = (m, p = {}) => new Promise((r, j) => { pend.set(++id, d => d.error ? j(new Error(m + d.error.message)) : r(d.result)); ws.send(JSON.stringify({ id, method: m, params: p })); });
const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.value;
const until = async (x, s) => { const a = Date.now(); while (Date.now() - a < s * 1000) { if (await ev(x).catch(() => 0)) return true; await sleep(80); } return false; };
await send('Page.enable'); await send('Runtime.enable'); if (process.env.CPU) await send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{window.__f=[];window.__lt=[];let last=performance.now();const k=t=>{__f.push([t,t-last]);last=t;requestAnimationFrame(k)};requestAnimationFrame(k);new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push([e.startTime,e.duration])}).observe({type:'longtask'})})()` });
await send('Page.navigate', { url: base + '?debug=1' }); await until(`document.body?.dataset.bootState==='intro'`, 20); await sleep(1500);
const tapAt = async (x, y) => { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(40); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
await tapAt(150, 300); if (!await until(`document.getElementById('ui-root')?.classList.contains('d4-live-bg')`, 60)) { console.error('Home did not open'); process.exit(1); } await sleep(3000); if (process.env.CSS) await ev(`document.head.appendChild(Object.assign(document.createElement('style'),{textContent:${JSON.stringify(process.env.CSS)}})),0`); if (process.env.JS) console.log('js', await ev(process.env.JS)); await sleep(1000);
const build = await ev(`[...document.scripts,...document.querySelectorAll('link')].map(e=>(e.src||e.href).match(/main-[^.]+/)?.[0]).find(Boolean)??performance.getEntriesByType('resource').map(e=>e.name.match(/main-[^.]+(?=\\.js)/)?.[0]).find(Boolean)`), rows = [], seen = new Set();
for (let i = 1; i <= +rounds; i++) for (const t of ['skin', 'skill', 'settings', ...(process.env.SHOP ? ['shop'] : []), 'centre']) {
  const p = await ev(`(()=>{const b=document.querySelector('[data-qa=nav-${t}]').getBoundingClientRect();return[b.x+b.width/2,b.y+b.height/2]})()`), t0 = await ev('performance.now()'); await tapAt(...p); await sleep(1500);
  const f = await ev(`__f.filter(x=>x[0]>${t0}).map(x=>[x[0]-${t0},x[1]])`); await ev('__f.length=0');
  const sw = f.filter(x => x[0] < 1300).map(x => x[1]), idle = f.filter(x => x[0] > 1000).map(x => x[1]);
  const at = await ev(`document.querySelector('[data-ui-active]')?.dataset.qa`); seen.add(`${t}>${at}`);
  rows.push({ i, t, worst: Math.max(...sw), lost: sw.reduce((s, x) => s + Math.max(0, x - 33), 0), idle: 1000 * idle.length / idle.reduce((s, x) => s + x, 0) }); }
const med = a => { if (!a.length) return '-'; a = a.sort((x, y) => x - y); return a[a.length >> 1].toFixed(0); };
console.log(`build ${build}, ${rounds} rounds | tab: first worst/lost ms, again worst/lost ms, idle fps`);
console.log([...new Set(rows.map(r => r.t))].map(t => { const R = rows.filter(r => r.t === t), A = R.slice(1); return `${t === 'centre' ? 'home' : t}: ${R[0].worst.toFixed(0)}/${R[0].lost.toFixed(0)}, ${med(A.map(r => r.worst))}/${med(A.map(r => r.lost))}, ${med(R.map(r => r.idle))}`; }).join(' | '));
console.log('screens', [...seen].join(' ')); console.log('errors', exc.length, exc[0] ?? ''); if (out) fs.writeFileSync(out, JSON.stringify({ build, rows })); await send('Page.navigate', { url: base + 'fonts/OFL.txt' }); ws.close();
