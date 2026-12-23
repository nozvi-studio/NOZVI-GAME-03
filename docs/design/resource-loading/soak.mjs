// Repeated work and memory over N rounds of Home -> Skins -> Skills -> Settings -> Home -> PLAY -> pause -> Home. Setup in README.md.
// Usage: node soak.mjs ROUNDS OUT.json   (env BASE, X, ADB = adb path, PKG = app id for native memory)
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const [, , rounds = '6', out] = process.argv, base = process.env.BASE ?? 'http://localhost:5191/', X = process.env.X ?? '', sleep = ms => new Promise(r => setTimeout(r, ms));
const tab = (await (await fetch('http://127.0.0.1:9333/json/list')).json()).find(t => t.type === 'page' && t.url.startsWith(process.env.BASE ?? 'http://localhost:519'));
if (!tab) { console.error('no game tab'); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let id = 0; const pend = new Map(), exc = [];
ws.onmessage = e => { const d = JSON.parse(e.data); if (d.id) pend.get(d.id)?.(d); else if (d.method === 'Runtime.exceptionThrown') exc.push(d.params.exceptionDetails.exception?.description?.slice(0, 160)); };
const send = (m, p = {}) => new Promise((r, j) => { pend.set(++id, d => d.error ? j(new Error(m + d.error.message)) : r(d.result)); ws.send(JSON.stringify({ id, method: m, params: p })); });
const ev = async x => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r.result.value; };
const until = async (x, s, n) => { const a = Date.now(); while (Date.now() - a < s * 1000) { if (await ev(x).catch(() => 0)) return; await sleep(80); } throw new Error('timeout: ' + n); };
await send('Page.enable'); await send('Runtime.enable'); await send('HeapProfiler.enable'); await send('Performance.enable');
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const C=window.__c={up:0,upMs:0,upMB:0,img:0,imgMs:0,imgMB:0,xhr:0,urls:[]};for(const P of [WebGLRenderingContext,window.WebGL2RenderingContext]){if(!P)continue;const o=P.prototype.texImage2D;P.prototype.texImage2D=function(...a){const s=a.at(-1),t=performance.now(),r=o.apply(this,a),d=performance.now()-t;C.up++;C.upMs+=d;if(s&&typeof s==='object'&&!ArrayBuffer.isView(s)){const mb=s.width*s.height*4/1048576;C.upMB+=mb;if(s instanceof HTMLImageElement){C.img++;C.imgMs+=d;C.imgMB+=mb}}return r}}const op=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u,...r){C.xhr++;C.urls.push(String(u).slice(0,60));return op.call(this,m,u,...r)}})()` });
await send('Page.navigate', { url: base + '?debug=1' + (X ? '&x=' + X : '') });
const tapAt = async (x, y) => { await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await sleep(50); await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
const tap = async sel => { const p = await ev(`(()=>{const e=${sel};if(!e)return null;const b=e.getBoundingClientRect();return[b.x+b.width/2,b.y+b.height/2]})()`); if (!p) throw new Error('missing ' + sel); await tapAt(...p); };
const qa = n => `document.querySelector('[data-qa="${n}"]')`, active = k => `window.__game?.scene.getScenes(true).some(s=>s.sys.settings.key==='${k}')`;
await until(`document.body?.dataset.bootState==='intro'`, 20, 'intro'); await sleep(1200); await tapAt(150, 300);
await until(`document.getElementById('ui-root')?.classList.contains('d4-live-bg')`, 40, 'live'); await sleep(3000);
const native = () => { if (!process.env.ADB || !process.env.PKG) return {}; const t = execFileSync(process.env.ADB, ['shell', 'dumpsys', 'meminfo', process.env.PKG], { encoding: 'utf8' }), g = re => +(t.match(re)?.[1] ?? 0) / 1024 | 0; return { appPssMB: g(/TOTAL PSS:\s+(\d+)/), graphicsMB: g(/Graphics:\s+(\d+)/) }; };
const snap = async n => { await send('HeapProfiler.collectGarbage'); const m = Object.fromEntries((await send('Performance.getMetrics')).metrics.map(q => [q.name, q.value])), c = await ev('({...__c,urls:__c.urls.splice(0)})');
  const t = await ev(`(()=>{let b=0,n=0;const S=new Set();for(const t of Object.values(__game.textures.list))for(const s of t.source)if(!S.has(s)){S.add(s);n++;b+=s.width*s.height*4}return[n,+(b/1048576).toFixed(1)]})()`);
  return { n, heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, listeners: m.JSEventListeners, tex: t[0], texMB: t[1], ...c, ...native() }; };
const S = [await snap('start')];
try { for (let i = 1; i <= +rounds; i++) {
  for (const t of ['nav-skin', 'nav-skill', 'nav-settings', 'nav-centre']) { await tap(qa(t)); await sleep(700); }
  await until(active('Home'), 5, 'Home'); await tap(qa('nav-centre')); await until(active('Game'), 15, 'Game'); await sleep(1500);
  for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await until(qa('pause-title') + '!==null', 5, 'pause'); await sleep(400);
  await tap(qa('pause-quit')); await sleep(1200);
  if (process.env.EXPLORE) { console.log(await ev(`JSON.stringify([__game.scene.getScenes(true).map(s=>s.sys.settings.key),[...document.querySelectorAll('#ui-root button')].filter(b=>b.offsetParent).map(b=>(b.dataset.qa??'')+'|'+b.className+'|'+b.textContent.trim())])`)); break; }
  if (await ev(active('Results'))) { await until(qa('results-home') + '?.offsetParent', 5, 'results home'); await tap(qa('results-home')); } await until(active('Home') + `&&document.getElementById('ui-root').classList.contains('d4-live-bg')`, 10, 'back Home'); await sleep(500); S.push(await snap(i));
} } catch (e) { console.log('STOPPED', String(e)); }
let p = S[0]; console.log('| after round | JS heap MB | DOM nodes | listeners | textures | textures MB | requests | uploads | upload ms | of which images | images MB | app PSS MB | graphics MB |\n|' + '---|'.repeat(13));
for (const s of S) { const d = k => s === S[0] ? s[k] : s[k] - p[k]; console.log(`| ${s.n} | ${s.heapMB} | ${s.nodes} | ${s.listeners} | ${s.tex} | ${s.texMB} | ${d('xhr')} | ${d('up')} | ${d('upMs').toFixed(0)} | ${d('img')} | ${d('imgMB').toFixed(1)} | ${s.appPssMB ?? '-'} | ${s.graphicsMB ?? '-'} |`); p = s; }
console.log('requests in the last round:', JSON.stringify([...new Set(S.at(-1).urls)].slice(0, 20)), 'errors:', exc.length, exc[0] ?? ''); if (out) fs.writeFileSync(out, JSON.stringify(S)); ws.close();
