// Every texImage2D call until Home is complete: source, size, main-thread ms, and which boot phase it falls in. Setup in README.md.
// Usage: node uploads.mjs PORT OUT.json   (env X = spike switches)
import fs from 'node:fs';
const [, , port, out] = process.argv, base = `http://localhost:${port}/`, sleep = ms => new Promise(r => setTimeout(r, ms));
const tab = (await (await fetch('http://127.0.0.1:9333/json/list')).json()).find(t => t.type === 'page' && t.url.startsWith('http://localhost:519'));
if (!tab) { console.error('no game tab'); process.exit(1); }
const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; }); let id = 0; const pend = new Map();
ws.onmessage = e => { const d = JSON.parse(e.data); pend.get(d.id)?.(d); };
const send = (m, p = {}) => new Promise((r, j) => { pend.set(++id, d => d.error ? j(new Error(d.error.message)) : r(d.result)); ws.send(JSON.stringify({ id, method: m, params: p })); });
const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true })).result?.value;
await send('Page.enable'); await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true });
await send('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const U=window.__u=[],M=window.__m={};const mk=n=>{if(!(n in M))M[n]=Math.round(performance.now())};
const co=URL.createObjectURL;const kind=new Map();URL.createObjectURL=b=>{const u=co.call(URL,b);kind.set(u,b.type+' '+b.size);return u};
for(const P of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){if(!P)continue;const o=P.prototype.texImage2D;P.prototype.texImage2D=function(...a){const s=a.at(-1),t=performance.now();const r=o.apply(this,a);const d=performance.now()-t;
if(s&&typeof s==='object'&&!ArrayBuffer.isView(s))U.push({t:Math.round(t),ms:+d.toFixed(2),w:s.width,h:s.height,k:s.constructor.name,src:kind.get(s.src)??(s.src??'').slice(0,40),st:new Error().stack.split('\\n').slice(2,5).map(x=>x.trim().replace(/https?:.*assets\\//,'')).join(' < ')});return r}}
const k=()=>{const g=window.__game;if(g){const B=g.scene.getScene('Boot');if(B?.showing)mk('loadingShown');if(B?.realDone)mk('realLoadDone');if(B?.left)mk('loadingLeft');if(g.registry.get('metaSnakeRigReady'))mk('heroRig')}requestAnimationFrame(k)};requestAnimationFrame(k)})()` });
await send('Page.navigate', { url: base + '?debug=1' + (process.env.X ? '&x=' + process.env.X : '') });
const until = async (x, s) => { const a = Date.now(); while (Date.now() - a < s * 1000) { if (await ev(x).catch(() => 0)) return true; await sleep(200); } return false; };
await until(`document.body?.dataset.bootState==='intro'`, 20); await sleep(1200);
for (const type of ['touchStart', 'touchEnd']) { await send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x: 150, y: 300 }] : [] }); await sleep(50); }
await until('window.__m?.heroRig', 40); await sleep(800);
const u = await ev('window.__u'), m = await ev('window.__m'); fs.writeFileSync(out, JSON.stringify({ m, u }));
await send('Page.navigate', { url: base + 'fonts/OFL.txt' }); ws.close(); console.log(JSON.stringify(m));
const ph = [['before loading shown', 0, m.loadingShown], ['real load', m.loadingShown, m.realLoadDone], ['waiting', m.realLoadDone, m.loadingLeft], ['Home', m.loadingLeft, 1e9]];
for (const [n, a, b] of ph) { const L = u.filter(x => x.t >= a && x.t < b), g = {}; for (const x of L) { const k = x.k + (/svg/.test(x.src) ? ' svg' : ''); (g[k] ??= [0, 0, 0]); g[k][0]++; g[k][1] += x.ms; g[k][2] += x.w * x.h * 4 / 1048576; } console.log(n.padEnd(22), L.length, 'uploads', L.reduce((s, x) => s + x.ms, 0).toFixed(0), 'ms |', Object.entries(g).map(([k, v]) => `${k}: n=${v[0]} ${v[1].toFixed(0)}ms ${v[2].toFixed(1)}MB`).join(' | ')); }
console.log('-- slowest'); for (const x of [...u].sort((a, b) => b.ms - a.ms).slice(0, 18)) console.log(`${x.ms.toFixed(1).padStart(6)}ms @${x.t} ${x.w}x${x.h} ${x.src} | ${x.st.slice(0, 110)}`);
