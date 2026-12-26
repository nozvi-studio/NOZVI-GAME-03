// Meta tabs redesign r2: builds every static frame. Mockup only (never shipped).
// ?frame=<id> shows one frame full viewport (for PNG capture), ids like home-360, shop-390, skins-equip-360, settings-de-360; no query = the gallery.
const P = '../../../../../public/';
const SIZES = { 360: { W: 360, H: 640 }, 390: { W: 390, H: 844 } };
// Slim dock only (critic r2): 90 px total = 76 px bar + 14 px real bottom safe band below the coin and the gesture indicator.
const DOCK = { bar: 90, coinTop: 94 };
const LABELS = {
  en: { shop: 'Shop', skins: 'Skins', skills: 'Skills', settings: 'Settings' },
  vi: { shop: 'C\u1eeda h\u00e0ng', skins: 'Skin', skills: 'K\u1ef9 n\u0103ng', settings: 'C\u00e0i \u0111\u1eb7t' }, // shipped vi nav.* (no plural forms in vi)
  de: { shop: 'Shop', skins: 'Skin', skills: 'Skill', settings: 'Optionen' }, // shipped de nav.*
};

// Reuse the approved icon SVGs and wordmark from the A v1 dock mockup.
const src = await (await fetch('../home-bottom-nav.html')).text();
const doc = new DOMParser().parseFromString(src, 'text/html');
const svg = (n) => doc.getElementById('svg-' + n).innerHTML;
const CART = '<svg viewBox="0 0 32 32"><path d="M3 6h4.5l3 13h12.5l3-9.5H9" fill="#FFC800" stroke="#093E43" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="12" cy="25.5" r="2.6" fill="#14B8E8" stroke="#093E43" stroke-width="2"/><circle cx="22" cy="25.5" r="2.6" fill="#14B8E8" stroke="#093E43" stroke-width="2"/></svg>';
const HOUSE_CALM = '<svg viewBox="0 0 32 32"><path d="M5 15.5L16 6l11 9.5V26a2 2 0 0 1-2 2h-5.5v-7h-7v7H7a2 2 0 0 1-2-2Z" fill="#0A3E44" stroke="#0A3E44" stroke-width="2" stroke-linejoin="round"/></svg>';
const CHECK = '<svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const LOCK = '<svg viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="7" rx="2" fill="#7A9A97"/><path d="M5.5 7V5.5a2.5 2.5 0 0 1 5 0V7" fill="none" stroke="#7A9A97" stroke-width="1.8"/></svg>';
const CHEV = '<svg viewBox="0 0 12 12"><path d="M2 4l4 4 4-4" fill="none" stroke="#0A3E44" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BOLT_W = '<svg viewBox="0 0 28 28"><path d="M16 3.5L6.5 15.5h6.5L11.5 24.5 21.5 12.5H15L16 3.5Z" fill="#18E8FF" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>';
const SPK = '<svg class="i" viewBox="0 0 32 32"><path d="M5 12h5l7-6v20l-7-6H5z" fill="#FFA62B" stroke="#0A3E44" stroke-width="2.2" stroke-linejoin="round"/><path d="M21 11.5c2 2.5 2 6.5 0 9M24.5 8c3.5 4.5 3.5 11.5 0 16" fill="none" stroke="#26B8B4" stroke-width="2.4" stroke-linecap="round"/></svg>';
const PHN = '<svg class="i" viewBox="0 0 32 32"><rect x="10" y="4" width="12" height="24" rx="3" fill="#B88BFF" stroke="#0A3E44" stroke-width="2.2"/><rect x="12.5" y="8" width="7" height="13" rx="1.5" fill="#E6F7F5"/><path d="M5 11v10M27 11v10" stroke="#26B8B4" stroke-width="2.4" stroke-linecap="round"/></svg>';
const NOTE = '<svg class="i" viewBox="0 0 32 32"><path d="M12 24V8l13-3v16" fill="none" stroke="#0A3E44" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/><ellipse cx="9" cy="24.5" rx="4.2" ry="3.4" fill="#FFA62B" stroke="#0A3E44" stroke-width="2.2"/><ellipse cx="22" cy="21.5" rx="4.2" ry="3.4" fill="#FFA62B" stroke="#0A3E44" stroke-width="2.2"/><path d="M12 11l13-3" stroke="#26B8B4" stroke-width="3" stroke-linecap="round"/></svg>';
const MOT = '<svg class="i" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="#E6F7F5" stroke="#0A3E44" stroke-width="2.2"/><path d="M9 17c3-6 5 6 7 0s4 6 7 0" fill="none" stroke="#26B8B4" stroke-width="2.4" stroke-linecap="round"/></svg>';
const GLOBE = '<svg class="i" viewBox="0 0 32 32"><circle cx="16" cy="16" r="11" fill="#5CEAE2" stroke="#0A3E44" stroke-width="2.2"/><path d="M5 16h22M16 5c-5 6-5 16 0 22M16 5c5 6 5 16 0 22" fill="none" stroke="#0A3E44" stroke-width="1.8"/></svg>';

const GOLD = 'fill="#FFC800" stroke="#E5A400" stroke-width="1.2"';
const P_COIN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" ' + GOLD + '/><circle cx="12" cy="12" r="5.2" fill="none" stroke="#6B4400" stroke-width="1.2"/></svg>';
const P_STACK = '<svg viewBox="0 0 24 24"><g ' + GOLD + '><ellipse cx="12" cy="18" rx="8" ry="3.2"/><ellipse cx="12" cy="14" rx="8" ry="3.2"/><ellipse cx="12" cy="10" rx="8" ry="3.2"/></g><ellipse cx="12" cy="10" rx="4" ry="1.4" fill="none" stroke="#6B4400" stroke-width="1.2"/></svg>';
const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';');

function pills(info) {
  return `<div class="top"><span class="pill"><i class="coin"></i>1,250</span><span class="pill"><i class="mrb"></i>46</span>${info ? '<span class="info">i</span>' : ''}</div>`;
}
const title = (t) => `<div class="title">${t}</div>`;

function dock(active, lang = 'en') {
  const home = active === 'home';
  const L = LABELS[lang];
  const on = (k) => (active === k ? ' on' : '');
  const coin = home
    ? `<div class="coin play">${svg('play')}<span class="pl">PLAY</span></div>`
    : `<div class="coin calm">${HOUSE_CALM}</div>`; // PLAY label: the real build localises it
  return `<nav class="dock slim">
    <div class="tab${on('shop')}"><div class="ico">${CART}<span class="dot sky"></span></div><span class="lbl">${L.shop}</span></div>
    <div class="tab${on('skins')}"><div class="ico">${svg('crown')}<span class="dot"></span></div><span class="lbl">${L.skins}</span></div>
    <div class="center">${coin}</div>
    <div class="tab${on('skills')}"><div class="ico"><span class="bolt">${svg('bolt')}</span></div><span class="lbl">${L.skills}</span></div>
    <div class="tab${on('settings')}"><div class="ico">${svg('gear')}</div><span class="lbl">${L.settings}</span></div>
    <div class="gesture"></div></nav>`;
}

function frame(id, size, inner, extraClass = '', extraStyle = {}) {
  const { W, H } = SIZES[size];
  const st = css({ '--W': W + 'px', '--H': H + 'px', '--bar': DOCK.bar, '--coinTop': DOCK.coinTop, ...extraStyle });
  return `<div class="ph ${extraClass}" id="f-${id}" style="${st}">${inner}</div>`;
}

// ---------- Home (option b: hero + progress card) ----------
function home(size, lang = 'en') {
  const big = size === 390;
  const wmW = big ? 210 : 196, wmTop = big ? 64 : 56, wmH = wmW * 132 / 340;
  const heroPx = big ? 140 : 112; // scales with the free height
  const zt = wmTop + wmH + 8;
  const cardH = 58, cardBottom = DOCK.coinTop + 14;
  const zb = cardBottom + cardH + 8;
  const card = `<div class="pcard" style="bottom:${cardBottom}px;height:${cardH}px"><span class="lv">LV 11</span><div class="nm">Mint Frost<small>Biome 3</small></div><div class="cp">Next: L20<div class="bar"><b style="width:55%"></b></div></div></div>`;
  return `${pills(false)}
    <div class="wm" style="top:${wmTop}px;width:${wmW}px">${svg('wordmark')}</div>
    <div class="hstage" style="top:${zt}px;bottom:${zb}px"><div class="pool"></div>
      <div class="hbox"><div class="hero" style="width:${heroPx}px;height:${heroPx}px"></div><div class="hshadow"></div><div class="mango"></div></div></div>
    ${card}${dock('home', lang)}`;
}

// ---------- Shop ----------
// Pocket rects come from src/game/marble/marbleLayout.ts POCKET_RECTS (canvas 1019 x 1544); icons mirror marbleScreen.ts (coin, coinStack, capsule).
const POCKET_RECTS = [[158, 1112, 120, 122], [311, 1112, 103, 122], [448, 1112, 111, 122], [591, 1112, 104, 122], [725, 1112, 117, 122]];
function shop(size) {
  const { W, H } = SIZES[size];
  const tall = H > 700;
  const bottom = DOCK.coinTop + (tall ? 44 : 8), top = 58; // tall screens: cabinet raised ~36 px so top and bottom gaps balance
  const avail = H - bottom - top;
  const Wm = Math.min(W - 24, avail * 1019 / 1544), Hm = Wm * 1544 / 1019;
  const pegs = []; // staggered rows inside the arch window (percent of the 1019 x 1544 cabinet)
  for (let r = 0; r < 8; r++) {
    const y = 27 + r * 5.4, n = r % 2 ? 6 : 7, x0 = 28, x1 = 72;
    for (let i = 0; i < n; i++) {
      const x = r % 2 ? x0 + 3 + i * ((x1 - x0 - 6) / (n - 1)) : x0 + i * ((x1 - x0) / (n - 1));
      if (r === 2 && (i === 1 || i === 6)) continue; if (r === 3 && (i === 1 || i === 5)) continue;
      pegs.push(`<img class="p" src="${P}marble/peg.webp" style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:1.7%">`);
    }
  }
  const kinds = [P_COIN, P_COIN, 'capsule', P_STACK, P_COIN];
  const pockets = POCKET_RECTS.map(([x, y, w, h], i) => {
    const inner = kinds[i] === 'capsule' ? `<img src="${P}marble/capsule.webp">` : kinds[i];
    return `<div class="pk${kinds[i] === P_STACK ? ' big' : ''}" style="left:${(x / 10.19).toFixed(2)}%;top:${(y / 15.44).toFixed(2)}%;width:${(w / 10.19).toFixed(2)}%;height:${(h / 15.44).toFixed(2)}%">${inner}</div>`;
  }).join('');
  const pushW = Math.max(120, Wm * 0.4);
  const arcade = `<div class="arcade"><div class="pl"></div><div class="pr"></div><div class="aw" style="left:0"></div><div class="aw" style="right:0"></div>
    <div class="win" style="display:none"></div>
    <div class="bk" style="left:3%;top:22%;width:30px;height:30px"></div><div class="bk" style="right:2%;top:30%;width:22px;height:22px"></div><div class="bk" style="left:5%;top:56%;width:18px;height:18px"></div><div class="bk" style="right:4%;top:64%;width:34px;height:34px"></div><div class="bk" style="left:2%;top:78%;width:16px;height:16px"></div>
    <div class="sp" style="left:6%;top:36%"></div><div class="sp" style="right:5%;top:48%"></div><div class="sp" style="left:4%;top:70%"></div>
    <div class="floor" style="height:${bottom + 24}px"></div></div>`;
  return `${arcade}${pills(true)}
    <div class="mach" style="width:${Wm.toFixed(1)}px;height:${Hm.toFixed(1)}px;bottom:${bottom}px">
      <img class="bd" src="${P}marble/backdrop.webp">
      ${pegs.join('')}
      <img class="p" src="${P}marble/bumper-mango.webp" style="left:38%;top:36%;width:11%"><img class="p" src="${P}marble/bumper-coconut.webp" style="left:63%;top:34%;width:11%">
      <img class="p" src="${P}marble/rail.webp" style="left:37%;top:54%;width:17%;transform:translate(-50%,-50%) rotate(8deg)"><img class="p" src="${P}marble/rail.webp" style="left:62%;top:54%;width:17%;transform:translate(-50%,-50%) rotate(-8deg)">
      <img class="p" src="${P}marble/marble.webp" style="left:74%;top:25%;width:3.6%">
      <img class="fr" src="${P}marble/frame.webp">
      ${pockets}
      <div class="pusha" style="left:50%;top:90%;width:${pushW.toFixed(1)}px"><img src="${P}marble/push-ready.webp"><span class="plab">PUSH<span class="pip"><img src="${P}marble/marble.webp">1&times;</span></span></div>
    </div>
    <div class="tag" style="top:50px">PLACEHOLDER BG</div>
    ${dock('shop')}`;
}

// ---------- Skins ----------
const SKINS = [['snake', 'Snake', 'eq'], ['ginger', 'Ginger', 'own'], ['pup', 'Pup', 'buy'], ['tuxedo', 'Tuxedo', 'buy'], ['capy', 'Capybara', 'own'], [null, 'Soon', 'soon']];
const SKIN_STATE = { equipped: ['snake', 'Snake', 'Default'], equip: ['ginger', 'Ginger', 'Common'], buy: ['pup', 'Pup', 'Common'] };
function skins(state, size) {
  const big = size === 390;
  const heroPx = big ? 132 : 112, tileH = big ? 100 : 80, ptPx = big ? 52 : 42;
  const [sel, selName, selTier] = SKIN_STATE[state];
  const tiles = SKINS.map(([id, nm, k]) => {
    if (k === 'soon') return `<div class="tile soon" style="height:${tileH}px"><b>?</b>Soon</div>`;
    const cls = `tile${id === sel ? ' sel' : ''}`;
    const mark = k === 'eq' ? `<span class="ck">${CHECK}</span>` : k === 'buy' ? `<span class="lk">${LOCK}</span>` : '';
    const lab = k === 'eq' ? 'Equipped' : k === 'own' ? 'Owned' : '<span class="pr"><i></i>300</span>';
    return `<div class="${cls}" style="height:${tileH}px">${mark}<div class="pt" style="width:${ptPx}px;height:${ptPx}px;background-image:url(${P}skins/${id}/portrait.webp)"></div>${lab}</div>`;
  }).join('');
  // One fixed 46 px footer slot holds the slim label or the CTA, so the grid never jumps between states.
  const action = state === 'equipped'
    ? `<div class="eqlabel">${CHECK.replace('#fff', '#9BE35A')}Equipped</div>`
    : state === 'equip' ? `<div class="cta eq">EQUIP</div>` : `<div class="cta buy"><i></i>BUY 300</div>`;
  return `${pills(false)}${title('SKINS')}
    <div class="zone skzone">
      <div class="skhero"><div class="sk" style="width:${heroPx}px;height:${heroPx}px;background-image:url(${P}skins/${sel}/portrait.webp)"></div>
        <div class="nmrow"><span class="n">${selName}</span><span class="bdg">${selTier}</span></div></div>
      <div class="sgrid">${tiles}</div><div class="foot">${action}</div></div>
    ${dock('skins')}`;
}

// ---------- Skills ----------
// Effect lines checked against config/balance.json skills.* and MEC-006: slowmo durationMs 4000 (R19); tailSnip keeps max(3, ceil(L/2)),
// cut cells are solid walls for wallLifeMs 3000 (R21, R22); shield durationMs 5000, breaks the next breakable solid then is consumed (R24, R26);
// mangoRain dropsMin 6 .. dropsMax 10 over durationMs 6000 (R29). Costs 40/30/50/80 from skills.*.cost.
const SKILLS = [['slowmo', 'Slow-mo', 40, 'Slows the snake for 4s', 1], ['tailSnip', 'Tail Snip', 30, 'Halves tail; cut part is a wall for 3s', 0], ['shield', 'Shield', 50, 'Smashes the next obstacle within 5s', 2], ['mangoRain', 'Mango Rain', 80, 'Drops 6-10 mangoes over 6s', 0]];
function skills(size) {
  const big = size === 390;
  const cardH = big ? 200 : 148;
  const chip = (id, n) => `<div class="chip"><img src="${P}skills/${id}.webp"><em>${n}</em></div>`;
  const cards = SKILLS.map(([id, nm, cost, line, slot]) => `<div class="card${slot ? ' eqd' : ''}"><img class="ic" src="${P}skills/${id}.webp">${slot ? `<span class="sl">${slot}</span>` : ''}<span class="mana">${BOLT_W}${cost}</span><h3>${nm}</h3><p>${line}</p></div>`).join('');
  return `${pills(false)}${title('SKILLS')}
    <div class="zone${big ? ' ctr' : ''}" style="--cardH:${cardH};--icPx:${big ? 72 : 54}px">
      <div class="tray"><span class="lab">ACTIVE<br>SLOTS</span><div class="chips">${chip('slowmo', 1)}${chip('shield', 2)}</div></div>
      <div class="cards">${cards}</div></div>
    ${dock('skills')}`;
}

// ---------- Settings ----------
const SET_STR = {
  en: { title: 'SETTINGS', music: 'Music', sfx: 'Sound effects', lang: 'Language', cur: 'English', hap: 'Haptics', mot: 'Reduced motion' },
  de: { title: 'OPTIONEN', music: 'Musik', sfx: 'Soundeffekte', lang: 'Sprache', cur: 'Deutsch', hap: 'Haptik', mot: 'Weniger Bewegung' }, // shipped de settings.*; title follows the dock label "Optionen"
};
function settings(size, lang = 'en') {
  const big = size === 390;
  const T = SET_STR[lang];
  const slH = big ? 62 : 54, tgH = big ? 56 : 48;
  const slider = (ic, nm, pct) => `<div class="srow sl">${ic}<div class="col"><div class="hd">${nm}<span>${pct}%</span></div><div class="track"><b style="width:${pct}%"></b><u style="left:${pct}%"></u></div></div></div>`;
  const toggle = (ic, nm, on) => `<div class="srow tg">${ic}<div class="col">${nm}</div><span class="tgl${on ? '' : ' off'}"></span></div>`;
  return `${pills(false)}${title(T.title)}
    <div class="zone" style="--slH:${slH};--tgH:${tgH};--setTop:${big ? 16 : 0}px">
      <div class="scard">${slider(NOTE, T.music, 70)}${slider(SPK, T.sfx, 85)}
        <div class="srow lg">${GLOBE}<div class="col">${T.lang}</div><span class="sel-l">${T.cur}${CHEV}</span></div>
        ${toggle(PHN, T.hap, true)}${toggle(MOT, T.mot, false)}</div>
      <div class="ver">Mango &amp; Snake &middot; v0.4</div></div>
    ${dock('settings', lang)}`;
}

// ---------- Reveal (no mascot, no dock) ----------
function reveal(size) {
  const { W, H } = SIZES[size];
  const cf = [[18, 16, 1], [78, 12, 2], [10, 38, 3], [86, 34, 4], [24, 64, 2], [74, 60, 1], [50, 8, 4]]
    .map(([x, y, n]) => `<div class="rv-cf" style="left:${x}%;top:${y}%;background-image:url(${P}marble/confetti-${n}.webp)"></div>`).join('');
  const cy = H * 0.42;
  return `${shop(size).replace(/<nav class="dock[\s\S]*<\/nav>/, '').replace(/<div class="tag"[\s\S]*?<\/div>/, '')}
    <div class="rv-scrim"></div><div class="rv-rays"></div><div class="rv-halo"></div>${cf}<div class="rv-skin"></div>
    <div class="rv-rib" style="top:${cy + 112}px"></div><div class="rv-name" style="top:${cy + 150}px">Capybara</div>
    <div class="rv-hint" style="bottom:${Math.round(H * 0.07)}px">Tap anywhere to continue</div>`;
}

// ---------- frame registry ----------
const REG = {};
for (const size of [360, 390]) {
  REG[`home-${size}`] = () => frame(`home-${size}`, size, home(size));
  REG[`shop-${size}`] = () => frame(`shop-${size}`, size, shop(size));
  for (const st of ['equipped', 'equip', 'buy']) REG[`skins-${st}-${size}`] = () => frame(`skins-${st}-${size}`, size, skins(st, size));
  REG[`skills-${size}`] = () => frame(`skills-${size}`, size, skills(size));
  REG[`settings-${size}`] = () => frame(`settings-${size}`, size, settings(size));
  REG[`reveal-${size}`] = () => frame(`reveal-${size}`, size, reveal(size), 'reveal');
}
REG['home-vi-360'] = () => frame('home-vi-360', 360, home(360, 'vi'));
REG['settings-de-360'] = () => frame('settings-de-360', 360, settings(360, 'de'));

const q = new URLSearchParams(location.search).get('frame');
if (q) {
  document.body.classList.add('single');
  document.body.insertAdjacentHTML('afterbegin', REG[q]());
} else {
  const cell = (id, cap) => `<div class="cell"><span class="cap">${cap}</span>${REG[id]()}</div>`;
  const both = (base) => [360, 390].map((s) => cell(`${base}-${s}`, `${s}x${SIZES[s].H}`)).join('');
  const sec = (h, p, row) => `<section class="tab"><h2>${h}</h2><p>${p}</p><div class="row">${row}</div></section>`;
  document.getElementById('gallery').innerHTML =
    sec('Home: hero + progress card', 'Hero 112 px (360) / 140 px (390), wordmark 196 / 210 px, one 58 px card: level, biome, "Next: L20" above a mini bar. PLAY micro-label on the green coin (the real build localises it). Mock values (Level 11, Mint Frost, 55%). Vietnamese dock strings shown on the third frame.', both('home') + cell('home-vi-360', '360x640 vi')) +
    sec('Shop (Marble machine)', 'No title; (i) in the pill row; five prize pockets with the real game icons; PUSH dome carries a bold label and a 1x marble pip; on tall screens the cabinet is raised so the top and bottom gaps balance. Background is a CSS placeholder for the owner-supplied arcade image.', both('shop')) +
    sec('Egg reveal', 'Mascot removed; skin, ribbon and name centred; one centred "Tap anywhere to continue"; pills keep the shared style; backdrop blurred 5 px behind the scrim; dock hidden as today.', both('reveal')) +
    sec('Skins: equipped skin selected', 'Fixed 46 px footer slot holds the slim "Equipped" label.', both('skins-equipped')) +
    sec('Skins: owned, not equipped', 'Same slot holds the green EQUIP button.', both('skins-equip')) +
    sec('Skins: buyable skin selected', 'Same slot holds the gold BUY 300 button.', both('skins-buy')) +
    sec('Skills', 'No mascot, no helper sentence; compact ACTIVE SLOTS tray; effect text (up to 2 lines) per card, numbers from config/balance.json; at least 16 px above the dock coin.', both('skills')) +
    sec('Settings', 'No scrolling; Music now has its own note icon; Language inline. German frame (dock "Optionen") checks fit.', both('settings') + cell('settings-de-360', '360x640 de'));
}
document.body.dataset.ready = '1';
