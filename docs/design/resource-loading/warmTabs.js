// Trial T26 / T27: opens every tab once behind an opaque page, then takes the page away. Run it through tabs.mjs; WAITMS = pause per tab, TABS = which ones.
// bash: JS="$(sed '/^\/\//d; s/WAITMS/120/; s/TABS/skin,shop,skill,settings/' docs/design/resource-loading/warmTabs.js)" BASE=https://localhost/ SHOP=1 node docs/design/resource-loading/tabs.mjs 2
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms)), painted = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const page = document.createElement('div'); page.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#083D42'; document.body.appendChild(page); await painted();
  const start = performance.now(), each = [];
  for (const tab of [...'TABS'.split(','), 'centre']) { const t = performance.now(); document.querySelector(`[data-qa=nav-${tab}]`).click(); await painted(); await sleep(WAITMS); await painted(); each.push(`${tab} ${Math.round(performance.now() - t)}`); }
  const total = Math.round(performance.now() - start); page.remove(); await sleep(700);
  return `warm-up ${total} ms: ${each.join(', ')}`;
})()
