// Mockup helper (not shipped): puts the direction-A bottom dock on the REAL game DOM screens so the owner sees real frames.
// Loaded from the dev server by tools/qa/shot.mjs: import('/docs/design/mockups/d4/nav-tabs/inject.js').then(m => m.apply('chars')).
// Owner 2026-12-20: keep A v1, Shop uses a cart icon and opens the Marble machine for now; tabs Shop / Skin / PLAY / Skill / Settings.

const SVG = {
  cart: '<svg viewBox="0 0 32 32"><defs><linearGradient id="nv-cart" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFE45E"/><stop offset="55%" stop-color="#FFB800"/><stop offset="100%" stop-color="#E68600"/></linearGradient></defs>'
    + '<path d="M3.5 6.5h3.2c.9 0 1.6.6 1.8 1.4l.5 2.1" fill="none" stroke="#093E43" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
    + '<path d="M8.6 10h18.6c1.1 0 1.9 1 1.6 2.1l-1.9 7.6a2.4 2.4 0 0 1-2.3 1.8H12.4a2.4 2.4 0 0 1-2.3-1.9Z" fill="url(#nv-cart)" stroke="#093E43" stroke-width="2.4" stroke-linejoin="round"/>'
    + '<path d="M12 13.4h13.6" stroke="#FFF4B0" stroke-width="2" stroke-linecap="round" opacity=".85"/>'
    + '<circle cx="13.2" cy="26" r="2.6" fill="#2DD4CF" stroke="#093E43" stroke-width="2.2"/><circle cx="24" cy="26" r="2.6" fill="#2DD4CF" stroke="#093E43" stroke-width="2.2"/></svg>',
  crown: '<svg viewBox="0 0 32 32"><defs><linearGradient id="nv-cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFE45E"/><stop offset="55%" stop-color="#FFB800"/><stop offset="100%" stop-color="#E68600"/></linearGradient></defs><path d="M5.5 22.5L4.2 11.8c-.2-1.4 1.3-2.3 2.5-1.5l4.8 3.5L14.6 8c.6-1.2 2.2-1.2 2.8 0l3.1 5.8 4.8-3.5c1.2-.8 2.7.1 2.5 1.5l-1.3 10.7a2.5 2.5 0 0 1-2.5 2.2H8a2.5 2.5 0 0 1-2.5-2.2Z" fill="url(#nv-cr)" stroke="#093E43" stroke-width="2.4" stroke-linejoin="round"/><path d="M8.5 21.5h15" stroke="#FFF4B0" stroke-width="2" stroke-linecap="round" opacity=".8"/><circle cx="16" cy="17.2" r="2.1" fill="#2DD4CF" stroke="#093E43" stroke-width="1.6"/><circle cx="10.2" cy="18.2" r="1.4" fill="#FF6B8B"/><circle cx="21.8" cy="18.2" r="1.4" fill="#FF6B8B"/></svg>',
  gear: '<svg viewBox="0 0 32 32"><defs><linearGradient id="nv-gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#5CEAE2"/><stop offset="60%" stop-color="#26B8B4"/><stop offset="100%" stop-color="#14858A"/></linearGradient></defs><path d="M13.3 4.6c.4-1.3 1.4-1.8 2.7-1.8s2.3.5 2.7 1.8l.4 1.5c.8.2 1.5.5 2.2.9l1.4-.7c1.2-.6 2.3-.3 3.2.6s1.2 2 .6 3.2l-.7 1.4c.4.7.7 1.4.9 2.2l1.5.4c1.3.4 1.8 1.4 1.8 2.7s-.5 2.3-1.8 2.7l-1.5.4c-.2.8-.5 1.5-.9 2.2l.7 1.4c.6 1.2.3 2.3-.6 3.2s-2 1.2-3.2.6l-1.4-.7c-.7.4-1.4.7-2.2.9l-.4 1.5c-.4 1.3-1.4 1.8-2.7 1.8s-2.3-.5-2.7-1.8l-.4-1.5c-.8-.2-1.5-.5-2.2-.9l-1.4.7c-1.2.6-2.3.3-3.2-.6s-1.2-2-.6-3.2l.7-1.4c-.4-.7-.7-1.4-.9-2.2l-1.5-.4C3.3 18.3 2.8 17.3 2.8 16s.5-2.3 1.8-2.7l1.5-.4c.2-.8.5-1.5.9-2.2l-.7-1.4c-.6-1.2-.3-2.3.6-3.2s2-1.2 3.2-.6l1.4.7c.7-.4 1.4-.7 2.2-.9Z" fill="url(#nv-gr)" stroke="#093E43" stroke-width="2.3" stroke-linejoin="round"/><circle cx="16" cy="16" r="4.6" fill="#E8FAF9" stroke="#093E43" stroke-width="2.3"/></svg>',
  bolt: '<svg viewBox="0 0 28 28"><path d="M16 3.5L6.5 15.5h6.5L11.5 24.5 21.5 12.5H15L16 3.5Z" fill="#FFFFFF" stroke="#006B8F" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  play: '<svg viewBox="0 0 28 28"><path d="M7 5.2L22.5 14 7 22.8c-1.3.7-2.8-.2-2.8-1.7V6.9C4.2 5.4 5.7 4.5 7 5.2Z" fill="#FFFFFF" stroke="#164400" stroke-width="2.8" stroke-linejoin="round"/></svg>',
  home: '<svg viewBox="0 0 28 28"><path d="M4.2 13.4L14 5l9.8 8.4V22a2 2 0 0 1-2 2h-4.6v-6h-6.4v6H6.2a2 2 0 0 1-2-2Z" fill="#FFFFFF" stroke="#164400" stroke-width="2.6" stroke-linejoin="round"/></svg>',
};

const CSS = `
.nv-dock { position: absolute !important; left: 0; right: 0; bottom: 0; height: 96px; padding: 10px 8px 22px; z-index: 50;
  background: linear-gradient(#FFFFFF, #E6F7F5); border-top: 3px solid #0A3E44; border-radius: 24px 24px 0 0; box-shadow: 0 -6px 0 rgba(7,44,49,.25);
  display: grid; grid-template-columns: 1fr 1fr 104px 1fr 1fr; align-items: end; font-family: 'Lilita One', 'Nunito', sans-serif; }
.nv-tab { position: relative; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 4px 0 2px; border-radius: 16px; }
.nv-tab.is-on { background: linear-gradient(#FFF5CC, #FFE9A0); box-shadow: inset 0 0 0 2.5px #F59F00; }
.nv-tab.is-on .nv-lbl { color: #8A4B00; }
.nv-ico { position: relative; width: 40px; height: 40px; display: grid; place-items: center; }
.nv-ico svg { width: 34px; height: 34px; }
.nv-chip { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(#18E8FF, #0B9AD0); border: 2.5px solid #0A3E44; }
.nv-chip svg { width: 24px; height: 24px; }
.nv-lbl { font-size: 13px; letter-spacing: .3px; color: #0D3B42; line-height: 1.1; }
.nv-badge { position: absolute; top: -6px; right: -10px; min-width: 22px; height: 22px; padding: 0 5px; border-radius: 11px; background: #14B8E8; border: 2.5px solid #0A3E44; color: #fff; font: 900 12px/17px 'Nunito', sans-serif; text-align: center; }
.nv-dot { position: absolute; top: -2px; right: -2px; width: 14px; height: 14px; border-radius: 50%; background: #FF4D5E; border: 2.5px solid #0A3E44; }
.nv-center { position: relative; height: 100%; }
.nv-play { position: absolute; left: 50%; bottom: 4px; width: 92px; height: 92px; margin-left: -46px; border-radius: 50%; display: grid; place-items: center;
  background: radial-gradient(circle at 50% 30%, #8AF21E, #5AC800 62%); border: 4px solid #164400; box-shadow: 0 6px 0 #398A00, 0 0 0 6px #fff, 0 0 0 9px #0A3E44; }
.nv-play svg { width: 44px; height: 44px; margin-left: 5px; }
.nv-play.is-home svg { margin-left: 0; width: 42px; height: 42px; }
.nv-pills { position: absolute !important; top: calc(var(--safe-top, 0px) + 22px); left: 14px; display: flex; gap: 8px; z-index: 40; }
.nv-pill { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px 0 4px; border-radius: 17px; background: rgba(7,44,49,.78); border: 2px solid rgba(92,234,226,.35); font: 900 15px 'Nunito', sans-serif; color: #fff; }
.nv-pill i { width: 28px; height: 28px; border-radius: 50%; display: block; }
.nv-pill .coin { background: radial-gradient(circle at 38% 34%, #FFF380, #FFD43B 52%, #F08C00); border: 2.5px solid #9A4800; }
.nv-pill .mrb { background: url(/marble/marble.webp) center / 120% no-repeat; }
.nv-screen { padding-bottom: 100px !important; }
`;

const PER_TAB = {
  home: `.d4-home-top-right, .d4-home-actions { display: none !important; }`,
  // Shared currency row replaces each screen's own chips; the headers move down under it; no Back buttons inside tabs.
  shop: `[data-qa=marble-back] { visibility: hidden !important; } .mm-currencies, .mm-mascot { display: none !important; } .mm-top { margin-top: 56px !important; }`,
  skin: `[data-qa=chars-back] { visibility: hidden !important; } .d4-chars-coins-wrap { visibility: hidden !important; } .d4-chars-top { margin-top: 56px !important; }`,
  skill: `[data-qa=loadout-back] { visibility: hidden !important; } .d4-loadout-footer { display: none !important; } .d4-loadout-header { margin-top: 56px !important; }
    .nv-note { position: absolute !important; left: 0; right: 0; bottom: 112px; text-align: center; font: 900 13px 'Nunito', sans-serif; color: #DDF7F4; z-index: 40; text-shadow: 0 2px 0 rgba(0,0,0,.3); }`,
  settings: `.d4-settings-top { visibility: hidden !important; }`,
};

const tab = (id, cur, icon, label, extra = '') =>
  `<div class="nv-tab${id === cur ? ' is-on' : ''}"><div class="nv-ico">${icon}${extra}</div><span class="nv-lbl">${label}</span></div>`;

/** Adds the dock and the shared currency row to the visible game screen; `cur` is home | shop | skin | skill | settings. */
export function apply(cur) {
  const screen = document.querySelector('.d4-screen');
  if (!screen) return 'no screen';
  const style = document.createElement('style');
  style.textContent = CSS + (PER_TAB[cur] ?? '');
  document.head.appendChild(style);
  screen.classList.add('nv-screen');
  const centre = cur === 'home'
    ? `<div class="nv-play">${SVG.play}</div>`
    : `<div class="nv-play is-home">${SVG.home}</div>`;
  const nav = document.createElement('nav');
  nav.className = 'nv-dock';
  nav.innerHTML = tab('shop', cur, SVG.cart, 'Shop', '<span class="nv-badge">46</span>')
    + tab('skin', cur, SVG.crown, 'Skin', '<span class="nv-dot"></span>')
    + `<div class="nv-center">${centre}</div>`
    + tab('skill', cur, `<span class="nv-chip">${SVG.bolt}</span>`, 'Skill')
    + tab('settings', cur, SVG.gear, 'Settings');
  screen.appendChild(nav);
  if (cur === 'skill') {
    const note = document.createElement('p');
    note.className = 'nv-note';
    note.textContent = 'These skills go with you when you tap PLAY';
    screen.appendChild(note);
  }
  {
    const pills = document.createElement('div');
    pills.className = 'nv-pills';
    pills.innerHTML = '<span class="nv-pill"><i class="coin"></i>1,250</span><span class="nv-pill"><i class="mrb"></i>46</span>';
    screen.appendChild(pills);
  }
  window.dispatchEvent(new Event('resize'));
  return 'ok';
}
