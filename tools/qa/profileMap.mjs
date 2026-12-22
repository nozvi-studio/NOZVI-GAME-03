// tools/qa/profileMap.mjs <profile.cpuprofile> dist/assets - CPU profile self time by original source (build with `npx vite build --sourcemap`).
// Run from the repo root. Prints top rows by file, by function, and JS time by the first own (src/) frame on the stack.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(join(process.cwd(), 'package.json'));
const { SourceMapConsumer } = require('source-map-js');
const [profPath, assets] = process.argv.slice(2);
const p = JSON.parse(readFileSync(profPath, 'utf8'));
const maps = new Map();
for (const f of readdirSync(assets)) if (f.endsWith('.js.map')) maps.set(f.replace('.map', ''), new SourceMapConsumer(JSON.parse(readFileSync(join(assets, f), 'utf8'))));
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const byFile = new Map(), byFn = new Map(); let total = 0;
const key = (n) => { const f = n.callFrame, base = f.url.split('/').pop().split('?')[0], m = maps.get(base);
  if (!f.url) return [`(${f.functionName || 'native'})`, f.functionName || '(native)'];
  if (!m || f.lineNumber < 0) return [base || f.url, f.functionName || '(anon)'];
  const o = m.originalPositionFor({ line: f.lineNumber + 1, column: f.columnNumber });
  const src = (o.source || '?').replace(/^.*node_modules\//, 'nm/').replace(/^(\.\.\/)+/, '');
  return [src, `${o.name || f.functionName || '(anon)'} ${src}:${o.line}`]; };
const cache = new Map();
p.samples.forEach((id, i) => { const dt = p.timeDeltas[i] ?? 0; total += dt;
  let k = cache.get(id); if (!k) { k = key(byId.get(id)); cache.set(id, k); }
  byFile.set(k[0], (byFile.get(k[0]) ?? 0) + dt); byFn.set(k[1], (byFn.get(k[1]) ?? 0) + dt); });
// Inclusive attribution: for each sample, the first src/game or src/core frame on the stack (who in our code caused the cost).
const parent = new Map(); for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const owner = new Map(), byOwner = new Map();
const ownerOf = (id) => { if (owner.has(id)) return owner.get(id); let cur = id, r = '(no src frame)';
  while (cur != null) { const k = cache.get(cur) ?? key(byId.get(cur)); cache.set(cur, k); if (k[0].startsWith('src/') && !k[0].includes('vendor')) { r = k[1]; break; } cur = parent.get(cur); }
  owner.set(id, r); return r; };
p.samples.forEach((id, i) => { const k = cache.get(id); if (k && (k[0].startsWith('(') )) return; const o = ownerOf(id); byOwner.set(o, (byOwner.get(o) ?? 0) + (p.timeDeltas[i] ?? 0)); });
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, t]) => `${(100 * t / total).toFixed(1).padStart(5)}%  ${k}`).join('\n');
console.log(`total ${(total / 1e6).toFixed(1)} s\n== by file ==\n${top(byFile, 22)}\n== by function ==\n${top(byFn, 30)}\n== JS time by first own frame (inclusive, % of total) ==\n${top(byOwner, 25)}`);
