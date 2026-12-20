// Meta tabs redesign r1: builds every static frame. Mockup only (never shipped).
// ?frame=<tab>-<variant>-<dock>-<size> shows one frame full viewport (for PNG capture); no query = the gallery.
const P = '../../../../../public/';
const SIZES = { 360: { W: 360, H: 640 }, 390: { W: 390, H: 844 } };
const DOCKS = { v1: { bar: 92, coinTop: 111 }, slim: { bar: 76, coinTop: 90 } };

// Reuse the approved icon SVGs and wordmark from the A v1 dock mockup.
const src = await (await fetch('../home-bottom-nav.html')).text();
const doc = new DOMParser().parseFromString(src, 'text/html');
const svg = (n) => doc.getElementById('svg-' + n).innerHTML;
const CART = '<svg viewBox="0 0 32 32"><path d="M3 6h4.5l3 13h12.5l3-9.5H9" fill="#FFC800" stroke="#093E43" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="12" cy="25.5" r="2.6" fill="#14B8E8" stroke="#093E43" stroke-width="2"/><circle cx="22" cy="25.5" r="2.6" fill="#14B8E8" stroke="#093E43" stroke-width="2"/></svg>';
const HOUSE_GREEN = '<svg viewBox="0 0 32 32"><path d="M5 15.5L16 6l11 9.5V26a2 2 0 0 1-2 2h-5.5v-7h-7v7H7a2 2 0 0 1-2-2Z" fill="#FFFFFF" stroke="#164400" stroke-width="2.6" stroke-linejoin="round"/></svg>';
const HOUSE_CALM = '<svg viewBox="0 0 32 32"><path d="M5 15.5L16 6l11 9.5V26a2 2 0 0 1-2 2h-5.5v-7h-7v7H7a2 2 0 0 1-2-2Z" fill="#0A3E44" stroke="#0A3E44" stroke-width="2" stroke-linejoin="round"/></svg>';
const CHECK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LOCK = '<svg viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="7" rx="2" fill="#7A9A97"/><path d="M5.5 7V5.5a2.5 2.5 0 0 1 5 0V7" fill="none" stroke="#7A9A97" stroke-width="1.8"/></svg>';
const CHEV = '<svg viewBox="0 0 12 12"><path d="M2 4l4 4 4-4" fill="none" stroke="#0A3E44" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BOLT_W = '<svg viewBox="0 0 28 28"><path d="M16 3.5L6.5 15.5h6.5L11.5 24.5 21.5 12.5H15L16 3.5Z" fill="#18E8FF" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>';
const SPK = '<svg class="i" viewBox="0 0 32 32"><path d="M5 12h5l7-6v20l-7-6H5z" fill="#FFA62B" stroke="#0A3E44" stroke-width="2.2" stroke-linejoin="round"/><path d="M21 11.5c2 2.5 2 6.5 0 9M24.5 8c3.5 4.5 3.5 11.5 0 16" fill="none" stroke="#26B8B4" stroke-width="2.4" stroke-linecap="round"/></svg>';
const PHN = '<svg class="i" viewBox="0 0 32 32"><rect x="10" y="4" width="12" height="24" rx="3" fill="#B88BFF" stroke="#0A3E44" stroke-width="2.2"/><rect x="12.5" y="8" width="7" height="13" rx="1.5" fill="#E6F7F5"/><path d="M5 11v10M27 11v10" stroke="#26B8B4" stroke-width="2.4" stroke-linecap="round"/></svg>';
const MOT = '<svg class="i" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="#E6F7F5" stroke="#0A3E44" stroke-width="2.2"/><path d="M9 17c3-6 5 6 7 0s4 6 7 0" fill="none" stroke="#26B8B4" stroke-width="2.4" stroke-linecap="round"/></svg>';
const GLOBE = '<svg class="i" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="#5CEAE2" stroke="#0A3E44" stroke-width="2.2"/><path d="M5 16h22M16 5c-5 6-5 16 0 22M16 5c5 6 5 16 0 22" fill="none" stroke="#0A3E44" stroke-width="1.8"/></svg>';

const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';');

function pills(info) {
  return `<div class="top"><span class="pill"><i class="coin"></i>1,250</span><span class="pill"><i class="mrb"></i>46</span>${info ? '<span class="info">i</span>' : ''}</div>`;
}
const title = (t) => `<div class="title">${t}</div>`;

function dock(kind, active) {
  const slim = kind === 'slim';
  const home = active === 'home';
  const on = (k) => (active === k ? ' on' : '');
  const shopMark = slim ? '<span class="dot sky"></span>' : '<span class="badge">46</span>';
  const coin = home
    ? `<div class="coin play">${svg('play')}</div>`
    : slim ? `<div class="coin calm">${HOUSE_CALM}</div>` : `<div class="coin">${HOUSE_GREEN}</div>`;
  return `<nav class="dock ${kind}">
    <div class="tab${on('shop')}"><div class="ico">${CART}${shopMark}</div><span class="lbl">Shop</span></div>
    <div class="tab${on('skins')}"><div class="ico">${svg('crown')}<span class="dot"></span></div><span class="lbl">Skins</span></div>
    <div class="center">${coin}</div>
    <div class="tab${on('skills')}"><div class="ico"><span class="bolt">${svg('bolt')}</span></div><span class="lbl">Skills</span></div>
    <div class="tab${on('settings')}"><div class="ico">${svg('gear')}</div><span class="lbl">Settings</span></div>
    <div class="gesture"></div></nav>`;
}

function frame(id, size, dockKind, inner, extraClass = '', extraStyle = {}) {
  const { W, H } = SIZES[size]; const d = DOCKS[dockKind];
  const st = css({ '--W': W + 'px', '--H': H + 'px', '--bar': d.bar, '--coinTop': d.coinTop, ...extraStyle });
  return `<div class="ph ${extraClass}" id="f-${id}" style="${st}">${inner}</div>`;
}

// ---------- Home ----------
function home(opt, size, dk) {
  const { H } = SIZES[size]; const d = DOCKS[dk];
  const cb = d.coinTop + 16;
  const a = opt === 'a';
  const wmW = a ? 210 : 196, wmTop = a ? 64 : 56, wmH = wmW * 132 / 340;
  const heroPx = a ? 124 : 112;
  const zt = wmTop + wmH + 8;
  const cardBottom = d.coinTop + 14;
  const zb = a ? cb : cardBottom + 54 + 8;
  const card = a ? '' : `<div class="pcard" style="bottom:${cardBottom}px"><span class="lv">LV 11</span><div class="nm">Mint Frost<small>Biome 3</small></div><div class="cp">Next checkpoint &rarr; L20<div class="bar"><b style="width:55%"></b></div></div></div>`;
  return `${pills(false)}
    <div class="wm" style="top:${wmTop}px;width:${wmW}px">${svg('wordmark')}</div>
    <div class="hstage" style="top:${zt}px;bottom:${zb}px"><div class="pool"></div>
      <div class="hbox"><div class="hero" style="width:${heroPx}px;height:${heroPx}px"></div><div class="hshadow"></div><div class="mango"></div></div></div>
    ${card}${dock(dk, 'home')}`;
}

// ---------- Shop ----------
function shop(size, dk) {
  const { W, H } = SIZES[size]; const d = DOCKS[dk];
  const bottom = d.coinTop + 8, top = 58;
  const avail = H - bottom - top;
  const Wm = Math.min(W - 24, avail * 1019 / 1544), Hm = Wm * 1544 / 1019;
  const pegs = []; // staggered rows inside the arch window (percent of the 1019 x 1544 cabinet)
  for (let r = 0; r < 8; r++) {
    const y = 27 + r * 5.4, n = r % 2 ? 6 : 7, x0 = 28, x1 = 72;
    for (let i = 0; i < n; i++) {
      const x = r % 2 ? x0 + 3 + i * ((x1 - x0 - 6) / (n - 1)) : x0 + i * ((x1 - x0) / (n - 1));
      if (r === 2 && (i === 1 || i === 6)) continue; if (r === 3 && (i === 1 || i === 5)) continue;
      pegs.push(`<img class="p" src="${P}marble/peg.png" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:1.7%">`);
    }
  }
  const pockets = [[21.4, 'chip-1'], [34.8, 'chip-2'], [48.6, 'capsule'], [62.8, 'chip-2'], [77, 'chip-1']]
    .map(([x, f]) => `<img class="p" src="${P}marble/${f}.png" style="left:${x}%;top:75.8%;width:8%">`).join('');
  const pushW = Math.max(120, Wm * 0.4);
  const arcade = `<div class="arcade"><div class="pl"></div><div class="pr"></div><div class="aw" style="left:0"></div><div class="aw" style="right:0"></div>
    <div class="win" style="display:none"></div>
    <div class="bk" style="left:3%;top:22%;width:30px;height:30px"></div><div class="bk" style="right:2%;top:30%;width:22px;height:22px"></div><div class="bk" style="left:5%;top:56%;width:18px;height:18px"></div><div class="bk" style="right:4%;top:64%;width:34px;height:34px"></div><div class="bk" style="left:2%;top:78%;width:16px;height:16px"></div>
    <div class="sp" style="left:6%;top:36%"></div><div class="sp" style="right:5%;top:48%"></div><div class="sp" style="left:4%;top:70%"></div>
    <div class="floor" style="height:${bottom + 24}px"></div></div>`;
  return `${arcade}${pills(true)}
    <div class="mach" style="width:${Wm.toFixed(1)}px;height:${Hm.toFixed(1)}px;bottom:${bottom}px">
      <img class="bd" src="${P}marble/backdrop.png">
      ${pegs.join('')}
      <img class="p" src="${P}marble/bumper-mango.png" style="left:38%;top:36%;width:11%"><img class="p" src="${P}marble/bumper-coconut.png" style="left:63%;top:34%;width:11%">
      <img class="p" src="${P}marble/rail.png" style="left:37%;top:54%;width:17%;transform:translate(-50%,-50%) rotate(8deg)"><img class="p" src="${P}marble/rail.png" style="left:62%;top:54%;width:17%;transform:translate(-50%,-50%) rotate(-8deg)">
      <img class="p" src="${P}marble/marble.png" style="left:74%;top:25%;width:3.6%">

      <img class="fr" src="${P}marble/frame.png">
      <img class="p" src="${P}marble/push.png" style="left:50%;top:90%;width:${pushW.toFixed(1)}px">
    </div>
    <div class="tag" style="bottom:${d.bar + 6}px">PLACEHOLDER BACKGROUND (final art supplied by owner)</div>
    ${dock(dk, 'shop')}`;
}

// ---------- Skins ----------
const SKINS = [['snake', 'Snake', 'eq'], ['ginger', 'Ginger', 'own'], ['pup', 'Pup', 'buy'], ['tuxedo', 'Tuxedo', 'buy'], ['capy', 'Capybara', 'own'], [null, 'Soon', 'soon']];
function skins(state, size, dk) {
  const big = size === 390;
  const heroPx = big ? 132 : 112, tileH = big ? 100 : 80, ptPx = big ? 52 : 42;
  const sel = state === 'equipped' ? 'snake' : 'pup';
  const shown = state === 'equipped' ? ['Snake', 'Default'] : ['Pup', 'Common'];
  const tiles = SKINS.map(([id, nm, k]) => {
    if (k === 'soon') return `<div class="tile soon" style="height:${tileH}px"><b>?</b>Soon</div>`;
    const cls = `tile${id === sel ? ' sel' : ''}`;
    const mark = k === 'eq' ? `<span class="ck">${CHECK}</span>` : k === 'buy' ? `<span class="lk">${LOCK}</span>` : '';
    const lab = k === 'eq' ? 'Equipped' : k === 'own' ? 'Owned' : '<span class="pr"><i></i>300</span>';
    return `<div class="${cls}" style="height:${tileH}px">${mark}<div class="pt" style="width:${ptPx}px;height:${ptPx}px;background-image:url(${P}skins/${id}/portrait.webp)"></div>${lab}</div>`;
  }).join('');
  const action = state === 'equipped'
    ? `<div class="eqlabel">${CHECK.replace('#fff', '#9BE35A')}Equipped</div>`
    : `<div class="cta buy"><i></i>BUY 300</div>`;
  return `${pills(false)}${title('SKINS')}
    <div class="zone skzone">
      <div class="skhero"><div class="sk" style="width:${heroPx}px;height:${heroPx}px;background-image:url(${P}skins/${sel}/portrait.webp)"></div>
        <div class="nmrow"><span class="n">${shown[0]}</span><span class="bdg">${shown[1]}</span></div></div>
      <div class="sgrid">${tiles}</div>${action}</div>
    ${dock(dk, 'skins')}`;
}

// ---------- Skills ----------
// Effect lines: slowmo 4000 ms (MEC-006-R19), tailSnip keep K = max(3, ceil(L/2)) + wall 3000 ms (R21, R22), shield 5000 ms breaks
// breakable solids (R24, R26), mangoRain 6-10 drops over 6000 ms (R29); costs 40/30/50/80 from config/balance.json skills.*.cost.
const SKILLS = [['slowmo', 'Slow-mo', 40, 'Slows the snake 4 s', 1], ['tailSnip', 'Tail Snip', 30, 'Halves tail, wall 3 s', 0], ['shield', 'Shield', 50, 'Breaks obstacles 5 s', 2], ['mangoRain', 'Mango Rain', 80, '6-10 mangoes in 6 s', 0]];
function skills(size, dk) {
  const cardH = size === 390 ? 150 : 124;
  const chip = (id, n) => `<div class="chip"><img src="${P}skills/${id}.webp"><em>${n}</em></div>`;
  const cards = SKILLS.map(([id, nm, cost, line, slot]) => `<div class="card${slot ? ' eqd' : ''}"><img class="ic" src="${P}skills/${id}.webp">${slot ? `<span class="sl">${slot}</span>` : ''}<span class="mana">${BOLT_W}${cost}</span><h3>${nm}</h3><p>${line}</p></div>`).join('');
  return `${pills(false)}${title('SKILLS')}
    <div class="zone" style="--cardH:${cardH}">
      <div class="tray"><span class="lab">ACTIVE<br>SLOTS</span><div class="chips">${chip('slowmo', 1)}${chip('shield', 2)}</div></div>
      <div class="cards">${cards}</div></div>
    ${dock(dk, 'skills')}`;
}

// ---------- Settings ----------
function settings(size, dk) {
  const big = size === 390;
  const slH = big ? 62 : 54, tgH = big ? 56 : 48;
  const slider = (ic, nm, pct) => `<div class="srow sl">${ic}<div class="col"><div class="hd">${nm}<span>${pct}%</span></div><div class="track"><b style="width:${pct}%"></b><u style="left:${pct}%"></u></div></div></div>`;
  const toggle = (ic, nm, on) => `<div class="srow tg">${ic}<div class="col">${nm}</div><span class="tgl${on ? '' : ' off'}"></span></div>`;
  return `${pills(false)}${title('SETTINGS')}
    <div class="zone" style="--slH:${slH};--tgH:${tgH};--setTop:${big ? 16 : 0}px">
      <div class="scard">${slider(SPK, 'Music', 70)}${slider(SPK, 'Sound effects', 85)}
        <div class="srow lg">${GLOBE}<div class="col">Language</div><span class="sel-l">English${CHEV}</span></div>
        ${toggle(PHN, 'Haptics', true)}${toggle(MOT, 'Reduced motion', false)}</div>
      <div class="ver">Mango &amp; Snake &middot; v0.4</div></div>
    ${dock(dk, 'settings')}`;
}

// ---------- Reveal (no mascot, no dock) ----------
function reveal(size) {
  const { W, H } = SIZES[size];
  const cf = [[18, 16, 1], [78, 12, 2], [10, 38, 3], [86, 34, 4], [24, 64, 2], [74, 60, 1], [50, 8, 4]]
    .map(([x, y, n]) => `<div class="rv-cf" style="left:${x}%;top:${y}%;background-image:url(${P}marble/confetti-${n}.png)"></div>`).join('');
  const cy = H * 0.42;
  return `${shop(size, 'slim').replace(/<nav class="dock[\s\S]*<\/nav>/, '').replace(/<div class="tag"[\s\S]*?<\/div>/, '')}
    <div class="rv-scrim"></div><div class="rv-rays"></div><div class="rv-halo"></div>${cf}<div class="rv-skin"></div>
    <div class="rv-rib" style="top:${cy + 112}px"></div><div class="rv-name" style="top:${cy + 150}px">Capybara</div>
    <div class="rv-hint" style="bottom:${Math.round(H * 0.07)}px">Tap anywhere to continue</div>`.replace(/<div class="top">[\s\S]*?<\/span><\/div>/, '$&');
}

// ---------- frame registry ----------
const REG = {};
for (const size of [360, 390]) for (const dk of ['v1', 'slim']) {
  const k = `${dk}-${size}`;
  REG[`home-a-${k}`] = () => frame(`home-a-${k}`, size, dk, home('a', size, dk));
  REG[`home-b-${k}`] = () => frame(`home-b-${k}`, size, dk, home('b', size, dk));
  REG[`shop-${k}`] = () => frame(`shop-${k}`, size, dk, shop(size, dk));
  REG[`skins-equipped-${k}`] = () => frame(`skins-equipped-${k}`, size, dk, skins('equipped', size, dk));
  REG[`skins-buy-${k}`] = () => frame(`skins-buy-${k}`, size, dk, skins('buy', size, dk));
  REG[`skills-${k}`] = () => frame(`skills-${k}`, size, dk, skills(size, dk));
  REG[`settings-${k}`] = () => frame(`settings-${k}`, size, dk, settings(size, dk));
}
for (const size of [360, 390]) REG[`reveal-${size}`] = () => frame(`reveal-${size}`, size, 'slim', reveal(size), 'reveal');

const q = new URLSearchParams(location.search).get('frame');
if (q) {
  document.body.classList.add('single');
  document.body.insertAdjacentHTML('afterbegin', REG[q]());
} else {
  const cap = (dk, size) => `<span class="cap ${dk}">${dk === 'v1' ? 'A v1 dock' : 'Slim dock'} &middot; ${size}x${SIZES[size].H}</span>`;
  const cell = (id, dk, size) => `<div class="cell">${cap(dk, size)}${REG[id]()}</div>`;
  const pair = (base, label) => [360, 390].map((s) => ['v1', 'slim'].map((dk) => cell(`${base}-${dk}-${s}`, dk, s)).join('')).join('');
  const sec = (h, p, base) => `<section class="tab"><h2>${h}</h2><p>${p}</p><div class="row">${pair(base)}</div></section>`;
  document.getElementById('gallery').innerHTML =
    sec('Home option (a): hero only', 'Hero 124 px with grounded shadow and a mango prop; wordmark 210 px. Leaves a calm light pool, no retention hook.', 'home-a') +
    sec('Home option (b): hero + progress card', 'Hero 112 px, wordmark 196 px, one 54 px card: level, biome, mini bar to the next checkpoint (L20). Mock values (Level 11, Mint Frost, 55%).', 'home-b') +
    sec('Shop (Marble machine)', 'No title; (i) top-right of the pill row; cabinet fills the width (or the height on 360x640) and sits on the arcade floor; PUSH at least 120 px wide. Background is a CSS placeholder for the owner-supplied arcade image.', 'shop') +
    `<section class="tab"><h2>Egg reveal</h2><p>Mascot removed; skin, ribbon and name centred; one centred "Tap anywhere to continue"; pills keep the shared style; dock hidden as today.</p><div class="row">${[360, 390].map((s) => `<div class="cell"><span class="cap">${s}x${SIZES[s].H}</span>${REG['reveal-' + s]()}</div>`).join('')}</div></section>` +
    sec('Skins: equipped skin selected', 'Hero 112 / 132 px, "Default" badge in #E6F7F5, no permanent disabled bar: a slim "Equipped" label.', 'skins-equipped') +
    sec('Skins: buyable skin selected', 'Gold BUY 300 (46 px). An owned, non-equipped skin shows the green EQUIP button in the same slot.', 'skins-buy') +
    sec('Skills', 'No mascot, no helper sentence; compact ACTIVE SLOTS tray; one-line effect text per card; at least 16 px above the dock coin.', 'skills') +
    sec('Settings', 'No scrolling at either size; Language inline; 54 px slider rows (62 on 390), 48 px toggle rows (56 on 390).', 'settings');
}
document.body.dataset.ready = '1';
