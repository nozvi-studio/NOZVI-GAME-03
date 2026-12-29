// tools/qa/deviceBot.js - evaluated in the page (?debug=1) by tools/qa/device.mjs `evalfile:`; stop with clearInterval(__bot).
// In-page survival bot for device FPS runs: avoids walls, body, terrain, hazards, ice and the mango; picks the move with the largest flood-fill area.
(() => {
  if (window.__bot) return 'already';
  const g = window.__game, sc = () => g.scene.getScene('Game');
  const key = (x, y) => x + ',' + y;
  const blocked = (s) => {
    const b = new Set(), add = (c) => b.add(key(c.x, c.y));
    s.snake.slice(0, -1).forEach(add);
    s.fixedTerrain.cells.forEach((c) => { if (c.state !== 'crumble') add(c); });
    s.hazards.forEach((h) => h.cells.forEach(add));
    s.terrains.forEach((t) => t.cells.forEach(add));
    s.rottenRocks.forEach(add); s.snipWall.forEach(add);
    s.tiles.forEach((t) => { if (t.family === 'ice') t.cells.forEach((c) => { if (c.on) add(c); }); });
    const f = s.families; f.gate.forEach((x) => x.gate.forEach(add)); f.spike.forEach((x) => (x.cells ?? []).forEach(add)); f.bomb.forEach((x) => { add(x); x.area.forEach(add); }); f.shrink?.cells.forEach(add);
    [...f.coconut, ...f.npc].forEach((m) => m.cell && add(m.cell));
    if (s.mango && !window.__botEat) add(s.mango); // window.__botEat = true: go for the mango instead of avoiding it
    return b;
  };
  const area = (s, b, sx, sy) => {
    const { cols, rows } = s.board, seen = new Set([key(sx, sy)]), q = [[sx, sy]];
    while (q.length && seen.size < 400) { const [x, y] = q.pop();
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || b.has(k) || seen.has(k)) continue; seen.add(k); q.push([nx, ny]); } }
    return seen.size;
  };
  let lastHead = '';
  window.__bot = setInterval(() => {
    const game = sc(); if (!game || !game.sys.isActive()) return;
    const s = game.snapshot(); if (!s) return;
    const h = s.snake[0], hk = key(h.x, h.y); if (hk === lastHead) return; lastHead = hk;
    const b = blocked(s), { cols, rows } = s.board;
    let best = null, bestA = -1;
    for (const [dx, dy] of [[s.dir.x, s.dir.y], [s.dir.y, s.dir.x], [-s.dir.y, -s.dir.x]]) {
      const nx = h.x + dx, ny = h.y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || b.has(key(nx, ny))) continue;
      let a = area(s, b, nx, ny) + (dx === s.dir.x && dy === s.dir.y ? 0.5 : 0);
      if (window.__botEat && s.mango && a > s.snake.length + 4) a = 1000 - Math.abs(nx - s.mango.x) - Math.abs(ny - s.mango.y);
      if (a > bestA) { bestA = a; best = [dx, dy]; }
    }
    if (best && (best[0] !== s.dir.x || best[1] !== s.dir.y)) game.turn(best[0], best[1]);
  }, 16);
  return 'bot on';
})()
