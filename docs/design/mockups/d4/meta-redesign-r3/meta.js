// Meta redesign r3: builds every frame (Style A "Bright" = .sa, Style B "Teal" = .sb). Mockup only (never shipped).
// ?frame=<id> shows one frame full viewport (ids: home-a-390, skinsA-equip-b-390, settings-a-360, dock-a ...); no query = the gallery.
const P = '../../../../../public/';
const OL = '#0A3E44';

// Wordmark reused from the A v1 dock mockup.
const src = await (await fetch('../home-bottom-nav.html')).text();
const wordmark = new DOMParser().parseFromString(src, 'text/html').getElementById('svg-wordmark').innerHTML;

const S = (inner, vb = '0 0 32 32') => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
const st = `stroke="${OL}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const HL = (d) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" opacity=".85"/>`;
// ---- dock icons: chunky cartoon, ~2px outline, two-tone fill, small white highlight ----
const IC = {
  shop: S(`<path d="M2.5 5h4l1.8 4" fill="none" ${st}/><path d="M8 9h20.5l-3.2 11.5H11z" fill="#FFC22E" ${st}/><path d="M9.2 15h17.4" stroke="#F08C00" stroke-width="2" stroke-linecap="round"/>
    <circle cx="13" cy="25.5" r="2.7" fill="#fff" ${st}/><circle cx="23" cy="25.5" r="2.7" fill="#fff" ${st}/>${HL('M11 12h8')}`),
  skins: S(`<path d="M4 23.5L2.8 10l7.7 6L16 6l5.5 10 7.7-6L28 23.5z" fill="#FFC22E" ${st}/><path d="M4 23.5h24V28H4z" fill="#F59F00" ${st}/>
    <circle cx="16" cy="19.5" r="2" fill="#FF4D5E" stroke="${OL}" stroke-width="1.4"/><circle cx="2.8" cy="9.5" r="1.6" fill="#fff" stroke="${OL}" stroke-width="1.4"/><circle cx="16" cy="5.5" r="1.6" fill="#fff" stroke="${OL}" stroke-width="1.4"/><circle cx="29.2" cy="9.5" r="1.6" fill="#fff" stroke="${OL}" stroke-width="1.4"/>${HL('M7 14l2 4')}`),
  house: S(`<path d="M6.5 14.5V27a1.5 1.5 0 0 0 1.5 1.5h16a1.5 1.5 0 0 0 1.5-1.5V14.5L16 7z" fill="#FFF1CC" ${st}/><path d="M2.5 15.5L16 3.8l13.5 11.7-2.4 2.6L16 8.5 4.9 18.1z" fill="#FF6B5E" ${st}/>
    <path d="M13 28.5V20.5a3 3 0 0 1 6 0v8z" fill="#8B5A2B" ${st}/>${HL('M9 17v4')}`),
  bolt: S(`<circle cx="16" cy="16" r="13.2" fill="#2BB7EC" ${st}/><circle cx="16" cy="16" r="9.6" fill="none" stroke="#fff" stroke-width="1.4" opacity=".4"/>
    <path d="M17.8 6.2L9.8 17.6h5.6L13.8 26l8.4-12h-5.4z" fill="#FFE45E" stroke="${OL}" stroke-width="1.8" stroke-linejoin="round"/>${HL('M8 10a10 10 0 0 1 5-4')}`),
  gear: S(`<circle cx="16" cy="16" r="9.6" fill="#86A9C4" ${st}/>` + [0, 45, 90, 135].map((a) => `<rect x="13" y="2.6" width="6" height="26.8" rx="2" fill="#86A9C4" ${st} transform="rotate(${a} 16 16)"/>`).join('') +
    `<circle cx="16" cy="16" r="9" fill="#86A9C4"/><circle cx="16" cy="16" r="3.6" fill="#E6F7F5" ${st}/>${HL('M9.5 12a7 7 0 0 1 3-3')}`),
  play: S(`<path d="M10 5.5L26 16 10 26.5z" fill="#fff" stroke="#164400" stroke-width="2.6" stroke-linejoin="round"/>`),
};
// ---- small icons ----
const CHECK = S('<path d="M3 8.5l3.2 3.2L13 4.8" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>', '0 0 16 16');
const CHEV = S(`<path d="M2 4l4 4 4-4" fill="none" stroke="${OL}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`, '0 0 12 12');
const LEAF = S('<path d="M3 13C3 6 8 3 14 3c0 7-3 11-9 11z" fill="#6FCB3A" stroke="#2E7B1C" stroke-width="1.4"/><path d="M4 13L10 7" stroke="#2E7B1C" stroke-width="1.2" fill="none"/>', '0 0 16 16');
const sx = `stroke="${OL}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const SI = {
  note: S(`<path d="M12 24V8l13-3v16" fill="none" ${sx}/><ellipse cx="9" cy="24.5" rx="4.2" ry="3.4" fill="#FFA62B" ${sx}/><ellipse cx="22" cy="21.5" rx="4.2" ry="3.4" fill="#FFA62B" ${sx}/>`),
  spk: S(`<path d="M5 12h5l7-6v20l-7-6H5z" fill="#FFA62B" ${sx}/><path d="M21 11.5c2 2.5 2 6.5 0 9M24.5 8c3.5 4.5 3.5 11.5 0 16" fill="none" stroke="#2BB7EC" stroke-width="2.4" stroke-linecap="round"/>`),
  globe: S(`<circle cx="16" cy="16" r="11" fill="#6FD0F0" ${sx}/><path d="M5 16h22M16 5c-5 6-5 16 0 22M16 5c5 6 5 16 0 22" fill="none" stroke="${OL}" stroke-width="1.6"/>`),
  phone: S(`<rect x="10" y="4" width="12" height="24" rx="3" fill="#B88BFF" ${sx}/><rect x="12.5" y="8" width="7" height="13" rx="1.5" fill="#EEE6FF"/><path d="M5 11v10M27 11v10" stroke="#2BB7EC" stroke-width="2.4" stroke-linecap="round"/>`),
  wave: S(`<circle cx="16" cy="16" r="11" fill="#E6F7F5" ${sx}/><path d="M9 17c3-6 5 6 7 0s4 6 7 0" fill="none" stroke="#2BB7EC" stroke-width="2.4" stroke-linecap="round"/>`),
  pad: S(`<path d="M7 10h18a4 4 0 0 1 4 4.5l-1 7a3 3 0 0 1-5 1.7L21 21h-10l-2 2.2a3 3 0 0 1-5-1.7l-1-7A4 4 0 0 1 7 10z" fill="#8FA9F5" ${sx}/><path d="M10 13.5v4M8 15.5h4" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="21" cy="14.5" r="1.5" fill="#fff"/><circle cx="24" cy="17" r="1.5" fill="#fff"/>`),
  bulb: S(`<path d="M16 3a8.5 8.5 0 0 0-4.5 15.7c.8.6 1 1.3 1 2.3h7c0-1 .2-1.7 1-2.3A8.5 8.5 0 0 0 16 3z" fill="#FFE45E" ${sx}/><path d="M12.5 24.5h7M13.5 28h5" stroke="${OL}" stroke-width="2" stroke-linecap="round"/>${HL('M11 10a5.5 5.5 0 0 1 3-3')}`),
  info: S(`<circle cx="16" cy="16" r="12" fill="#6FD0F0" ${sx}/><path d="M16 14v8" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="16" cy="9.5" r="1.9" fill="#fff"/>`),
  mail: S(`<rect x="3" y="7" width="26" height="18" rx="4" fill="#fff" ${sx}/><path d="M4.5 10l11.5 8.5L27.5 10" fill="none" ${sx}/>`),
};
const COIN_BTN = '<i class="cn"></i>';

// ---------- data (config/balance.json skins; names, lines and halo hex are provisional) ----------
const RAR = { common: ['COMMON', '#8CC3D6', '#3F7F96'], rare: ['RARE', '#C9A6FF', '#7B45D6'] };
const PRICE = { common: 300, rare: 800 }; // balance.json skins.prices
const SK = [
  { id: 'snake', name: 'Snake', tier: 'common', own: true, halo: '#BFE9F7', line: 'Cheerful and quick to grin.', trait: 'Classic look, no extra effect' },
  { id: 'ginger', name: 'Ginger', tier: 'common', own: true, halo: '#FFE9A8', line: 'A curious tabby, always hungry.', trait: 'Classic look, no extra effect' },
  { id: 'pup', name: 'Pup', tier: 'common', own: false, halo: '#C9F2A8', line: 'Loyal, wags at every mango.', trait: 'Classic look, no extra effect' },
  { id: 'tuxedo', name: 'Tuxedo', tier: 'common', own: false, halo: '#E6F7F5', line: 'Dapper and a little aloof.', trait: 'Classic look, no extra effect' },
  { id: 'capy', name: 'Capybara', tier: 'rare', own: false, halo: '#E1CCFF', line: 'Warm, gentle smile. Never in a rush.', trait: 'Leaf trail and star-burst on eat' },
];

// ---------- shared pieces ----------
const css = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';');
const bg = (s) => `<div class="bg">${s === 'a' ? `<i class="cl" style="left:8%;top:12%;width:70px;height:22px"></i><i class="cl" style="right:6%;top:20%;width:90px;height:26px"></i><i class="cl" style="left:30%;top:36%;width:60px;height:18px"></i><i class="hill h1"></i><i class="hill h2"></i><i class="hill h3"></i><i class="hill h4"></i>` : ''}</div>${s === 'a' ? '<span class="bgtag">PLACEHOLDER BG</span>' : ''}`;
const pills = (lvl) => `<div class="top">${lvl ? '<div class="lvb"><i></i>Lv.11</div>' : ''}<span class="pill"><i class="coin"></i>1,250</span><span class="pill"><i class="mrb"></i>46</span></div>`;
const title = (t) => `<div class="title"><span>${t}</span></div>`;

const KEYS = ['shop', 'skins', 'home', 'skills', 'settings'];
const NAMES = { shop: 'Shop', skins: 'Skins', home: 'PLAY', skills: 'Skills', settings: 'Settings' };
function dock(active, live = false) {
  const slot = (k) => {
    const ico = k === 'home' ? `<span class="ico"><span class="house">${IC.house}</span><span class="play">${IC.play}</span></span>` : `<span class="ico">${IC[k === 'skills' ? 'bolt' : k === 'settings' ? 'gear' : k]}${k === 'shop' ? '<span class="badge">!</span>' : ''}</span>`;
    return `<div class="slot ${k === 'home' ? 'home ' : ''}${active === k ? 'on' : ''}" data-k="${k}">${ico}<span class="lbl">${NAMES[k]}</span></div>`;
  };
  return `<nav class="dock" data-active="${active}"${live ? ' data-live="1"' : ''}><div class="slots" style="--i:${KEYS.indexOf(active)}"><div class="cap"><b></b></div>${KEYS.map(slot).join('')}</div><div class="gest"></div></nav>`;
}
function mountDock(d) {
  const slots = d.querySelector('.slots'), demo = d.closest('.ph').querySelector('.demo b');
  d.querySelectorAll('.slot').forEach((el) => el.addEventListener('click', () => {
    const k = el.dataset.k; d.dataset.active = k;
    d.querySelectorAll('.slot').forEach((o) => o.classList.toggle('on', o === el));
    slots.style.setProperty('--i', KEYS.indexOf(k));
    if (demo) demo.textContent = k === 'home' ? 'Home (PLAY)' : NAMES[k];
  }));
}

const SIZE = { 390: [390, 844], 360: [360, 640] };

// ---------- Home ----------
function home(s, size) {
  const big = size === 390, wmW = big ? 220 : 190;
  return `${pills(true)}<div class="zone" style="top:${big ? 80 : 74}px;bottom:100px;--hmax:${big ? 250 : 210}px">
    <div class="wm" style="width:${wmW}px">${wordmark}</div>
    <div class="hstage"><div class="hbox"><div class="gnd"></div><div class="pool"></div><div class="hero"></div><div class="mango"></div></div></div>
    <div class="pcard"><i class="thumb"></i><div class="pm"><div class="nm">Lv.11 &middot; Mint Frost</div><div class="pb"><div class="bar"><b style="width:55%"></b></div><span>55%</span></div></div></div></div>${dock('home')}`;
}

// ---------- Skins ----------
function skins(variant, state, s, size) {
  const sel = SK.find((k) => k.id === { equipped: 'snake', equip: 'ginger', locked: 'capy' }[state]);
  const [rl, rc, rcd] = RAR[sel.tier], locked = !sel.own, equipped = sel.id === 'snake';
  const vars = `--hc:${rc};--rc:${rc};--rcd:${rcd}`;
  const btn = locked ? `<div class="btn gold">${COIN_BTN}BUY ${PRICE[sel.tier]}</div>` : equipped ? `<div class="btn equipped">${CHECK}EQUIPPED</div>` : `<div class="btn green">EQUIP</div>`;
  const trait = sel.tier === 'common' ? '' : `<div class="tr">${LEAF}${sel.trait}</div>`; // trait line only on Rare+
  const info = locked ? '' : `<div class="info"><span class="tag">${rl}</span><div class="nm">${sel.name}</div><div class="ln">${sel.line}</div>${trait}</div>`;
  const stage = `<div class="stage${locked ? ' lock' : ''}" style="${vars}"><div class="halo"></div><div class="beam"></div><div class="ped"></div><img src="${P}skins/${sel.id}/portrait.webp" alt="">${locked ? `<span class="tag rp">${rl}</span>` : ''}</div>`;
  const pv = variant === 'A' ? `<div class="pv side" style="${vars}">${stage}<div class="side">${info}${btn}</div></div>` : `<div class="pv under" style="${vars}">${info}${stage}${btn}</div>`;
  const tile = (k) => { const [, c, cd] = RAR[k.tier]; return `<div class="tile${k.id === sel.id ? ' sel' : ''}${k.own ? '' : ' lock'}${k.tier === 'rare' ? ' rare' : ''}" style="--rc:${c};--rcd:${cd}"><img src="${P}skins/${k.id}/portrait.webp" alt="">${k.id === 'snake' ? `<span class="ck">${CHECK}</span>` : ''}</div>`; };
  const list = `<div class="list${size === 360 ? ' c360' : ''}">${SK.map(tile).join('')}<div class="tile soon"><span>?</span></div></div>`;
  return `${pills(false)}${title('SKINS')}<div class="zone" style="top:${size === 390 ? 118 : 110}px;bottom:100px">${pv}${list}</div>${dock('skins')}`;
}

// ---------- Settings ----------
function settings(s, size) {
  const sl = (ico, lab, v) => `<div class="rw srow">${ico}<div class="sl"><div class="lab">${lab}</div><div class="tr2"><b style="width:${v}%"></b><i style="left:${v}%"></i></div></div><span class="pc">${v}%</span></div>`;
  const tg = (ico, lab, on) => `<div class="rw">${ico}<span class="lab">${lab}</span><span class="tg${on ? ' on' : ''}"></span></div>`;
  const grp = (ico, name, body) => `<div class="grp"><div class="gh">${ico}${name}</div><div class="gb">${body}</div></div>`;
  return `${pills(false)}${title('SETTINGS')}<div class="zone set${size === 360 ? ' compact' : ''}" style="bottom:100px">
    ${grp(SI.note, 'AUDIO', sl(SI.note, 'Music', 70) + sl(SI.spk, 'Sound Effects', 85))}
    ${grp(SI.globe, 'GENERAL', `<div class="rw">${SI.globe}<span class="lab">Language</span><span class="dd">English${CHEV}</span></div>` + tg(SI.wave, 'Reduced Motion', false))}
    ${grp(SI.pad, 'GAMEPLAY', tg(SI.phone, 'Haptics', true) + tg(SI.bulb, 'Show Hints', true))}
    ${grp(SI.info, 'ABOUT', `<div class="rw"><span class="ver">Version 0.5.0</span><span class="lab"></span><span class="ct">${SI.mail}Contact Us</span></div>`)}</div>${dock('settings')}`;
}

// ---------- registry ----------
const REG = [];
const reg = (id, w, h, s, inner, cap) => REG.push({ id, w, h, s, inner, cap });
for (const s of ['a', 'b']) {
  reg(`home-${s}-390`, 390, 844, s, home(s, 390)); reg(`home-${s}-360`, 360, 640, s, home(s, 360));
  for (const v of ['A', 'B']) for (const state of ['equipped', 'equip', 'locked']) reg(`skins${v}-${state}-${s}-390`, 390, 844, s, skins(v, state, s, 390));
  reg(`skinsA-equip-${s}-360`, 360, 640, s, skins('A', 'equip', s, 360)); reg(`skinsB-equip-${s}-360`, 360, 640, s, skins('B', 'equip', s, 360)); reg(`skinsB-locked-${s}-360`, 360, 640, s, skins('B', 'locked', s, 360));
  reg(`settings-${s}-390`, 390, 844, s, settings(s, 390)); reg(`settings-${s}-360`, 360, 640, s, settings(s, 360));
  reg(`dock-${s}`, 390, 230, s, `<div class="demo"><small>interactive: tap a slot</small><b>Home (PLAY)</b></div>${dock('home', true)}`);
  for (const a of ['home', 'skins', 'settings']) reg(`dock-${s}-${a}`, 390, 110, s, dock(a));
}
const html = (f) => `<div class="ph s${f.s}${f.h <= 120 ? ' short' : ''}" id="f-${f.id}" style="--W:${f.w}px;--H:${f.h}px">${bg(f.s)}${f.inner}</div>`;
// dock-only frames need the dock lower: bottom stays 16 px, fine for 110/230 heights.

const q = new URLSearchParams(location.search).get('frame');
const root = document.getElementById('gallery');
if (q) {
  document.body.classList.add('single');
  const f = REG.find((x) => x.id === q);
  root.outerHTML = f ? html(f) : `<p>unknown frame ${q}</p>`;
} else {
  const cell = (id, label) => { const f = REG.find((x) => x.id === id); return `<div class="cell"><span class="cap ${f.s}">${label}</span>${html(f)}</div>`; };
  const sec = (h, p, ids) => `<section class="tab"><h2>${h}</h2><p>${p}</p><div class="row">${ids.map(([id, l]) => cell(id, l)).join('')}</div></section>`;
  const both = (pat, l) => [[pat.replace('#', 'a'), `A Bright &middot; ${l}`], [pat.replace('#', 'b'), `B Teal &middot; ${l}`]];
  root.innerHTML =
    sec('Dock (interactive + static)', 'Five equal icon-only slots; only the active slot shows its label on a gold capsule. On Home the Home slot becomes PLAY (green button icon, glow). Click the slots in the two interactive frames.',
      [...both('dock-#', 'interactive'), ...['home', 'skins', 'settings'].flatMap((a) => both(`dock-#-${a}`, a))]) +
    sec('Home', 'Hero, progress card and the dock only. No PLAY button in the content: PLAY lives in the Home slot. 390x844 and the 360x640 fit check.',
      [...both('home-#-390', '390x844'), ...both('home-#-360', '360x640')]) +
    sec('Skins, variant A "side"', 'EQUIP / BUY sits in the right column under the info panel. States: equipped, equip, locked (silhouette, name hidden, BUY). Skin copy is <span class="copy-prov">copy provisional</span>.',
      [...['equipped', 'equip', 'locked'].flatMap((st) => both(`skinsA-${st}-#-390`, st)), ...both('skinsA-equip-#-360', 'equip 360x640')]) +
    sec('Skins, variant B "under"', 'EQUIP / BUY sits centred directly under the preview stage; compact info above it.',
      [...['equipped', 'equip', 'locked'].flatMap((st) => both(`skinsB-${st}-#-390`, st)), ...both('skinsB-locked-#-360', 'locked 360x640')]) +
    sec('Settings', 'Grouped panels after the reference, no scrolling, no back arrow. "Vibration Feedback" merged into Haptics. <b>New (not in the shipped game):</b> Show Hints toggle and Contact Us button. "Vibration Feedback" from the reference is merged into Haptics.',
      [...both('settings-#-390', '390x844'), ...both('settings-#-360', '360x640')]);
}
document.querySelectorAll('.dock[data-live]').forEach(mountDock);
document.body.dataset.ready = '1';
