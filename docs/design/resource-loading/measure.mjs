// Boot / Home / PLAY profile of the game tab on the phone. Setup in README.md. Env: HOME_MS (stay on Home with HOME_ONLY), PORT, BASE (https://localhost/ = the APK's WebView), X (spike switches), HOME_ONLY=1, QUICK_PLAY=1 (tap PLAY as soon as Home is live), NONET=1, TAP_MS, NET4G=1. Usage: node measure.mjs OUT_DIR LABEL cold|warm [marble]
import fs from 'node:fs';
const [,,out,label,cache='cold',marble='']=process.argv;const base=process.env.BASE??`http://localhost:${process.env.PORT??5191}/`,X=process.env.X??'',HOME_ONLY=!!process.env.HOME_ONLY,TAP_MS=+(process.env.TAP_MS??1500);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const tab=(await(await fetch('http://127.0.0.1:9333/json/list')).json()).find(t=>t.type==='page'&&t.url.startsWith(process.env.BASE??'http://localhost:519'));if(!tab){console.error('no game tab');process.exit(1)}
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0,ts0=0;const pend=new Map(),reqs=new Map(),exc=[];
const send=(m,p={})=>new Promise((r,j)=>{pend.set(++id,d=>d.error?j(new Error(m+' '+d.error.message)):r(d.result));ws.send(JSON.stringify({id,method:m,params:p}))});
ws.onmessage=e=>{const d=JSON.parse(e.data);if(d.id){pend.get(d.id)?.(d);return}const p=d.params;
 if(d.method==='Network.requestWillBeSent'&&p.request.url.startsWith('http')){ts0||=p.timestamp;reqs.set(p.requestId,{u:p.request.url.replace(/^https?:\/\/[^/]+/,''),s:p.timestamp-ts0})}
 if(d.method==='Network.loadingFinished'){const r=reqs.get(p.requestId);if(r){r.e=p.timestamp-ts0;r.b=p.encodedDataLength}}
 if(d.method==='Runtime.consoleAPICalled'&&p.type==='error')exc.push('console: '+p.args.map(a=>a.value??a.description).join(' ').slice(0,160));
 if(d.method==='Runtime.exceptionThrown')exc.push(p.exceptionDetails.exception?.description?.slice(0,200))};
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description);return r.result.value};
const NONET=!!process.env.NONET; // control run: no Network domain, so DevTools does not observe the requests
await send('Page.enable');if(!NONET)await send('Network.enable');if(!NONET)await send('Runtime.enable');
if(process.env.NET4G)await send('Network.emulateNetworkConditions',{offline:false,latency:85,downloadThroughput:9e6/8,uploadThroughput:1.5e6/8});
if(!NONET)await send('Network.setCacheDisabled',{cacheDisabled:cache==='cold'});
if(!marble&&!NONET)await send('Network.setBlockedURLs',{urls:['f','b','p','e','c','s','m','t','h'].map(c=>`*/marble/${c}*`).concat('*/marble/rail.png','*/marble/ribbon*')}); // debug=1 unlocks the machine; a new player never loads it
// in-page recorder: phases, frame gaps, long tasks (page clock, no polling over adb)
await send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const R=window.__r={m:{},f:[],lt:[]};let last=performance.now();const mk=n=>{if(!(n in R.m))R.m[n]=Math.round(performance.now())};
new PerformanceObserver(l=>{for(const e of l.getEntries())R.lt.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true});
const tick=t=>{R.f.push([Math.round(t),+(t-last).toFixed(1)]);last=t;const b=document.body?.dataset.bootState;if(b)mk('boot:'+b);const g=window.__game;if(g){for(const s of g.scene.getScenes(true))mk('scene:'+s.sys.settings.key);const B=g.scene.getScene('Boot');if(B?.view)mk('loadingShown');if(B?.realDone)mk('realLoadDone');if(B?.left)mk('loadingLeft');if(g.registry.get('metaBgReady'))mk('metaBg');if(g.registry.get('metaSnakeRigReady'))mk('rigReady');if(document.getElementById('ui-root')?.classList.contains('d4-live-bg')&&g.registry.get('metaSnakeRigReady'))mk('heroRig')}requestAnimationFrame(tick)};requestAnimationFrame(tick)})()`});
await send('Page.navigate',{url:base+'?debug=1'+(X?'&x='+X:'')});
const until=async(x,max)=>{const a=Date.now();while(Date.now()-a<max*1000){if(await ev(x).catch(()=>0))return true;await sleep(150)}return false};
const tap=async(x,y)=>{await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await sleep(50);await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})};
const shot=async n=>fs.writeFileSync(`${out}/${label}-${n}.png`,Buffer.from((await send('Page.captureScreenshot',{format:'png'})).data,'base64'));
await until(`document.body?.dataset.bootState==='intro'`,20);await sleep(TAP_MS);await tap(150,300);
const heroOk=await until(`window.__r.m['heroRig']`,40);const QUICK=!!process.env.QUICK_PLAY;if(!QUICK){await sleep(HOME_ONLY?+(process.env.HOME_MS??700):3000);await shot('home');}
const tex=`(()=>{let b=0,n=0;const seen=new Set();for(const t of Object.values(__game.textures.list))for(const s of t.source)if(!seen.has(s)){seen.add(s);n++;b+=s.width*s.height*4}return {n,mb:+(b/1048576).toFixed(1)}})()`;
const texHome=await ev(tex);let p0=0,p1=0,tPlay=0,gameOk=null,texRun=null;if(!HOME_ONLY){p0=await ev('performance.now()');if(!QUICK)await sleep(5000);p1=await ev('performance.now()');
const c=await ev(`(()=>{const b=document.querySelector('[data-qa=nav-centre]').getBoundingClientRect();return[b.x+b.width/2,b.y+b.height/2]})()`);
tPlay=await ev('performance.now()');await tap(...c);gameOk=await until(`window.__r.m['scene:Game']`,20);await sleep(3500);
texRun=await ev(tex);await shot('run');}
const r=await ev('window.__r');const gl=await ev(`(()=>{const g=__game.renderer.gl;const x=g?.getExtension('WEBGL_debug_renderer_info');return [navigator.userAgent.match(/Chrome\\/\\S+/)?.[0],innerWidth+'x'+innerHeight+'@'+devicePixelRatio,x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):'?'].join(' ')})()`);
const st=(a,b)=>{const d=r.f.filter(f=>f[0]>=a&&f[0]<b).map(f=>f[1]).sort((x,y)=>x-y);if(!d.length)return null;const q=p=>d[Math.min(d.length-1,Math.floor(p*d.length))];return{fps:+(1000*d.length/d.reduce((s,x)=>s+x,0)).toFixed(1),p50:q(.5),p95:q(.95),max:d.at(-1),over50:d.filter(x=>x>50).length}};
const m=r.m,L=[...reqs.values()];const mb=(a,b)=>+(L.filter(q=>q.s*1000>=a&&q.s*1000<b).reduce((s,q)=>s+(q.b||0),0)/1048576).toFixed(2);
const fz=(a,b)=>Math.round(r.f.filter(f=>f[0]>=a&&f[0]<b&&f[1]>50).reduce((s,f)=>s+f[1]-50,0));
const build=L.map(q=>q.u.match(/assets\/(main-[^.]+)\.js/)?.[1]).find(Boolean)??'?'; // which build really answered
const res={label,build,x:X,introFrames:st(m['boot:intro']+300,m['boot:loading']),realLoadFrames:st(m.loadingShown,m.realLoadDone),frozenLoadingMs:fz(m.loadingShown,m.loadingLeft),frozenToHomeLiveMs:fz(m['boot:loading'],m.heroRig+500),worstLoading:st(m.loadingShown,m.loadingLeft)?.max,worstHome:st(m.loadingLeft,m.heroRig+500)?.max,cache,marble:!!marble,gl,heroOk,gameOk,marks:m,loadingFrames:st(m.loadingShown,m.loadingLeft),homeEntry:st(m['scene:Home'],m.heroRig),homeIdle:QUICK?null:st(p0,p1),playToGameMs:HOME_ONLY?null:Math.round(m['scene:Game']-tPlay),playFrames:HOME_ONLY?null:st(tPlay,tPlay+3500),texHome,texRun,mbUntilHome:mb(0,m['scene:Home']),mbTotal:mb(0,1e9),longTasks:r.lt.filter(x=>x[1]>150),exc};
fs.writeFileSync(`${out}/${label}.json`,JSON.stringify({...res,reqs:L,frames:r.f},null,0));console.log(JSON.stringify(res));
await send('Page.navigate',{url:base+'fonts/OFL.txt'});ws.close();
