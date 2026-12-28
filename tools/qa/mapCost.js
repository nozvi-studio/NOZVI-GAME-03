// tools/qa/mapCost.js - what the map of a run costs on a phone; evaluated in the page (?debug=1) by tools/qa/device.mjs `evalfile:` after deviceBot.js.
// 2 s settle, 8 s fps, 4 s CPU time per board object, then fps with the map drawings hidden and with the obstacle rigs hidden too (2.5 s each, mirrored order).
// Hidden = not rendered; the JS that builds the drawings still runs. One fresh page load per run. How-to and baseline: PLAYTEST 2026-12-28.
(async () => {
  const g = window.__game, s = g.scene.getScene('Game'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const fps = (ms) => new Promise((res) => { const d = []; let last = performance.now(); const t0 = last, end = last + ms;
    const f = (t) => { d.push(t - last); last = t; if (t < end) return requestAnimationFrame(f);
      d.sort((a, b) => a - b); const q = (p) => +d[Math.min(d.length - 1, Math.floor(p * d.length))].toFixed(1);
      res({ fps: +(d.length / ((t - t0) / 1000)).toFixed(1), p50: q(.5), p95: q(.95), max: q(1), over33: d.filter((x) => x > 33.4).length, n: d.length }); };
    requestAnimationFrame(f); });
  s.turn(1, 0); await sleep(2000);
  const v = s.view, L = v.layers, names = new Map(Object.entries(L).map(([k, o]) => [o, k]));
  const label = (o, i) => names.get(o) ?? (o === v.shadow ? 'shadow' : `${i}:${o.type}${o.name ? ':' + o.name : ''}`);
  const start = s.snapshot(), out = { level: start?.level, canvas: [g.canvas.width, g.canvas.height], rigs: s.rigs?.useHazardRig };
  out.fps = await fps(8000);
  // Render time per object: own property over the prototype method, removed afterwards.
  const objs = [...v.container.list.map((o, i) => [o, label(o, i)]), [v.border, 'frame'], [v.clip, 'mask'], ...g.scene.getScenes(true).filter((x) => x !== s).flatMap((x) => x.children.list.map((o) => [o, 'scene:' + x.sys.settings.key]))];
  const ms = {}, patched = []; let frames = 0;
  const wrap = (o, m, k) => { const f = o[m]; if (typeof f !== 'function') return; const own = Object.prototype.hasOwnProperty.call(o, m);
    o[m] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { ms[k] = (ms[k] ?? 0) + performance.now() - t; } };
    patched.push(() => { if (own) o[m] = f; else delete o[m]; }); };
  for (const [o, k] of objs) wrap(o, 'renderWebGL', 'gl ' + k);
  for (const m of ['draw', 'drawGround', 'drawDangers', 'drawSnakeAndHead']) wrap(s.painter, m, 'js painter.' + m);
  wrap(g, 'step', 'all game.step');
  const count = () => { frames++; }; g.events.on('postrender', count);
  await sleep(4000); g.events.off('postrender', count); patched.forEach((u) => u());
  out.msPerFrame = Object.fromEntries(Object.entries(ms).map(([k, x]) => [k, +(x / frames).toFixed(2)]).sort((a, b) => b[1] - a[1])); out.timedFrames = frames;
  out.commands = Object.fromEntries([...names].map(([o, k]) => [k, o.commandBuffer.length]));
  const map = [L.ground, L.terrain, L.hazards, v.border, v.shadow], was = map.map((o) => o.visible);
  const hide = (on) => map.forEach((o, i) => o.setVisible(on ? false : was[i]));
  const rig = v.container.list.find((o) => o.name === 'hazard-rig-batch'), hideRig = (on) => rig?.setVisible(!on);
  out.ab = []; for (const [h, r] of [[0, 0], [1, 0], [1, 1], [1, 1], [1, 0], [0, 0]]) { hide(!!h); hideRig(!!r); await sleep(300); out.ab.push([r ? 'mapAndRigsHidden' : h ? 'mapHidden' : 'shown', await fps(2500)]); } hide(false); hideRig(false);
  const end = s.snapshot(); out.end = { level: end?.level, status: s.flow?.status, snake: end?.snake?.length, tiles: end?.tiles?.length, fixed: end?.fixedTerrain?.cells?.length };
  return out;
})()
