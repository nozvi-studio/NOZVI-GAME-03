// Where the time goes between two boot marks, on the phone. Setup in README.md (build with --sourcemap).
// Marks: boot:loading, loadingShown, realLoadDone, loadingLeft, heroRig, homeSettled (1.2 s later). Env BASE=https://localhost/ for the app.
// Usage (repo root): node docs/design/resource-loading/bootTrace.mjs PORT DIST OUT.json [fromMark] [toMark]
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { SourceMapConsumer } = createRequire(path.join(process.cwd(), 'package.json'))('source-map-js');
const [, , port, dist, out, from = 'loadingShown', to = 'realLoadDone'] = process.argv, base = process.env.BASE ?? `http://localhost:${port}/`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tab = (await (await fetch('http://127.0.0.1:9333/json/list')).json()).find(t => t.type === 'page' && t.url.startsWith(process.env.BASE ?? 'http://localhost:519'));
if (!tab) { console.error('no game tab'); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
let id = 0, done; const pend = new Map(), evs = [];
const send = (m, p = {}) => new Promise((r, j) => { pend.set(++id, d => d.error ? j(new Error(m + ' ' + d.error.message)) : r(d.result)); ws.send(JSON.stringify({ id, method: m, params: p })); });
ws.onmessage = e => { const d = JSON.parse(e.data); if (d.id) { pend.get(d.id)?.(d); return; } if (d.method === 'Tracing.dataCollected') for (const x of d.params.value) evs.push(x); if (d.method === 'Tracing.tracingComplete') done(); };
const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true })).result?.value;
await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const s=new Set(),mk=n=>{if(!s.has(n)){s.add(n);performance.mark('B:'+n)}};const k=()=>{const b=document.body?.dataset.bootState;if(b)mk('boot:'+b);const g=window.__game;if(g){const B=g.scene.getScene('Boot');if(B?.view)mk('loadingShown');if(B?.realDone)mk('realLoadDone');if(B?.left)mk('loadingLeft');if(g.registry.get('metaSnakeRigReady')&&!s.has('heroRig')){mk('heroRig');setTimeout(()=>mk('homeSettled'),1200)}}requestAnimationFrame(k)};requestAnimationFrame(k);window.__s=s})()` });
await send('Tracing.start', { transferMode: 'ReportEvents', categories: '-*,devtools.timeline,blink.user_timing,v8.execute,gpu,disabled-by-default-devtools.timeline,disabled-by-default-v8.cpu_profiler' });
await send('Page.navigate', { url: base + '?debug=1' });
const until = async (x, s) => { const a = Date.now(); while (Date.now() - a < s * 1000) { if (await ev(x).catch(() => 0)) return true; await sleep(200); } return false; };
await until(`document.body?.dataset.bootState==='intro'`, 20); await sleep(1200);
for (const type of ['touchStart', 'touchEnd']) { await send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x: 150, y: 300 }] : [] }); await sleep(50); }
const ok = await until(`window.__s?.has('${to}')`, 40); await sleep(300);
const fin = new Promise(r => { done = r; }); await send('Tracing.end'); await fin;
await send('Page.navigate', { url: base + 'fonts/OFL.txt' }); ws.close(); fs.writeFileSync(out, JSON.stringify(evs)); if (!ok) { console.error('mark not reached:', to); process.exit(1); }
const mark = n => evs.filter(e => e.name === 'B:' + n).at(-1), A = mark(from), Z = mark(to), pid = A.pid, tid = A.tid, t0 = A.ts, t1 = Z.ts;
console.log(`window ${from} -> ${to}: ${((t1 - t0) / 1000).toFixed(0)} ms`);
// main-thread self time by trace event
const X = evs.filter(e => e.ph === 'X' && e.pid === pid && e.tid === tid && e.dur && e.ts < t1 && e.ts + e.dur > t0).sort((a, b) => a.ts - b.ts || b.dur - a.dur);
const self = new Map(), st = []; for (const e of X) { while (st.length && st.at(-1).ts + st.at(-1).dur <= e.ts) st.pop(); self.set(e.name, (self.get(e.name) ?? 0) + e.dur); if (st.length) self.set(st.at(-1).name, self.get(st.at(-1).name) - e.dur); st.push(e); }
console.log('-- main thread self ms by event'); for (const [n, d] of [...self].sort((a, b) => b[1] - a[1]).slice(0, 14)) console.log((d / 1000).toFixed(0).padStart(6), n);
// other threads: image decode etc.
const oth = new Map(); for (const e of evs) if (e.ph === 'X' && e.dur && !(e.pid === pid && e.tid === tid) && e.ts >= t0 && e.ts < t1 && /decode|image|teximage|upload/i.test(e.name)) oth.set(e.name, (oth.get(e.name) ?? 0) + e.dur);
console.log('-- other threads (image-like)'); for (const [n, d] of [...oth].sort((a, b) => b[1] - a[1]).slice(0, 8)) console.log((d / 1000).toFixed(0).padStart(6), n);
// CPU samples
const nodes = new Map(), samples = []; const prof = evs.filter(e => e.name === 'Profile' && e.pid === pid).map(e => e.id); const start = new Map(evs.filter(e => e.name === 'Profile').map(e => [e.id, e.args.data.startTime]));
for (const pidp of new Set(prof)) { let t = start.get(pidp); for (const c of evs.filter(e => e.name === 'ProfileChunk' && e.id === pidp).sort((a, b) => a.ts - b.ts)) { const d = c.args.data; for (const n of d.cpuProfile?.nodes ?? []) nodes.set(pidp + n.id, { ...n, parent: n.parent ? pidp + n.parent : null }); (d.cpuProfile?.samples ?? []).forEach((s, i) => { t += d.timeDeltas[i]; samples.push([t, d.timeDeltas[i], pidp + s]); }); } }
const maps = new Map(); for (const f of fs.readdirSync(dist + '/assets')) if (f.endsWith('.js.map')) maps.set(f.slice(0, -4), new SourceMapConsumer(JSON.parse(fs.readFileSync(`${dist}/assets/${f}`, 'utf8'))));
const nm = n => { const f = n.callFrame, m = maps.get(f.url?.split('/').pop()?.split('?')[0]); if (!m || !(f.lineNumber >= 0)) return `(${f.functionName})`; const o = m.originalPositionFor({ line: f.lineNumber + 1, column: f.columnNumber }); return `${(o.source ?? '?').replace(/^.*node_modules\//, 'nm/').replace(/^(\.\.\/)+/, '').replace(/^.*NOZVI-GAME-03\//, '')}:${o.line} ${f.functionName}`; };
const fn = new Map(), own = new Map(); let tot = 0; for (const [t, dt, k] of samples) { if (t < t0 || t > t1 || !nodes.has(k)) continue; tot += dt; const n = nodes.get(k); const a = nm(n); fn.set(a, (fn.get(a) ?? 0) + dt); let c = k, r = null; while (c) { const s = nm(nodes.get(c)); if (/(^|\/)src\/(?!.*vendor)/.test(s) && !s.startsWith('nm/')) { r = s; break; } c = nodes.get(c).parent; } if (r) own.set(r, (own.get(r) ?? 0) + dt); }
const busy = new Map(); for (const e of evs) if (e.ph === 'X' && e.dur && /RunTask/.test(e.name) && e.ts >= t0 && e.ts < t1) { const k = `${e.pid}:${e.tid}`; const b = busy.get(k) ?? { ms: 0, long: [] }; b.ms += e.dur; if (e.dur > 40000) b.long.push([(e.ts - t0) / 1000 | 0, e.dur / 1000 | 0]); busy.set(k, b); }
const tn = new Map(evs.filter(e => e.name === 'thread_name').map(e => [`${e.pid}:${e.tid}`, e.args.name]));
console.log('-- threads: busy ms, tasks over 40 ms as [start, length]'); for (const [k, b] of [...busy].sort((a, c) => c[1].ms - a[1].ms).slice(0, 7)) console.log((b.ms / 1000).toFixed(0).padStart(6), tn.get(k) ?? k, JSON.stringify(b.long));
const big = evs.filter(e => e.ph === 'X' && e.dur > 40000 && e.ts >= t0 && e.ts < t1 && !/RunTask|ThreadController|Scheduler/.test(e.name)).sort((a, c) => a.ts - c.ts); console.log('-- events over 40 ms'); for (const e of big.slice(0, 30)) console.log(`${((e.ts - t0) / 1000).toFixed(0).padStart(6)} ${(e.dur / 1000).toFixed(0).padStart(5)} ms ${tn.get(`${e.pid}:${e.tid}`) ?? ''} ${e.name} ${JSON.stringify(e.args?.data ?? e.args ?? {}).slice(0, 110)}`);
console.log(`-- CPU self ms by function (sampled ${(tot / 1000).toFixed(0)} ms)`); for (const [n, d] of [...fn].sort((a, b) => b[1] - a[1]).slice(0, 16)) console.log((d / 1000).toFixed(0).padStart(6), n);
console.log('-- inclusive ms by first own frame'); for (const [n, d] of [...own].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log((d / 1000).toFixed(0).padStart(6), n);
